# Sprint Planning: $ARGUMENTS

Plan a sprint by creating tasks in `kb/plan` for `/task` to execute.

---

## PHASE 1: VALIDATE

### If $ARGUMENTS is empty:
```
Usage: /sprint <name>

Predefined modules:
  /sprint foundation          → Ent ORM, auth, multi-tenancy, monorepo
  /sprint grievance           → Complaint lifecycle, SLA, escalation
  /sprint sams | attendance   → Attendance marking, sessions, offline
  /sprint gatepass | gate     → QR passes, visitors, vehicles

Custom sprints:
  /sprint tamagui-migration   → Any custom sprint name works
  /sprint cleanup             → Describe the goal and I'll plan it
```

**STOP.** Do not continue.

### If $ARGUMENTS is provided:
- **Predefined** (foundation, grievance, sams, gatepass): Read module doc from `kb/modules/`
- **Custom**: $ARGUMENTS is the sprint spec

Continue to Phase 2.

---

## PHASE 2: PREREQUISITES

### Create TodoWrite for planning:
```
1. [in_progress] Prerequisites: Check kb/plan status
2. [pending] Prerequisites: Check sprint dependencies
3. [pending] Context: Read VISION, MVP, handover
4. [pending] Context: Read module doc or explore codebase
5. [pending] ⏸️ REFLECT: Did I actually read and understand, or skim to move forward?
6. [pending] Context: Check ADRs and field-pulse
7. [pending] Plan: Create phase structure
8. [pending] ⚠️ RATIONALIZE CHECK: Does plan cover ALL requirements from docs? Any gaps I'm ignoring?
9. [pending] 🦥 LAZY CHECK: Am I creating a shallow plan to finish faster? Missing edge cases?
10. [pending] Plan: Write to kb/plan
11. [pending] Confirm: Update handover, request approval
```

**⏸️ REFLECT, ⚠️ RATIONALIZE, and 🦥 LAZY are mandatory pauses.** Answer honestly before continuing.

### Check kb/plan using Glob tool:
```
pattern="kb/plan"
```

**If exists** → Read it, find Status line:

| Status | Action |
|--------|--------|
| `Complete` | Archive: `mv kb/plan kb/plan-archived-[Name]-YYYYMMDD` |
| `In Progress` | Use AskUserQuestion: Continue? Archive? Overwrite? |

**If missing** → Proceed.

→ Mark "Prerequisites: Check kb/plan status" complete.

### Check sprint prerequisites using Grep tool:

| Sprint | Prerequisite | Grep |
|--------|--------------|------|
| `foundation` | None | Always OK |
| `grievance` | Foundation | `pattern="- \[x\] Foundation" path="kb/handover.md"` |
| `sams` | Foundation | `pattern="- \[x\] Foundation" path="kb/handover.md"` |
| `gatepass` | Foundation | `pattern="- \[x\] Foundation" path="kb/handover.md"` |

**If prerequisite missing** → "Foundation must be completed first. Run `/sprint foundation`" and STOP.

→ Mark "Prerequisites: Check sprint dependencies" complete.

---

## PHASE 3: CONTEXT

### Read core docs using Read tool:
1. `kb/VISION.md`
2. `kb/MVP.md`
3. `kb/handover.md`

→ Mark "Context: Read VISION, MVP, handover" complete.

### Read sprint-specific docs:

| Sprint | Doc |
|--------|-----|
| `foundation` | `kb/architecture/foundation-patterns.md` |
| `grievance` | `kb/modules/GRIEVANCE.md` |
| `sams` | `kb/modules/SAMS.md` |
| `gatepass` | `kb/modules/GATE-PASS.md` |
| Custom | Explore codebase with Glob/Grep |

→ Mark "Context: Read module doc" complete.

### Cross-reference check:

**ADRs** (Glob then Read):

| Module | Relevant ADRs |
|--------|---------------|
| `foundation` | ADR-001 (multi-tenant), ADR-006 (RBAC) |
| `grievance` | ADR-002 (state machine), ADR-004 (TDD), ADR-005 (integration) |
| `sams` | ADR-003 (atomic design), ADR-007 (i18n) |
| `gatepass` | ADR-003 (atomic design) |

**field-pulse patterns** (Glob tool):
```
pattern="../field-pulse/go/internal/**/*.go"   # Backend
pattern="../field-pulse/go/ent/schema/*.go"    # Ent
pattern="../field-pulse/ui/src/**/*.tsx"       # Frontend
```

→ Mark "Context: Check ADRs and field-pulse" complete.

---

## PHASE 4: PLAN

### Sprint Structure

**Sizing:**
- 1 Sprint = ~5-7 sessions
- 1 Session = ~2-4 hours
- 1 Task = 1-2 hours

**Task Format: VERTICAL SLICES**

Each task is tied to a **CURL test** with all verification bundled:
```
###### TASK N: [Description tied to what CURL tests]
- [ ] **Backend**: [Implementation if needed, or N/A]
- [ ] **CURL**: [The specific API test]
- [ ] **URL**: [Endpoint exists in backend routes]
- [ ] **Contract-BE**: [Backend returns expected response shape/error code]
- [ ] **Contract-FE**: [Frontend repo/hook handles response correctly]
- [ ] **FE-URL**: [Frontend repo/hook calls correct endpoint]
- [ ] **DB**: [Data verification query]
- [ ] **Audit**: [Audit log verification]
- [ ] **UI**: [Frontend component exists to trigger this]
```

**Why Vertical Slices:**
- Catches contract mismatches immediately (missing fields, wrong types, different semantics)
- Each task is independently verifiable - run CURL, see result
- No "big bang" integration - issues surface incrementally
- Parallel-safe - two people can work on different tasks

**Note: snake_case → camelCase is NOT a mismatch**
- Backend returns `session_id`, frontend expects `sessionId` → CORRECT
- Axios interceptor (`api.ts`) auto-transforms all responses via `snakeToCamelDeep()`
- `api.generated.ts` = raw contract (snake_case), `types/*.ts` = runtime types (camelCase)

**When NOT to use vertical slices:**
- Sequential user journeys (13F, 13G, 13H) - steps depend on previous
- Security audits - standalone validation checks
- Cleanup/refactor tasks - iterative fix loops

→ Mark "Plan: Create phase structure" complete.

### Write kb/plan using Write tool:

```markdown
# Sprint: [Name]

**Goal**: [One sentence]
**Started**: [DATE]
**Status**: In Progress

---

## Phase 1: [Name]

> **What**: [Brief description]
> **Why**: [Business value]

### 1.1 [Feature Area]

###### Implementation (if needed)
- [ ] **IMPL.1**: [Backend implementation]
- [ ] **IMPL.2**: [Another implementation step]

###### TASK 1: Create Resource
- [ ] **CURL**: `POST /api/v1/resource` → 200
- [ ] **URL**: Endpoint exists | **FE-URL**: Repo calls correct endpoint
- [ ] **Contract-BE**: Returns ResourceDTO | **Contract-FE**: Repo handles response
- [ ] **DB**: Record created | **Audit**: command_sources entry

###### TASK 2: Validation Error
- [ ] **CURL**: `POST /api/v1/resource` missing field → 400
- [ ] **Contract-BE**: {code: "VALIDATION_ERROR"} | **Contract-FE**: Form shows error

###### Documentation
- [ ] **DOC.1**: Update kb/modules/[MODULE].md

---

## Phase N: Verification & Hardening

### N.1 Permission Audit
- [ ] **N.1.1 Grep for handlers WITHOUT permission checks**

### N.2 File Size Audit
- [ ] **N.2.1 Check >700 lines (Go) or >300 lines (screens)**

### N.3 Contract Audit
- [ ] **N.3.1 Verify all frontend types match backend API responses**

---

## Blocked Tasks
- [ ] **[Task]**: Needs [dependency]

---

## Workflow Log
| Task | Docs Read | Guided/Gut | Code Problem? | Workflow Gap? |
|------|-----------|------------|---------------|---------------|

---

## Definition of Done
- [ ] All tests pass (`go test`, `pnpm type-check`, `pnpm lint`)
- [ ] All CURL tests in vertical slices pass
- [ ] All Contract checks verified
- [ ] All DB/Audit checks verified
- [ ] File size audit complete
```

**Vertical Slice Checklist (per task):**
| Check | What to verify |
|-------|----------------|
| **CURL** | API endpoint works as expected |
| **URL** | Endpoint registered in backend routes |
| **Contract-BE** | Backend returns expected response shape/error code |
| **Contract-FE** | Frontend repo/hook handles response correctly (check `types/*.ts`, not `api.generated.ts`) |
| **FE-URL** | Frontend repo/hook calls the correct endpoint |
| **DB** | Data persisted/queried correctly |
| **Audit** | Audit log entry created |
| **UI** | Component exists to trigger this action |

**Contract-FE Note:** Check runtime types (`grievance.ts`, `sams.ts`) not `api.generated.ts`. The axios interceptor transforms snake_case → camelCase automatically.

→ Mark "Plan: Write to kb/plan" complete.

---

## PHASE 5: CONFIRM

### Update handover using Edit tool:
Add `Active Sprint: [Name]` to handover.

### Request approval using AskUserQuestion:
"Sprint plan written to `kb/plan`. Ready to review and begin?"

Options:
- Review and start with `/task`
- Make changes first
- Cancel sprint

→ Mark "Confirm: Update handover, request approval" complete.

---

## REFERENCE: FIX Task Template (Vertical Slice)

**When discovering issues during sprint, add as vertical slice:**
```markdown
##### FIX-{ID}: {Brief description}

> **Why**: {Explanation of the issue}

###### Implementation
- [ ] **IMPL.1**: {Fix description} | Location: {file:line}

###### TASK 1: {Verification tied to CURL}
- [ ] **CURL**: {API call} → {expected result}
- [ ] **Contract-BE**: {Backend response shape/error code}
- [ ] **Contract-FE**: {Frontend handles response correctly}
- [ ] **DB**: {Data verification if applicable}
- [ ] **Audit**: {Audit check if applicable}
```

**Minimal FIX (simple bug):**
```markdown
###### FIX-{ID}: {Description}
- [ ] **IMPL**: {Fix} | Location: {file:line}
- [ ] **CURL**: {Validation test} → {expected}
```

FIX without CURL will FAIL /verify.

---

## REFERENCE: Foundation Sprint

Foundation includes 8 phases - see `kb/architecture/foundation-patterns.md`:
1. Backend Setup & Docker
2. Multi-Tenancy
3. Migrations & Ent
4. Auth System
5. Frontend Monorepo
6. Multi-Platform
7. Frontend Auth
8. Integration

---

## REFERENCE: Sprint Order

```
/sprint foundation  → FIRST (required by all)
        ↓
/sprint grievance ──┬── Can run in parallel
/sprint sams ───────┘
        ↓
/sprint gatepass    → Can be later
```

---

## SPRINT COMPLETION

When /task completes all tasks, it will:
1. Run Definition of Done checks (go test, pnpm type-check, pnpm lint)
2. Update kb/plan: `Status: Complete`
3. Update handover: Mark sprint `[x]` complete
4. Announce: "Sprint complete! Run `/sprint <next-module>`"

---

## BASH RULE

No `|`, `&&`, `;`, `\` in commands. One command per Bash call.

---

Planning sprint: $ARGUMENTS
