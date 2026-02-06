# SuperAdmin Role & Impersonation System - Complete Specification

## Overview

The SuperAdmin system provides platform-wide administrative capabilities including:
- Cross-tenant data visibility
- User impersonation for support
- Tenant management
- Global analytics

---

## Table of Contents

1. [Role Definition](#1-role-definition)
2. [Database Schema](#2-database-schema)
3. [API Endpoints](#3-api-endpoints)
4. [Security Requirements](#4-security-requirements)
5. [Frontend State Management](#5-frontend-state-management)
6. [UI Components](#6-ui-components)
7. [Role-Based Filtering Hook](#7-role-based-filtering-hook)
8. [Authentication Flow](#8-authentication-flow)
9. [Audit Requirements](#9-audit-requirements)
10. [Key Files Reference](#10-key-files-reference)
11. [Security Checklist](#11-security-checklist)
12. [Visual Reference](#12-visual-reference)
13. [Implementation Prompt](#13-implementation-prompt-for-new-projects)

---

## 1. Role Definition

### SuperAdmin Characteristics
- `user_type = 'superadmin'` in users table
- `business_id = NULL` (not tied to any tenant)
- `canViewAllStores = true`
- Bypasses all tenant isolation filters

### Role Hierarchy (highest to lowest)
```
SuperAdmin > Owner > Manager > Accountant > Staff > Customer
```

### Permissions Matrix

| Permission | SuperAdmin | Owner | Manager | Accountant | Staff |
|------------|------------|-------|---------|------------|-------|
| View all tenants | ✅ | ❌ | ❌ | ❌ | ❌ |
| Impersonate users | ✅ | ❌ | ❌ | ❌ | ❌ |
| Create tenants | ✅ | ❌ | ❌ | ❌ | ❌ |
| View all stores | ✅ | ✅ | ❌ | ❌ | ❌ |
| Manage staff | ✅ | ✅ | ✅ | ❌ | ❌ |
| View financials | ✅ | ✅ | ✅ | ✅ | ❌ |

### Code Reference
```typescript
// server/index.ts lines 363-366
if (userType === 'superadmin') {
  role = 'SuperAdmin';
  roles = ['SuperAdmin'];
  canViewAllStores = true;
}
```

---

## 2. Database Schema

### Users Table Modification

```sql
-- Add user_type column to users table
ALTER TABLE users ADD COLUMN user_type VARCHAR(50) DEFAULT 'employee';

-- Valid values: 'superadmin', 'owner', 'accountant', 'shop_incharge', 'employee'
```

### Impersonation Sessions Table

```sql
CREATE TABLE IF NOT EXISTS impersonation_sessions (
    session_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    super_admin_user_id UUID NOT NULL REFERENCES users(user_id),
    impersonated_user_id UUID NOT NULL REFERENCES users(user_id),
    impersonated_business_id UUID REFERENCES business_entities(business_id),
    mode VARCHAR(20) NOT NULL DEFAULT 'view_only'
         CHECK (mode IN ('view_only', 'full_access')),
    started_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    ended_at TIMESTAMP,
    end_reason VARCHAR(50), -- 'manual', 'auto_expired', 'logout'
    ip_address VARCHAR(45),
    user_agent TEXT,
    status VARCHAR(20) DEFAULT 'active'
           CHECK (status IN ('active', 'ended', 'expired')),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Performance indexes
CREATE INDEX idx_impersonation_sessions_super_admin ON impersonation_sessions(super_admin_user_id);
CREATE INDEX idx_impersonation_sessions_impersonated ON impersonation_sessions(impersonated_user_id);
CREATE INDEX idx_impersonation_sessions_status ON impersonation_sessions(status);
CREATE INDEX idx_impersonation_sessions_started_at ON impersonation_sessions(started_at);
```

### Auto-Expiry Function

```sql
-- Automatically expire sessions after 1 hour
CREATE OR REPLACE FUNCTION expire_old_impersonation_sessions()
RETURNS void AS $$
BEGIN
    UPDATE impersonation_sessions
    SET status = 'expired',
        ended_at = CURRENT_TIMESTAMP,
        end_reason = 'auto_expired',
        updated_at = CURRENT_TIMESTAMP
    WHERE status = 'active'
    AND started_at < CURRENT_TIMESTAMP - INTERVAL '1 hour';
END;
$$ LANGUAGE plpgsql;
```

---

## 3. API Endpoints

### SuperAdmin-Specific Endpoints (No businessId filtering)

| Endpoint | Method | Purpose | Response |
|----------|--------|---------|----------|
| `/api/superadmin/users` | GET | List ALL users across tenants | Users with businessId, designation, status |
| `/api/superadmin/global-history` | GET | All transaction history | Service history for all businesses |
| `/api/superadmin/global-staff` | GET | All staff members | Staff list with online status |
| `/api/superadmin/global-stores` | GET | All stores | Store list with coordinates |
| `/api/superadmin/impersonation-history` | GET | Audit trail | All past impersonation sessions |

### Impersonation Endpoints

#### Start Impersonation
```
POST /api/superadmin/impersonate

Request Body:
{
  "superAdminUserId": "uuid",
  "userId": "uuid",           // target user to impersonate
  "mode": "view_only" | "full_access"
}

Response:
{
  "success": true,
  "sessionId": "uuid",
  "mode": "view_only",
  "impersonatedUser": {
    "userId": "uuid",
    "staffId": "uuid",
    "displayName": "John Doe",
    "businessId": "uuid",
    "businessName": "Acme Corp",
    "storeId": "uuid",
    "storeName": "Main Street Store",
    "role": "Manager",
    "roles": ["Manager", "Staff"]
  }
}
```

#### End Impersonation
```
POST /api/superadmin/impersonate/end

Request Body:
{
  "sessionId": "uuid"
}

Response:
{
  "success": true,
  "message": "Impersonation session ended"
}
```

### Implementation Example

```typescript
// Start impersonation endpoint
app.post('/api/superadmin/impersonate', writeLimiter, async (req, res) => {
  const { superAdminUserId, userId, mode } = req.body;

  // 1. Verify superAdmin is actually a SuperAdmin
  const adminCheck = await pool.query(
    `SELECT user_id, user_type FROM users
     WHERE user_id = $1 AND user_type = 'superadmin' AND status = 'active'`,
    [superAdminUserId]
  );

  if (adminCheck.rows.length === 0) {
    return res.status(403).json({
      success: false,
      error: 'FORBIDDEN',
      message: 'Only Super Admins can impersonate users'
    });
  }

  // 2. Get target user details
  const targetResult = await pool.query(
    `SELECT u.*, be.business_name, s.store_name
     FROM users u
     LEFT JOIN business_entities be ON u.business_id = be.business_id
     LEFT JOIN staff st ON u.user_id = st.user_id
     LEFT JOIN stores s ON st.primary_store_id = s.store_id
     WHERE u.user_id = $1 AND u.is_deleted = false`,
    [userId]
  );

  const targetUser = targetResult.rows[0];

  // 3. Cannot impersonate another SuperAdmin
  if (targetUser.user_type === 'superadmin') {
    return res.status(403).json({
      success: false,
      error: 'FORBIDDEN',
      message: 'Cannot impersonate another Super Admin'
    });
  }

  // 4. End any existing active impersonation
  await pool.query(
    `UPDATE impersonation_sessions
     SET status = 'ended', ended_at = NOW(), end_reason = 'new_session'
     WHERE super_admin_user_id = $1 AND status = 'active'`,
    [superAdminUserId]
  );

  // 5. Create new impersonation session
  const sessionResult = await pool.query(
    `INSERT INTO impersonation_sessions (
      super_admin_user_id, impersonated_user_id, impersonated_business_id,
      mode, ip_address, user_agent, status
    ) VALUES ($1, $2, $3, $4, $5, $6, 'active')
    RETURNING session_id, started_at`,
    [superAdminUserId, userId, targetUser.business_id, mode || 'view_only',
     req.ip, req.headers['user-agent']]
  );

  return res.json({
    success: true,
    sessionId: sessionResult.rows[0].session_id,
    mode: mode || 'view_only',
    impersonatedUser: {
      userId: targetUser.user_id,
      staffId: targetUser.staff_id,
      displayName: targetUser.display_name,
      businessId: targetUser.business_id,
      businessName: targetUser.business_name,
      role: targetUser.user_type,
      roles: [targetUser.user_type]
    }
  });
});
```

---

## 4. Security Requirements

### Before Starting Impersonation

1. **Verify requester** has `user_type = 'superadmin'` AND `status = 'active'`
2. **Verify target user** exists and is NOT deleted
3. **BLOCK** impersonation of another SuperAdmin
4. **End any existing** active impersonation for this admin
5. **Log** IP address and user agent

### Impersonation Modes

| Mode | Description | UI Behavior |
|------|-------------|-------------|
| `view_only` | Read-only access | ALL action buttons disabled |
| `full_access` | Full permissions | Actions enabled, logged under session |

### Session Limits

- Max 1 active impersonation per SuperAdmin at a time
- Auto-expire after 1 hour
- Store expiry timestamp and check on restore
- Clear on logout

### Data Access Rules

```typescript
// SuperAdmin endpoints - NO businessId filtering
const result = await pool.query(`
  SELECT * FROM service_history sh
  LEFT JOIN stores s ON sh.store_id = s.store_id
  -- NO WHERE business_id = $1 clause
  ORDER BY sh.created_at DESC
`);

// Regular endpoints - ALWAYS filter by businessId
const result = await pool.query(`
  SELECT * FROM service_history
  WHERE business_id = $1  -- Required for non-SuperAdmin
  ORDER BY created_at DESC
`, [businessId]);
```

---

## 5. Frontend State Management

### Impersonation State Structure

```typescript
interface ImpersonationState {
  isActive: boolean;
  mode: 'view_only' | 'full_access' | null;
  sessionId: string | null;
  originalAdmin: {
    userId: string;
    staffId: string;
    displayName: string;
    role: string;
  } | null;
  impersonatedUser: {
    userId: string;
    staffId: string;
    displayName: string;
    businessId: string;
    businessName?: string;
    storeId?: string;
    storeName?: string;
    role: string;
    roles: string[];
  } | null;
}

// Initial state
const [impersonation, setImpersonation] = useState<ImpersonationState>({
  isActive: false,
  mode: null,
  sessionId: null,
  originalAdmin: null,
  impersonatedUser: null
});
```

### LocalStorage Persistence

```typescript
// src/utils/authPersistence.ts

interface StoredImpersonationState {
  isActive: boolean;
  mode: 'view_only' | 'full_access';
  sessionId: string;
  startedAt: number;
  expiresAt: number;
  originalSuperAdmin: {
    userId: string;
    staffId: string;
    displayName: string;
    role: string;
  };
  impersonatedUser: {
    userId: string;
    staffId: string;
    displayName: string;
    businessId: string;
    businessName?: string;
    storeId?: string;
    storeName?: string;
    role: string;
    roles: string[];
  };
}

const IMPERSONATION_KEY = 'app_impersonation';
const IMPERSONATION_DURATION = 60 * 60 * 1000; // 1 hour

export const AuthPersistence = {
  saveImpersonation(state: Omit<StoredImpersonationState, 'startedAt' | 'expiresAt'>): void {
    const now = Date.now();
    const data: StoredImpersonationState = {
      ...state,
      startedAt: now,
      expiresAt: now + IMPERSONATION_DURATION
    };
    localStorage.setItem(IMPERSONATION_KEY, JSON.stringify(data));
  },

  restoreImpersonation(): StoredImpersonationState | null {
    try {
      const stored = localStorage.getItem(IMPERSONATION_KEY);
      if (!stored) return null;

      const data = JSON.parse(stored) as StoredImpersonationState;

      // Check if session has expired
      if (data.expiresAt < Date.now()) {
        this.clearImpersonation();
        return null;
      }

      return data;
    } catch {
      return null;
    }
  },

  clearImpersonation(): void {
    localStorage.removeItem(IMPERSONATION_KEY);
  },

  isImpersonating(): boolean {
    const state = this.restoreImpersonation();
    return state?.isActive === true;
  },

  getImpersonationMode(): 'view_only' | 'full_access' | null {
    const state = this.restoreImpersonation();
    return state?.mode || null;
  }
};
```

### Session Restoration on App Load

```typescript
// App.tsx
useEffect(() => {
  const restoreImpersonation = () => {
    const stored = AuthPersistence.restoreImpersonation();
    if (stored && stored.isActive) {
      setImpersonation({
        isActive: true,
        mode: stored.mode,
        sessionId: stored.sessionId,
        originalAdmin: stored.originalSuperAdmin,
        impersonatedUser: stored.impersonatedUser
      });

      // Update current user context to impersonated user
      setCurrentUser({
        ...stored.impersonatedUser,
        id: stored.impersonatedUser.staffId,
        name: stored.impersonatedUser.displayName
      });
    }
  };

  restoreImpersonation();
}, []);
```

---

## 6. UI Components

### Component Hierarchy

```
SuperAdminDashboard.tsx (Main)
├── TenantManagement.tsx
│   ├── Tenant search/filter
│   ├── Tenant directory table
│   └── Create Tenant Modal
│       ├── Business info form
│       ├── Owner account form
│       └── Store creation form
└── UserBrowser.tsx
    ├── User search by name/email/phone
    ├── Business filter dropdown
    ├── Status filter dropdown
    └── Users table with actions
        ├── Eye button (View Only)
        ├── UserCog button (Full Access)
        └── Confirmation Modal
```

### SuperAdmin Dashboard

```typescript
// components/SuperAdminDashboard.tsx

interface SuperAdminDashboardProps {
  tenants: Tenant[];
  allStaff: Employee[];
  allStores: Store[];
  globalHistory: ActiveSession[];
  onImpersonate?: (userId: string, mode: 'view_only' | 'full_access') => void;
}

const SuperAdminDashboard: React.FC<SuperAdminDashboardProps> = ({
  tenants,
  allStaff,
  allStores,
  globalHistory,
  onImpersonate
}) => {
  const [activeTab, setActiveTab] = useState<'overview' | 'tenants' | 'users'>('overview');

  return (
    <div className="p-6">
      {/* Tab Navigation */}
      <div className="flex gap-4 mb-6">
        <button onClick={() => setActiveTab('overview')}>Overview</button>
        <button onClick={() => setActiveTab('tenants')}>Tenants</button>
        <button onClick={() => setActiveTab('users')}>Users</button>
      </div>

      {/* Tab Content */}
      {activeTab === 'overview' && (
        <div className="grid grid-cols-4 gap-4">
          <KPICard title="Total Tenants" value={tenants.length} />
          <KPICard title="Global Revenue (YTD)" value={calculateRevenue(globalHistory)} />
          <KPICard title="Staff Online" value={allStaff.filter(s => s.isOnline).length} />
          <KPICard title="Total Stores" value={allStores.length} />
        </div>
      )}

      {activeTab === 'tenants' && (
        <TenantManagement tenants={tenants} />
      )}

      {activeTab === 'users' && (
        <UserBrowser onImpersonate={onImpersonate} />
      )}
    </div>
  );
};
```

### User Browser with Impersonation

```typescript
// components/superadmin/UserBrowser.tsx

interface UserBrowserProps {
  onImpersonate: (userId: string, mode: 'view_only' | 'full_access') => void;
}

const UserBrowser: React.FC<UserBrowserProps> = ({ onImpersonate }) => {
  const [users, setUsers] = useState<User[]>([]);
  const [search, setSearch] = useState('');
  const [businessFilter, setBusinessFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [confirmModal, setConfirmModal] = useState<{
    userId: string;
    userName: string;
    mode: 'view_only' | 'full_access';
  } | null>(null);

  const handleImpersonateClick = (user: User, mode: 'view_only' | 'full_access') => {
    setConfirmModal({
      userId: user.userId,
      userName: user.displayName || user.email,
      mode
    });
  };

  const confirmImpersonation = () => {
    if (confirmModal) {
      onImpersonate(confirmModal.userId, confirmModal.mode);
      setConfirmModal(null);
    }
  };

  return (
    <div>
      {/* Search and Filters */}
      <div className="flex gap-4 mb-4">
        <input
          type="text"
          placeholder="Search by name, email, phone..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <select value={businessFilter} onChange={(e) => setBusinessFilter(e.target.value)}>
          <option value="">All Businesses</option>
          {/* Business options */}
        </select>
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
          <option value="">All Status</option>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
          <option value="suspended">Suspended</option>
        </select>
      </div>

      {/* Users Table */}
      <table>
        <thead>
          <tr>
            <th>Name</th>
            <th>Email</th>
            <th>Business</th>
            <th>Role</th>
            <th>Status</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          {users.map(user => (
            <tr key={user.userId}>
              <td>{user.displayName}</td>
              <td>{user.email}</td>
              <td>{user.businessName}</td>
              <td>{user.role}</td>
              <td>{user.status}</td>
              <td>
                <button
                  onClick={() => handleImpersonateClick(user, 'view_only')}
                  disabled={user.status !== 'active'}
                  className="text-blue-500"
                  title="View Only"
                >
                  <Eye className="w-4 h-4" />
                </button>
                <button
                  onClick={() => handleImpersonateClick(user, 'full_access')}
                  disabled={user.status !== 'active'}
                  className="text-amber-500"
                  title="Full Access"
                >
                  <UserCog className="w-4 h-4" />
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      {/* Confirmation Modal */}
      {confirmModal && (
        <ConfirmationModal
          title={`Impersonate ${confirmModal.userName}?`}
          mode={confirmModal.mode}
          onConfirm={confirmImpersonation}
          onCancel={() => setConfirmModal(null)}
        />
      )}
    </div>
  );
};
```

### Impersonation Banner

```typescript
// components/ImpersonationBanner.tsx

interface ImpersonationBannerProps {
  mode: 'view_only' | 'full_access';
  impersonatedUserName: string;
  impersonatedBusinessName?: string;
  onExit: () => void;
}

export const ImpersonationBanner: React.FC<ImpersonationBannerProps> = ({
  mode,
  impersonatedUserName,
  impersonatedBusinessName,
  onExit
}) => {
  const isViewOnly = mode === 'view_only';

  return (
    <div className={`fixed top-0 left-0 right-0 z-[100] px-4 ${
      isViewOnly
        ? 'bg-blue-600 border-b-2 border-blue-400'
        : 'bg-amber-600 border-b-2 border-amber-400'
    }`}>
      <div className="flex items-center justify-between py-2 max-w-7xl mx-auto">
        <div className="flex items-center gap-3">
          {isViewOnly ? (
            <Eye className="w-5 h-5 text-white" />
          ) : (
            <UserCog className="w-5 h-5 text-white" />
          )}
          <span className="font-bold text-white">
            {isViewOnly ? 'Viewing as' : 'Acting as'}
          </span>
          <span className="font-black text-white">{impersonatedUserName}</span>
          {impersonatedBusinessName && (
            <span className="text-white/80">({impersonatedBusinessName})</span>
          )}
          <span className={`text-xs font-bold uppercase px-2 py-0.5 rounded ${
            isViewOnly ? 'bg-blue-800 text-blue-200' : 'bg-amber-800 text-amber-200'
          }`}>
            {isViewOnly ? 'READ-ONLY' : 'FULL ACCESS'}
          </span>
        </div>
        <button
          onClick={onExit}
          className="flex items-center gap-2 px-3 py-1 rounded bg-white/20 hover:bg-white/30 text-white"
        >
          <X className="w-4 h-4" />
          Exit Impersonation
        </button>
      </div>
    </div>
  );
};
```

### Banner Integration in App

```typescript
// App.tsx

return (
  <div className={`min-h-screen ${impersonation.isActive ? 'pt-12' : ''}`}>
    {/* Impersonation Banner */}
    {impersonation.isActive && impersonation.mode && impersonation.impersonatedUser && (
      <ImpersonationBanner
        mode={impersonation.mode}
        impersonatedUserName={impersonation.impersonatedUser.displayName}
        impersonatedBusinessName={impersonation.impersonatedUser.businessName}
        onExit={handleExitImpersonation}
      />
    )}

    {/* Rest of the app */}
    <main>
      {/* Content */}
    </main>
  </div>
);
```

---

## 7. Role-Based Filtering Hook

```typescript
// src/hooks/useRoleBasedFiltering.ts

import { useMemo } from 'react';
import { useAuth } from '../contexts/AuthContext';

export const useRoleBasedFiltering = () => {
  const { currentUser } = useAuth();

  const isSuperAdmin = useMemo(() => {
    if (!currentUser) return false;
    return currentUser.role === 'SuperAdmin' ||
           currentUser.roles?.includes('SuperAdmin') ||
           currentUser.userType === 'superadmin';
  }, [currentUser]);

  const isOwner = useMemo(() => {
    if (!currentUser) return false;
    return currentUser.role === 'Owner' ||
           currentUser.roles?.includes('Owner') ||
           currentUser.userType === 'owner';
  }, [currentUser]);

  const isManager = useMemo(() => {
    if (!currentUser) return false;
    return currentUser.role === 'Manager' ||
           currentUser.roles?.includes('Manager') ||
           currentUser.userType === 'shop_incharge';
  }, [currentUser]);

  // Permission checks
  const canViewAllTenants = isSuperAdmin;
  const canImpersonate = isSuperAdmin;
  const canManageTenants = isSuperAdmin;
  const canViewAllStores = isSuperAdmin || isOwner;
  const canManageStaff = isSuperAdmin || isOwner || isManager;
  const canViewFinancials = isSuperAdmin || isOwner || isManager;
  const canApproveAdvances = isSuperAdmin || isOwner || isManager;

  return {
    // Roles
    isSuperAdmin,
    isOwner,
    isManager,

    // Permissions
    canViewAllTenants,
    canImpersonate,
    canManageTenants,
    canViewAllStores,
    canManageStaff,
    canViewFinancials,
    canApproveAdvances
  };
};
```

---

## 8. Authentication Flow

### Login Response for SuperAdmin

```typescript
// Server response when user_type === 'superadmin'
{
  success: true,
  user: {
    userId: "uuid",
    staffId: "uuid",
    displayName: "Admin Name",
    email: "admin@example.com",
    userType: "superadmin",
    role: "SuperAdmin",
    roles: ["SuperAdmin"],
    canViewAllStores: true,
    businessId: null  // SuperAdmin not tied to a business
  }
}
```

### Client-Side Role Detection

```typescript
// After login, determine if SuperAdmin
const handleLoginSuccess = (userData: UserData) => {
  const isSuperAdmin = userData.userType === 'superadmin' ||
                       userData.role === 'SuperAdmin';

  if (isSuperAdmin) {
    // Show SuperAdmin dashboard
    setView('superadmin');
  } else {
    // Show regular dashboard
    setView('dashboard');
  }
};
```

### Session Restoration

```typescript
// On app load, check for persisted impersonation
useEffect(() => {
  const restoreSession = async () => {
    // 1. Restore auth
    const authData = AuthPersistence.restoreAuth();
    if (authData) {
      setCurrentUser(authData);
    }

    // 2. Restore impersonation (if any)
    const impersonationData = AuthPersistence.restoreImpersonation();
    if (impersonationData && impersonationData.isActive) {
      // Verify session hasn't expired
      if (impersonationData.expiresAt > Date.now()) {
        setImpersonation({
          isActive: true,
          mode: impersonationData.mode,
          sessionId: impersonationData.sessionId,
          originalAdmin: impersonationData.originalSuperAdmin,
          impersonatedUser: impersonationData.impersonatedUser
        });

        // Switch context to impersonated user
        setCurrentUser(impersonationData.impersonatedUser);
      } else {
        // Session expired, clear it
        AuthPersistence.clearImpersonation();
      }
    }
  };

  restoreSession();
}, []);
```

---

## 9. Audit Requirements

### What to Log

| Field | Description |
|-------|-------------|
| `super_admin_user_id` | Who initiated the impersonation |
| `impersonated_user_id` | Who was impersonated |
| `impersonated_business_id` | Which business/tenant |
| `mode` | view_only or full_access |
| `started_at` | When impersonation started |
| `ended_at` | When impersonation ended |
| `end_reason` | How it ended (manual, auto_expired, logout) |
| `ip_address` | IP address of SuperAdmin |
| `user_agent` | Browser/device info |

### Audit History Query

```sql
SELECT
  is.session_id,
  is.mode,
  is.started_at,
  is.ended_at,
  is.end_reason,
  is.status,
  is.ip_address,
  -- SuperAdmin info
  admin.display_name as admin_name,
  admin.email as admin_email,
  -- Impersonated user info
  target.display_name as target_name,
  target.email as target_email,
  be.business_name
FROM impersonation_sessions is
JOIN users admin ON is.super_admin_user_id = admin.user_id
JOIN users target ON is.impersonated_user_id = target.user_id
LEFT JOIN business_entities be ON is.impersonated_business_id = be.business_id
ORDER BY is.started_at DESC;
```

### Audit API Endpoint

```typescript
// GET /api/superadmin/impersonation-history
app.get('/api/superadmin/impersonation-history', async (req, res) => {
  const { superAdminId, targetUserId, startDate, endDate } = req.query;

  let query = `
    SELECT
      is.*,
      admin.display_name as admin_name,
      target.display_name as target_name,
      be.business_name
    FROM impersonation_sessions is
    JOIN users admin ON is.super_admin_user_id = admin.user_id
    JOIN users target ON is.impersonated_user_id = target.user_id
    LEFT JOIN business_entities be ON is.impersonated_business_id = be.business_id
    WHERE 1=1
  `;

  const params: any[] = [];

  if (superAdminId) {
    params.push(superAdminId);
    query += ` AND is.super_admin_user_id = $${params.length}`;
  }

  if (targetUserId) {
    params.push(targetUserId);
    query += ` AND is.impersonated_user_id = $${params.length}`;
  }

  if (startDate) {
    params.push(startDate);
    query += ` AND is.started_at >= $${params.length}`;
  }

  if (endDate) {
    params.push(endDate);
    query += ` AND is.started_at <= $${params.length}`;
  }

  query += ' ORDER BY is.started_at DESC';

  const result = await pool.query(query, params);
  res.json({ success: true, data: result.rows });
});
```

---

## 10. Key Files Reference

| File | Purpose |
|------|---------|
| `database/migrations/XXX_impersonation_sessions.sql` | Database schema for audit trail |
| `server/index.ts` (lines 1695-2186) | All SuperAdmin API endpoints |
| `components/SuperAdminDashboard.tsx` | Main SuperAdmin UI with tabs |
| `components/superadmin/UserBrowser.tsx` | User listing and impersonation UI |
| `components/superadmin/TenantManagement.tsx` | Tenant CRUD operations |
| `components/ImpersonationBanner.tsx` | Top banner indicating active impersonation |
| `src/utils/authPersistence.ts` | LocalStorage management for impersonation state |
| `src/hooks/useRoleBasedFiltering.ts` | Role checking hook |

---

## 11. Security Checklist

- [ ] SuperAdmin cannot impersonate another SuperAdmin
- [ ] Only 1 active impersonation session per admin at a time
- [ ] Sessions auto-expire after 1 hour
- [ ] All impersonations logged with IP/user-agent
- [ ] `view_only` mode disables ALL action buttons
- [ ] Impersonation state cleared on logout
- [ ] Database audit trail is immutable (no DELETE operations)
- [ ] SuperAdmin endpoints don't leak to regular users
- [ ] Rate limiting on impersonation endpoint
- [ ] Verify SuperAdmin status on every protected request

---

## 12. Visual Reference

### View Only Mode (Blue Banner)
```
┌─────────────────────────────────────────────────────────────────┐
│ 👁 Viewing as John Doe (Acme Corp)  [READ-ONLY]        [Exit] │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  [Dashboard] [History] [Staff] [Settings]                       │
│                                                                 │
│  ┌─────────────────────────────────────────────────────────┐   │
│  │  Regular app content visible as impersonated user       │   │
│  │  BUT all buttons are disabled / grayed out              │   │
│  │                                                         │   │
│  │  [Save] ← disabled    [Delete] ← disabled               │   │
│  └─────────────────────────────────────────────────────────┘   │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

### Full Access Mode (Amber Banner)
```
┌─────────────────────────────────────────────────────────────────┐
│ 👤 Acting as John Doe (Acme Corp)  [FULL ACCESS]       [Exit] │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  [Dashboard] [History] [Staff] [Settings]                       │
│                                                                 │
│  ┌─────────────────────────────────────────────────────────┐   │
│  │  Regular app content, all actions ENABLED               │   │
│  │  Actions are logged under impersonation session         │   │
│  │                                                         │   │
│  │  [Save] ← enabled     [Delete] ← enabled                │   │
│  └─────────────────────────────────────────────────────────┘   │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

---

## 13. Implementation Prompt for New Projects

Use this prompt to implement the same SuperAdmin system in any new project:

```
Implement a SuperAdmin role with user impersonation for a multi-tenant SaaS application.

REQUIREMENTS:

1. DATABASE:
   - Add user_type column to users table ('superadmin', 'owner', 'employee', etc.)
   - Create impersonation_sessions table with: session_id, super_admin_user_id,
     impersonated_user_id, mode (view_only/full_access), timestamps, ip_address,
     user_agent, status, end_reason
   - Create auto-expiry function for 1-hour timeout

2. API ENDPOINTS:
   - GET /api/superadmin/users - List all users (no tenant filter)
   - GET /api/superadmin/global-* - Cross-tenant data endpoints
   - POST /api/superadmin/impersonate - Start impersonation
   - POST /api/superadmin/impersonate/end - End impersonation
   - GET /api/superadmin/impersonation-history - Audit trail

3. SECURITY:
   - Verify requester is SuperAdmin before allowing impersonation
   - Block impersonation of other SuperAdmins
   - Only 1 active session per admin
   - Log all impersonations with IP and user-agent
   - Auto-expire sessions after 1 hour

4. FRONTEND:
   - SuperAdminDashboard with Overview, Tenants, Users tabs
   - UserBrowser component with search, filters, impersonation buttons
   - Two modes: Eye icon (view_only), UserCog icon (full_access)
   - Confirmation modal before starting impersonation
   - ImpersonationBanner: Blue for view_only, Amber for full_access
   - Persist impersonation state to localStorage with expiry

5. STATE MANAGEMENT:
   - Store: isActive, mode, sessionId, originalAdmin, impersonatedUser
   - Restore on page load (check expiry first)
   - Clear on logout or manual exit
   - Switch user context when impersonating

6. MODES:
   - view_only: All action buttons disabled, read-only access
   - full_access: All actions enabled, logged under session

7. AUDIT:
   - Log: who, whom, which business, mode, timestamps, IP, user-agent
   - Track: started_at, ended_at, end_reason
   - Provide history endpoint for compliance review
```

---

## Changelog

| Version | Date | Changes |
|---------|------|---------|
| 1.0 | 2024 | Initial documentation |

---

*This document is auto-generated from the SaloniG codebase analysis.*
