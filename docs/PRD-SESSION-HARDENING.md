# PRD: Session Persistence & Active Session Hardening

**Document ID**: PRD-SESSION-001
**Author**: Engineering Team
**Created**: 2026-03-26
**Status**: In Progress
**Priority**: P0 — Critical Business Infrastructure

---

## 1. Executive Summary

The Active Session system is the **core transactional engine** of SaloniG — every customer service (haircut, facial, spa) flows through it. A comprehensive audit identified **28 bugs** (5 Critical, 8 High, 10 Medium, 5 Low) spanning data loss, race conditions, offline failures, and security gaps.

This PRD defines the scope, requirements, and implementation plan to harden the session system to production-grade reliability.

---

## 2. Problem Statement

### Current State
- Sessions are created with temporary client-side IDs (`session_TIMESTAMP`) that don't match server UUIDs
- Network failures during session completion silently lose data — no retry mechanism
- Double-tapping park/resume creates race conditions where sessions end up in invalid states
- Offline completions create zombie sessions that reappear on next login
- No multi-tab protection — two browser tabs can corrupt the same session
- No authorization on session DELETE — any user can delete any session by ID
- Parked sessions not persisted to localStorage — browser crash loses them

### Business Impact
| Scenario | Impact | Frequency |
|----------|--------|-----------|
| Session park fails silently | Staff can't serve next customer, revenue lost | Daily |
| Completed session reappears | Duplicate billing, customer complaints | Weekly |
| Browser crash loses parked sessions | Staff re-enters services manually, time lost | Weekly |
| Offline completion not synced | Revenue not tracked, reports inaccurate | On every network drop |
| Two tabs corrupt session | Session data lost, manual recovery needed | Occasional |

### Success Criteria
- **Zero data loss** on network drop during any session operation
- **Zero race conditions** on rapid double-tap of park/resume/complete
- **Offline-first** — all operations work offline and sync when online
- **Multi-tab safe** — concurrent tabs don't corrupt state
- **Authorized** — only session owner can modify/delete their sessions

---

## 3. Scope

### In Scope
- Fix all 5 CRITICAL bugs (data loss, ID mismatches)
- Fix all 8 HIGH bugs (race conditions, stale closures)
- Fix 4 priority MEDIUM bugs (timeouts, multi-tab, network listener)
- Add offline delete retry queue
- Add request timeouts to all session API calls
- Add multi-tab sync via storage events
- Add authorization checks on session endpoints

### Out of Scope (Future)
- Full offline-first architecture (Service Worker / IndexedDB)
- Real-time session sync via WebSocket
- Session audit trail / history log
- Rate limiting on session endpoints
- Service validation on session updates
- Session transfer between staff

---

## 4. Technical Architecture

### 4.1 Current Flow (Broken)
```
Start Session
  → Client generates temp ID (session_TIMESTAMP)
  → Save to localStorage (pending)
  → POST /api/active-session (no sessionId sent)
  → Server creates UUID, returns { success: true } ← NO sessionId returned
  → Client keeps temp ID forever
  → Park/Complete uses temp ID → server can't find it → FAILS
```

### 4.2 Target Flow (Fixed)
```
Start Session
  → Client generates temp ID (session_TIMESTAMP)
  → Save to localStorage (pending)
  → POST /api/active-session (no sessionId sent)
  → Server creates UUID, returns { success: true, sessionId: UUID }
  → Client updates local ID to UUID
  → Park/Complete uses UUID → works correctly
  → If offline: queued in localStorage, retried on network restore
  → If browser crash: restored from localStorage OR server
```

### 4.3 Key Design Decisions

| Decision | Rationale |
|----------|-----------|
| `useRef` for async handlers | Avoids stale closure references in park/resume/complete |
| `SELECT...FOR UPDATE` in DB transactions | Serializes concurrent park/resume to prevent race conditions |
| Pending delete queue in localStorage | Ensures offline completions eventually delete server sessions |
| Storage event listener for multi-tab | Lightweight, no polling, native browser API |
| 30s AbortController timeout | Prevents indefinite hangs on slow/broken connections |
| Auth check via staffId on DELETE | Prevents cross-user session deletion |

---

## 5. Detailed Requirements

### 5.1 CRITICAL: Session ID Lifecycle (Bugs #1, #2)

**Requirement**: Session ID must be the server UUID at all times after initial sync.

| Step | Current | Target |
|------|---------|--------|
| Create | `session_TIMESTAMP` | `session_TIMESTAMP` (temp, acceptable) |
| After sync | Still `session_TIMESTAMP` | Updated to server UUID |
| On retry (unique constraint) | No sessionId returned | `sessionId` returned |
| In React state | Temp ID persists | UUID after sync |
| In localStorage | Temp ID persists | UUID after sync |
| On park/resume/complete | Sends temp ID (fails) | Sends UUID (works) |

**Acceptance Criteria**:
- [ ] After `syncToServer()`, local session ID is always the server UUID
- [ ] Unique constraint retry returns `sessionId` in response
- [ ] `barber.activeSession.id` in React state matches server UUID within 1 second of creation

---

### 5.2 CRITICAL: Completion Handler Reliability (Bugs #3, #4)

**Requirement**: Session completion must be atomic — either fully complete or fully rolled back.

**Current flow** (broken):
```
Save to service_history → (may fail) → Delete session → Clear localStorage
                                        ↑ result discarded
                                        ↑ localStorage cleared even if delete fails
```

**Target flow**:
```
Save to service_history → (fail? → return, session preserved)
                        → Delete session from server
                          → (fail? → queue for retry, DON'T clear localStorage)
                          → (success? → clear localStorage, update UI)
```

**Acceptance Criteria**:
- [ ] `deleteFromServer` result is checked — localStorage only cleared on success
- [ ] Failed deletes are queued in `salonmate_pending_deletes` localStorage key
- [ ] Pending deletes are retried on: page load, network restore, and every 60 seconds
- [ ] If delete fails 5 times, session marked as `stale` on server (not left as `active`)

---

### 5.3 CRITICAL: Race Condition Prevention (Bug #5)

**Requirement**: Park and resume operations must be serialized per staff member.

**Current**: Two concurrent park requests both succeed, second one parks the wrong session.
**Target**: Database-level locking prevents concurrent mutations.

**Implementation**:
```sql
-- Park endpoint
BEGIN;
SELECT session_id FROM active_sessions WHERE staff_id = $1 AND status = 'active' FOR UPDATE;
UPDATE active_sessions SET status = 'parked' WHERE session_id = $2;
COMMIT;

-- Resume endpoint
BEGIN;
SELECT session_id FROM active_sessions WHERE staff_id = $1 FOR UPDATE;
UPDATE active_sessions SET status = 'parked' WHERE staff_id = $1 AND status = 'active';
UPDATE active_sessions SET status = 'active' WHERE session_id = $2 AND staff_id = $1;
COMMIT;
```

**Acceptance Criteria**:
- [ ] Double-tap park: only one request succeeds, second returns 409
- [ ] Double-tap resume: only one request succeeds
- [ ] Concurrent park + start: serialized, no duplicate active sessions
- [ ] All session mutations use transactions with row-level locks

---

### 5.4 HIGH: Stale Closure Prevention (Bugs #8, #9)

**Requirement**: Async handlers must always reference current state, not captured closures.

**Current**:
```typescript
const handleParkSession = async () => {
  const session = barber.activeSession; // ← captured at call time, stale during await
  await parkOnServer(session.id);
  // session might be different now!
};
```

**Target**:
```typescript
const activeSessionRef = useRef(barber.activeSession);
useEffect(() => { activeSessionRef.current = barber.activeSession; }, [barber.activeSession]);

const handleParkSession = async () => {
  const session = activeSessionRef.current; // ← always fresh
  await parkOnServer(session.id);
  // revert checks activeSessionRef.current, not captured variable
};
```

**Acceptance Criteria**:
- [ ] `activeSessionRef` used in park, resume, and complete handlers
- [ ] Revert logic checks if state has changed before reverting
- [ ] No `barber.activeSession` direct references in async code after `await`

---

### 5.5 HIGH: Offline Resilience (Bugs #4, #10)

**Requirement**: All session operations must work offline and sync when online.

**Operations and offline behavior**:

| Operation | Offline Behavior | Sync on Reconnect |
|-----------|------------------|-------------------|
| Start | Save to localStorage as `pending` | POST to server |
| Update | Save to localStorage | POST to server |
| Park | Save parked state to localStorage | POST park to server |
| Resume | Restore from localStorage | POST resume to server |
| Complete | Save to `pending_completions` | POST service-history + DELETE session |
| Delete | Add to `pending_deletes` queue | DELETE from server |

**Acceptance Criteria**:
- [ ] Parked sessions saved to localStorage after successful park
- [ ] Failed deletes queued in `salonmate_pending_deletes`
- [ ] Network restore triggers: pending sync, pending deletes, pending completions
- [ ] Browser crash recovery: all session data restorable from localStorage

---

### 5.6 HIGH: Authorization (Bug #26)

**Requirement**: Session mutations must verify ownership.

| Endpoint | Current Auth | Target Auth |
|----------|-------------|-------------|
| POST /api/active-session | staffId in body | staffId in body (OK) |
| POST /api/active-session/park | staffId in body | Verify session.staff_id = staffId |
| POST /api/active-session/resume | staffId in body | Verify session.staff_id = staffId |
| DELETE /api/active-session/:id | None | Require staffId, verify ownership |

**Acceptance Criteria**:
- [ ] DELETE requires `staffId` query param
- [ ] DELETE returns 403 if `session.staff_id != staffId`
- [ ] Park returns 403 if session doesn't belong to staff
- [ ] Resume returns 403 if session doesn't belong to staff

---

### 5.7 MEDIUM: Request Timeouts (Bug #12)

**Requirement**: All session API calls must timeout after 30 seconds.

**Implementation**:
```typescript
function fetchWithTimeout(url: string, options: RequestInit, timeoutMs = 30000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  return fetch(url, { ...options, signal: controller.signal }).finally(() => clearTimeout(timer));
}
```

**Acceptance Criteria**:
- [ ] All fetch calls in `sessionPersistence.ts` use `fetchWithTimeout`
- [ ] Timeout errors are caught and surfaced as `{ success: false, error: 'Request timeout' }`
- [ ] UI shows "Slow connection" toast on timeout (not a hard error)

---

### 5.8 MEDIUM: Multi-Tab Sync (Bugs #16, #13)

**Requirement**: Multiple browser tabs must not corrupt session state.

**Implementation**:
- Listen to `window.addEventListener('storage', handler)`
- When session key changes in another tab, reload session from localStorage
- Debounce to avoid rapid flicker

**Acceptance Criteria**:
- [ ] Tab A parks session → Tab B sees session parked within 1 second
- [ ] Tab A starts session → Tab B sees new active session
- [ ] Tab A completes session → Tab B clears active session
- [ ] No infinite loop between tabs

---

## 6. Progress Tracker

### Phase 1: CRITICAL Fixes
| # | Task | Status | File(s) | Notes |
|---|------|--------|---------|-------|
| 1.1 | Return sessionId on unique constraint retry | TODO | server/index.ts | |
| 1.2 | Add SELECT...FOR UPDATE to park endpoint | TODO | server/index.ts | |
| 1.3 | Add SELECT...FOR UPDATE to resume endpoint | TODO | server/index.ts | |
| 1.4 | Fix completion handler — check delete result | TODO | App.tsx | |
| 1.5 | Fix completion handler — use fresh state ref | TODO | App.tsx | |
| 1.6 | Add offline delete retry queue | TODO | sessionPersistence.ts | |

### Phase 2: HIGH Fixes
| # | Task | Status | File(s) | Notes |
|---|------|--------|---------|-------|
| 2.1 | Add useRef for activeSession in async handlers | TODO | App.tsx | |
| 2.2 | Fix park handler stale closure | TODO | App.tsx | |
| 2.3 | Fix resume handler stale closure | TODO | App.tsx | |
| 2.4 | Save parked sessions to localStorage | TODO | App.tsx, sessionPersistence.ts | |
| 2.5 | Add auth check on DELETE endpoint | TODO | server/index.ts | |
| 2.6 | Add auth check on park/resume endpoints | TODO | server/index.ts | |
| 2.7 | Fix clock-out session cleanup | TODO | server/index.ts | |

### Phase 3: MEDIUM Fixes
| # | Task | Status | File(s) | Notes |
|---|------|--------|---------|-------|
| 3.1 | Add fetchWithTimeout to all session calls | TODO | sessionPersistence.ts | |
| 3.2 | Add multi-tab storage event sync | TODO | sessionPersistence.ts | |
| 3.3 | Fix network listener global flag | TODO | sessionPersistence.ts | |
| 3.4 | Add cross-midnight date validation | TODO | App.tsx | |

### Previously Completed
| # | Task | Status | Notes |
|---|------|--------|-------|
| 0.1 | Return sessionId from POST /api/active-session | DONE | Fixed 2026-03-26 |
| 0.2 | Update local session ID after sync | DONE | Fixed 2026-03-26 |
| 0.3 | Park fallback to staffId when sessionId mismatches | DONE | Fixed 2026-03-26 |

---

## 7. Testing Plan

### Manual Test Scenarios
| # | Scenario | Steps | Expected |
|---|----------|-------|----------|
| T1 | Normal flow | Start → Add services → Complete → Verify bill | Bill saved, session deleted |
| T2 | Park and resume | Start → Park → Start new → Park → Resume first | Correct session active |
| T3 | Double-tap park | Rapidly click park twice | Only one park succeeds |
| T4 | Double-tap resume | Rapidly click resume twice | Only one resume succeeds |
| T5 | Offline start | Disconnect → Start session → Reconnect | Session syncs to server |
| T6 | Offline complete | Disconnect → Complete session → Reconnect | Bill saved, session deleted |
| T7 | Browser crash recovery | Start session → Kill browser → Reopen | Session restored |
| T8 | Browser crash with parked | Park session → Kill browser → Reopen | Parked sessions restored |
| T9 | Multi-tab park | Tab A has session → Tab B parks it | Tab A sees session gone |
| T10 | Network timeout | Throttle to 2G → Park session | Timeout message, session preserved |
| T11 | Cross-midnight session | Start at 11:55 PM → Complete at 12:05 AM | Correct business date |
| T12 | Another user's session | Try DELETE with wrong staffId | 403 Forbidden |

### Automated Checks
- [ ] TypeScript compilation — zero errors
- [ ] All session endpoints return correct response shapes
- [ ] localStorage keys are properly cleaned up after completion
- [ ] No unhandled promise rejections in session code

---

## 8. Rollout Plan

| Phase | Timeline | Scope |
|-------|----------|-------|
| Phase 1 | Immediate | CRITICAL fixes — deploy ASAP |
| Phase 2 | Next session | HIGH fixes — deploy within 2 days |
| Phase 3 | Following session | MEDIUM fixes — deploy within 5 days |
| Monitoring | Ongoing | Watch server logs for session errors |

---

## 9. Risk Assessment

| Risk | Mitigation |
|------|-----------|
| Breaking existing sessions during fix | All fixes are backward-compatible. Temp IDs still fall back to staffId lookup |
| Performance impact of FOR UPDATE locks | Locks are row-level, held for <100ms per request |
| localStorage quota exceeded | Session data is small (~2KB). Monitor with try/catch |
| Multi-tab sync infinite loop | Debounce storage events, only react to foreign changes |

---

## 10. Appendix: Bug Reference

Full audit with 28 identified issues available in the session audit conducted 2026-03-26. Each fix task above maps to one or more bugs from the audit.

**Bug Severity Distribution**:
- CRITICAL: 5 (all addressed in Phase 1)
- HIGH: 8 (all addressed in Phase 2)
- MEDIUM: 10 (4 priority items in Phase 3, rest deferred)
- LOW: 5 (deferred — cosmetic/edge cases)
