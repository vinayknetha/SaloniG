# /audit backend - Backend Audit

Run 5 specialized agents to audit backend code. Write report to kb/audit-report.md.

---

## PHASE 1: CREATE TODOWRITE

```
1. [pending] Prerequisites: go build and go test pass
2. [pending] Spawn 5 agents in parallel
3. [pending] ⏸️ REFLECT: Did I actually spawn all 5, or skip some?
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
cd backend && go build ./...
```
```bash
cd backend && go test ./...
```

If either fails → "Run `/verify` first" and STOP.

---

## PHASE 3: SPAWN 5 AGENTS IN PARALLEL

**Launch ALL in a single message using multiple Task tool calls.**

### Agent 1: Security
```
Task(subagent_type=Explore, prompt="
Security audit of backend code.

Check for:
1. Secrets in code (AWS_, PRIVATE_, password=, api_key=, secret=)
2. SQL injection (string concatenation in queries, raw SQL without parameterization)
3. JWT issues (weak secrets, missing expiry validation)
4. Missing auth checks on handlers
5. Exposed internal errors to users
6. CORS misconfiguration

Files: backend/internal/handlers/**/*.go, backend/internal/middleware/*.go, backend/config/*.go

BASH RULE: One command per Bash call. No pipes, no &&.

Report: | Severity | File:Line | Issue | Recommendation |
")
```

### Agent 2: Architecture
```
Task(subagent_type=Explore, prompt="
Backend architecture compliance audit.

Check for:
1. Layer violations:
   - Handlers importing Ent directly (should use service)
   - Services importing net/http (should not know HTTP)

2. Pattern compliance:
   - All Ent schemas have Policy() method
   - Handler DTOs in separate *_models.go files

3. File organization:
   - No generic handler.go (should be {module}_handler.go)
   - No empty folders
   - Sub-handler files prefixed with module name

4. DRY violations:
   - Similar code in multiple handlers
   - Duplicate response patterns

   EXCEPTIONS (NOT violations):
   - ErrorResponse/SuccessResponse in *_models.go → Swagger doc types
   - Handler-specific DTOs → Each handler needs own request/response shapes

5. Raw SQL for entity CRUD (BLOCKING):
   - VIOLATION: INSERT/UPDATE/DELETE/SELECT on business entities
   - WARRANTED: SET search_path, CREATE SCHEMA, pg_* queries, testutils/
   - Must use Ent ORM for entity operations

Files: backend/internal/**/*.go, backend/pkg/**/*.go

BASH RULE: One command per Bash call. No pipes, no &&.

Report: | Category | File:Line | Violation | Fix |
")
```

### Agent 3: Quality
```
Task(subagent_type=Explore, prompt="
Backend quality audit.

Check for:
1. Test coverage:
   - Handler folders without ANY *_test.go → P1 CRITICAL
   - Tests with t.Skip() → P1
   - Services without tests → P2

   EXCEPTIONS:
   - t.Skip() with valid reason → Document but not P1
   - Consolidated test files covering multiple handlers → Valid

2. Code quality:
   - Files >700 lines (excluding *_test.go, *_models.go, cohesive single-entity handlers)
   - Files with >30 imports
   - TODO/FIXME comments

3. Configurability:
   - Hardcoded time.Hour/Minute/Second in services
   - Hardcoded thresholds (if x > 10)

   EXCEPTIONS:
   - Platform-level constants → Not org-specific
   - DefaultXConfig() functions → Config defaults
   - Technical timeouts → Infrastructure, not business

4. Privacy rules:
   - Schemas missing Policy()
   - Schemas missing tenant filtering

5. API Contract Sync:
   - swagger.json newer than api.generated.ts → BLOCKING

Files: backend/internal/**/*.go, backend/ent/schema/*.go

BASH RULE: One command per Bash call. No pipes, no &&.

Report: | Priority | Category | File:Line | Issue | Effort |
")
```

### Agent 4: Documentation
```
Task(subagent_type=Explore, prompt="
Documentation audit for backend.

Check for:
1. Orphaned docs:
   - Files in kb/ not in DOC-INDEX.md
   - References to removed handlers/services

2. Missing documentation:
   - Handlers without Swagger comments
   - New endpoints not in swagger.json

3. KB docs:
   - kb/architecture/BACKEND-DESIGN.md exists and current
   - kb/rules/backend.md <375 lines

Files: kb/**/*.md, backend/internal/handlers/**/*.go, backend/docs/swagger.json

BASH RULE: One command per Bash call. No pipes, no &&.

Report: | Category | File | Issue | Action |
")
```

### Agent 5: Strategic Alignment
```
Task(subagent_type=Explore, prompt="
Strategic alignment audit - verify code implements KB specs.

Check against:
1. VISION.md:
   - Multi-tenant 2-tier architecture (schema + database)
   - Module-scoped RBAC
   - Template + Override pattern

2. BACKEND-DESIGN.md:
   - OrgModuleConfig for configurable values
   - Workflow engine for state machines

3. ADR-002 (State Machine):
   - 15+ complaint states implemented
   - Gurpartap/statemachine-go used

4. ADR-004 (TDD):
   - Test files exist for handlers
   - Integration tests use PostgreSQL

5. ADR-006 (RBAC):
   - 5 role categories implemented
   - Module-scoped permissions

6. Module specs (GRIEVANCE.md, SAMS.md):
   - SLA timers pause in AWAITING_INFO
   - 7-day reopen window enforced

Files: backend/ent/schema/*.go, backend/internal/services/**/*.go

BASH RULE: One command per Bash call. No pipes, no &&.

Report: | Category | Doc Reference | Expected | Actual | Gap |
")
```

---

## PHASE 4: AGGREGATE RESULTS

```markdown
# Backend Audit Report - ResolvesOne

**Date**: [DATE]
**Scope**: Backend (Go, Ent, handlers, services)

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
- Strategic: [X gaps]

## Quick Wins (<30min)
1. [ ] [issue] - [file] - [fix]
```

---

## PHASE 5: WRITE REPORT

1. Read `kb/audit-report.md` (if exists)
2. Find `# Backend Audit Report` section
3. **If exists** → REPLACE that section
4. **If not** → APPEND new section
5. **If file doesn't exist** → Create with Write tool

**DO NOT present to user until written.**

---

## PHASE 6: PRESENT TO USER

1. Confirm: "Backend audit saved to `kb/audit-report.md`"
2. Present summary (not full report)
3. Offer to add issues to sprint plan

---

## BASH RULE

No `|`, `&&`, `;`, `\` in commands. One command per Bash call.
