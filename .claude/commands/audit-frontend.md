# /audit frontend - Frontend Audit

Run 6 specialized agents to audit frontend code. Write report to kb/audit-report.md.

---

## PHASE 1: CREATE TODOWRITE

```
1. [pending] Prerequisites: pnpm type-check and lint pass
2. [pending] Spawn 6 agents in parallel
3. [pending] ⏸️ REFLECT: Did I actually spawn all 6, or skip some?
4. [pending] Wait for all agent results
5. [pending] ⏸️ REFLECT: Did I READ each agent's output line by line?
6. [pending] Aggregate into report
7. [pending] ⚠️ RATIONALIZE CHECK: Am I ignoring issues? Marking things "not important"?
8. [pending] Write to kb/audit-report.md
9. [pending] Present summary to user
```

---

## PHASE 2: PREREQUISITES

Run each in separate Bash call:

```bash
cd frontend && pnpm type-check
```
```bash
cd frontend && pnpm lint
```

If either fails → "Run `/verify` first" and STOP.

---

## PHASE 3: SPAWN 6 AGENTS IN PARALLEL

**Launch ALL in a single message using multiple Task tool calls.**

### Agent 1: Security
```
Task(subagent_type=Explore, prompt="
Security audit of frontend code.

Check for:
1. Secrets in code (API_KEY, SECRET, password, token in .ts/.tsx)
2. XSS vulnerabilities (dangerouslySetInnerHTML, unescaped user input)
3. Hardcoded URLs/endpoints (should use config)
4. Exposed sensitive data in console.log
5. Insecure storage (localStorage vs SecureStore for tokens)

Files: frontend/apps/**/*.tsx, frontend/packages/shared/src/**/*.ts

BASH RULE: One command per Bash call. No pipes, no &&.

Report: | Severity | File:Line | Issue | Recommendation |
")
```

### Agent 2: Architecture
```
Task(subagent_type=Explore, prompt="
Frontend architecture compliance audit.

Check for:
1. Layer violations:
   - Components importing from repositories (should use hooks)
   - fetch/axios in components (should use hooks)

2. Pattern compliance:
   - Hooks in @rone/shared not apps/
   - Repositories use adapter pattern

3. File organization:
   - Standalone files in packages/ui/src/components/ (should be in folders)
   - Duplicate hooks: apps/*/src/hooks/ vs packages/shared/
   - No stores/adapters/repos in apps/ (should be in shared)

4. DRY violations:
   - Duplicate components across apps
   - Similar screens that should share component

   EXCEPTIONS (NOT violations):
   - Similar but app-specific layouts → Different navigation needs
   - Type definitions in multiple files → API types defined where used

5. Two-App Architecture (ADR-006):
   - apps/app contains ONLY consumer screens (STUDENT, RESIDENT, VISITOR)
   - apps/ops contains ONLY operational screens (RESOLVER, FACULTY, MODULE_HEAD)
   - No role screens in wrong app

Files: frontend/apps/**/*.tsx, frontend/packages/**/*.ts

BASH RULE: One command per Bash call. No pipes, no &&.

Report: | Category | File:Line | Violation | Fix |
")
```

### Agent 3: Quality
```
Task(subagent_type=Explore, prompt="
Frontend quality audit.

Check for:
1. BLOCKING violations:
   - @ts-ignore or @ts-nocheck usage
   - Emoji icons as UI elements (should use @tamagui/lucide-icons)
   - fetch/axios in components

   EXCEPTIONS:
   - Arrows in button text ('← Back') → Text, not icons
   - Emoji in comments/test data → Not production UI

2. Visual Identity:
   - Inter/Roboto fonts (should be Space Grotesk/IBM Plex)
   - Missing pressStyle/hoverStyle on interactive elements

3. Styling:
   - StyleSheet.create (should be Tamagui)
   - Hardcoded hex colors (should be tokens)
   - Missing responsive $gtMd props

   EXCEPTIONS:
   - Colors in chart libraries → External lib constraints
   - Theme config files → Source of truth

4. Code quality:
   - Files >300 lines (screens), >700 lines (other)
   - TODO/FIXME comments

   EXCEPTIONS:
   - Test files, generated files → Grow naturally
   - Complex dashboard screens → OK if well-organized

5. Mutation patterns:
   - useMutation with only invalidateQueries (should use setQueryData)
   - Missing onError handling

6. i18n Readiness:
   - Hardcoded user-facing strings

Files: frontend/apps/**/*.tsx, frontend/packages/**/*.tsx

BASH RULE: One command per Bash call. No pipes, no &&.

Report: | Priority | Category | File:Line | Issue | Effort |
")
```

### Agent 4: Documentation
```
Task(subagent_type=Explore, prompt="
Documentation audit for frontend.

Check for:
1. Stale KB references:
   - References to deleted hooks/components in kb/*.md
   - Outdated examples

2. Missing documentation:
   - Large components (>500 lines) without JSDoc
   - Hooks without usage docs

3. KB docs:
   - kb/architecture/FRONTEND-DESIGN.md exists
   - kb/architecture/PATTERN-REGISTRY.md exists

4. Package documentation:
   - README files in packages/shared, packages/ui

Files: kb/**/*.md, frontend/packages/**/*.tsx

BASH RULE: One command per Bash call. No pipes, no &&.

Report: | Category | File | Issue | Action |
")
```

### Agent 5: API Contract Verification
```
Task(subagent_type=Explore, prompt="
API contract verification - verify frontend types match backend responses.

Reference: kb/implementation/backend/curl-testing-cheatsheet.md

Setup:
1. Ensure backend running
2. Get token using .env credentials
3. Parse endpoints from swagger.json

For EVERY endpoint:
1. Curl with auth token (single line, no pipes)
2. Extract response keys with jq (separate command)
3. Find corresponding frontend type in:
   - api.generated.ts (auto-generated)
   - Manual types (auth.ts, grievance.ts, sams.ts, gatepass.ts, platform.ts)
4. Compare response fields to type fields (after snake→camel transform)

Check:
- Response field names match frontend type fields
- Nested objects have correct structure
- Arrays contain expected item shape
- Enum values match type unions

BASH RULE: One command per Bash call. No pipes, no &&.

Report: | Priority | Endpoint | Issue | Frontend Type | Fix |
")
```

### Agent 6: Strategic Alignment
```
Task(subagent_type=Explore, prompt="
Strategic alignment audit - verify code implements KB specs.

Check against:
1. FRONTEND-DESIGN.md:
   - Two-app architecture (consumer → app, operational → ops)
   - Module-aware navigation (tabs filtered by enabled_modules)
   - Runtime branding (OrgBrandingProvider)
   - Provider order (SafeArea → Tamagui → Org → Auth → Branding)

2. ADR-006 (RBAC):
   - Role-to-app mapping correct
   - Context switcher filters by app type
   - Consumer contexts in app, operational in ops

3. ADR-009 (Dashboard):
   - 5-layer architecture implemented
   - Widget components in @rone/ui
   - useDashboardConfig hook exists
   - Permission-based widget visibility

4. PATTERN-REGISTRY.md:
   - Mutation patterns (setQueryData vs invalidate)
   - Hook naming conventions
   - Tamagui styling patterns

5. data-access.md:
   - No fetch in components
   - Hooks call repositories
   - Adapter pattern for online/offline

Files: frontend/apps/**/*.tsx, frontend/packages/**/*.ts

BASH RULE: One command per Bash call. No pipes, no &&.

Report: | Category | Doc Reference | Expected | Actual | Gap |
")
```

---

## PHASE 4: AGGREGATE RESULTS

```markdown
# Frontend Audit Report - ResolvesOne

**Date**: [DATE]
**Scope**: Frontend (apps, packages/shared, packages/ui)

## Health Score: [X/10]

## Critical Issues (P0-P1)
| # | Severity | Category | Issue | File | Fix |

## What's Working Well
- [strengths]

## Summary
- Security: [X issues]
- Architecture: [X violations]
- Quality: [X issues]
- Documentation: [X issues]
- Contract: [X mismatches]
- Strategic: [X gaps]

## Quick Wins (<30min)
1. [ ] [issue] - [file] - [fix]
```

---

## PHASE 5: WRITE REPORT

1. Read `kb/audit-report.md` (if exists)
2. Find `# Frontend Audit Report` section
3. **If exists** → REPLACE that section
4. **If not** → APPEND new section
5. **If file doesn't exist** → Create with Write tool

**DO NOT present to user until written.**

---

## PHASE 6: PRESENT TO USER

1. Confirm: "Frontend audit saved to `kb/audit-report.md`"
2. Present summary (not full report)
3. Offer to add issues to sprint plan

---

## BASH RULE

No `|`, `&&`, `;`, `\` in commands. One command per Bash call.
