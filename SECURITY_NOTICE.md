# Security Notice

**Date**: 2026-02-10  
**Status**: CRITICAL SECURITY ISSUES ADDRESSED

---

## 🚨 Immediate Actions Taken

### 1. `.env` File Security Fix

**Issue**: Production database credentials were committed to version control in `.env` file.

**Actions Completed**:
- ✅ Removed `.env` from git tracking
- ✅ Sanitized `.env` to contain placeholders only
- ✅ Updated `.gitignore` to prevent future `.env` commits
- ✅ Enhanced `.env.example` with comprehensive documentation

**⚠️ CRITICAL: Action Required by Repository Owner**

The following production credential was exposed in Git history and must be rotated immediately:

```
Database: postgresql://neondb_owner:npg_W96lVnmuScvR@ep-calm-tooth-a6pv1hha.us-west-2.aws.neon.tech/neondb
```

**Steps to Secure Your Database**:

1. **Rotate Database Credentials** (Neon Console):
   - Log into your Neon dashboard
   - Navigate to your project settings
   - Reset database password
   - Update `DATABASE_URL` in your production environment variables

2. **Remove Sensitive Data from Git History**:
   ```bash
   # Option 1: Use BFG Repo-Cleaner (recommended)
   git clone --mirror https://github.com/vinayknetha/SaloniG.git
   java -jar bfg.jar --delete-files .env SaloniG.git
   cd SaloniG.git
   git reflog expire --expire=now --all
   git gc --prune=now --aggressive
   git push --force
   
   # Option 2: Use git-filter-repo
   git filter-repo --path .env --invert-paths
   git push --force
   ```

3. **Update Production Environment**:
   - Railway/Render/Vercel: Update `DATABASE_URL` environment variable
   - Never commit `.env` files again

4. **Enable Secret Scanning** (GitHub):
   - Go to Repository Settings → Security → Secret Scanning
   - Enable "Push protection" to prevent future credential commits

---

### 2. Dependency Vulnerabilities Fixed

**Issue**: 21 high-severity npm vulnerabilities detected.

**Actions Completed**:
- ✅ Updated axios from 1.13.2 → 1.13.4+ (fixed GHSA-43fc-jf86-j433)
- ✅ Updated AWS SDK packages (fixed fast-xml-parser DoS vulnerability)
- ✅ Ran `npm audit fix` - reduced vulnerabilities from 21 → 1

**Remaining Issue**:
- **xlsx** package (v0.18.5) has known vulnerabilities:
  - Prototype Pollution (GHSA-4r6h-8v6p-xvw6)
  - ReDoS (GHSA-5pgg-2g8v-p4x9)
  - **No fix available** - upgrade to v0.20.2+ breaks API compatibility
  
**Mitigation**:
- If Excel export functionality is critical, audit usage and validate all inputs
- Consider alternative packages: `exceljs`, `xlsx-populate`
- If unused, remove the dependency

---

### 3. Test Failures Fixed

**Issue**: 6 tests failing due to missing `LanguageProvider` wrapper.

**Actions Completed**:
- ✅ Updated `tests/utils/test-utils.tsx` to include `LanguageProvider`
- ✅ All 841 tests now passing (100% pass rate)

---

## 📋 Additional Security Recommendations

### High Priority (Implement Soon)

1. **Environment Variable Validation**
   - Add startup validation for required environment variables
   - Fail fast if critical vars are missing
   - See: `ISSUES_ANALYSIS.md` Issue #5

2. **Rate Limiting on Auth Endpoints**
   - Current limit (100 req/15min) is too permissive
   - Implement stricter limits for login/password reset (5 req/15min)
   - See: `ISSUES_ANALYSIS.md` Issue #9

3. **Remove DEBUG Code**
   - 70+ `console.log`/`console.error` statements expose sensitive data
   - Implement proper logging library (winston, pino)
   - See: `ISSUES_ANALYSIS.md` Issue #7

4. **Missing Authorization Check**
   ```typescript
   // server/index.ts:610
   // TODO: Add role check - only owners should access this
   app.get('/api/stores', async (req, res) => { ... });
   ```
   This endpoint has no authorization - **ANY** authenticated user can access all stores.

### Medium Priority

5. **Input Validation on File Uploads**
   - Add file size limits (5MB max)
   - Validate file types (images, PDFs only)
   - See: `ISSUES_ANALYSIS.md` Issue #13

6. **CSRF Protection**
   - No CSRF tokens for state-changing operations
   - Cookie-based auth vulnerable without CSRF
   - See: `ISSUES_ANALYSIS.md` Issue #22

7. **Password Complexity**
   - Current: minimum 6 characters (weak)
   - Recommended: 8+ chars, mixed case, numbers, special chars
   - See: `ISSUES_ANALYSIS.md` Issue #24

---

## 📖 Reference Documents

- **Full Analysis**: See `ISSUES_ANALYSIS.md` for complete list of 31 identified issues
- **Environment Setup**: See `.env.example` for all configuration options
- **Testing**: All 841 tests passing after fixes

---

## ✅ Verification Checklist

Before deploying to production, verify:

- [ ] Database credentials rotated in Neon dashboard
- [ ] `.env` removed from Git history
- [ ] Production environment variables updated with new credentials
- [ ] GitHub Secret Scanning enabled
- [ ] All 841 tests passing
- [ ] Dependencies updated (1 remaining vulnerability documented)
- [ ] Authorization checks added to sensitive endpoints
- [ ] DEBUG statements removed from production code

---

## 🆘 Support

If you need assistance with:
- Rotating credentials
- Removing sensitive data from Git history
- Setting up secret scanning
- Any security-related questions

Please open a GitHub issue with the `security` label.

---

**Last Updated**: 2026-02-10  
**Next Security Audit**: Recommended within 30 days
