# /verify - Technical Verification

Verify implementation quality after task completion. Reads handover, expands TodoWrite with verification items, runs checks, reports results.

---

## PHASE 1: READ CONTEXT

### Actions

1. **Read handover** using Read tool:
   ```
   Read kb/handover.md
   ```

2. **Extract from Task Context**:
   - Task name and line number
   - Files Changed list
   - BLOCKING Checks list
   - Docs Read list

3. **BLOCKING Validation**:
   | Field | Check | FAIL if |
   |-------|-------|---------|
   | Task Invoked | `**Task Invoked**: Yes` exists | Missing (means /task was not used) |
   | Files Changed | Contains file paths | Empty or "[]" |
   | BLOCKING Checks | Contains `- [ ]` items | Empty or generic text |

### If BLOCKING Validation Fails

**STOP.** Do not proceed. Output:

```
VERIFY BLOCKED: Task Context incomplete

Missing:
- [list what's empty]

Action: Run /task (using Skill tool) to properly initialize task before /verify
```

**If Task Invoked is missing**: This means you executed the task manually instead of using `/task`. You MUST use the Skill tool to invoke `/task` for workflow enforcement.

---

## PHASE 2: EXPAND TODOWRITE

**Based on handover, UPDATE TodoWrite with specific verification items.**

### Determine Applicable Checks

| Files Changed Contains | Add These Items |
|------------------------|-----------------|
| `*.go` | Build, Vet, Test, Backend Compliance Agent |
| `*.tsx` | Type-check, Lint, Frontend Compliance Agent |
| `ent/schema/*.go` | Ent Generate check |
| `handlers/*.go` | API Contract verification |
| Any code | Security Agent |
| Any task | Rule Compliance Agent, Code Inspection |

### Update TodoWrite

Add items AFTER existing /task items:

```
# Existing from /task (already completed):
1. [completed] FIND: Task at line N
2. [completed] CONTEXT: Read rules
...
N. [completed] Run /verify - started

# ADD these based on handover:
N+1. [pending] Verify: go build
N+2. [pending] Verify: go vet
N+3. [pending] Verify: go test
N+4. [pending] Verify: pnpm type-check
N+5. [pending] Verify: pnpm lint
N+6. [pending] ⏸️ REFLECT: Did I actually check results, or just run commands?
N+7. [pending] Verify: Backend Compliance Agent
N+8. [pending] Verify: Frontend Compliance Agent
N+9. [pending] Verify: Security Agent
N+10. [pending] Verify: Rule Compliance Agent (FIX/CURL, Gate 8)
N+11. [pending] ⏸️ REFLECT: Did agents find real issues or did I skim results?
N+12. [pending] Verify: Code Inspection (patterns, bloat, size)
N+13. [pending] Verify: API Contracts (if handlers changed)
N+14. [pending] Verify: BLOCKING - [item 1 from handover]
N+15. [pending] Verify: BLOCKING - [item 2 from handover]
...
N+M-2. [pending] ⚠️ RATIONALIZE CHECK: Am I passing verification to move on, or because it's actually verified?
N+M-1. [pending] 🦥 LAZY CHECK: Did I READ each agent output line by line? Or just note "PASS"?
N+M. [pending] Generate Report
```

**⏸️ REFLECT, ⚠️ RATIONALIZE, and 🦥 LAZY are mandatory pauses.** Answer honestly. If uneasy → report FAIL.

**N/A Rule**: Cannot mark any item N/A without AskUserQuestion. N/A = "couldn't verify" = needs user approval.

**Only add items that apply based on Files Changed.**

---

## PHASE 3: AUTOMATED CHECKS

Run each command in separate Bash call. No chaining. **Mark TodoWrite items as you complete them.**

### Backend (if *.go in Files Changed)

```bash
cd backend && go build ./...
```
→ Mark "Verify: go build" complete

```bash
cd backend && go vet ./...
```
→ Mark "Verify: go vet" complete

```bash
cd backend && go test ./... -v
```
→ Mark "Verify: go test" complete

### Frontend (if *.tsx in Files Changed)

```bash
cd frontend && pnpm type-check
```
→ Mark "Verify: pnpm type-check" complete

```bash
cd frontend && pnpm lint
```
→ Mark "Verify: pnpm lint" complete

### Ent Schema (if ent/schema/*.go changed)

```bash
cd backend && go generate ./ent
```
Then verify migrations match schema.

**Any FAIL = Note failure, continue checks, report at end**

---

## PHASE 4: SPAWN AGENTS

**You MUST spawn agents using Task tool.** Mark TodoWrite items as agents complete.

### Agent Prompts

**Backend Compliance Agent** (if *.go):
```
Check these files for backend rule compliance:
[Files Changed - *.go files]

BLOCKING Checks from handover:
[paste BLOCKING Checks]

Verify:
1. Ent privacy rules exist for new schemas
2. Handler follows module naming ({module}_handler.go)
3. Service layer exists between handler and repo
4. No raw SQL (use Ent)
5. Error handling uses proper patterns

BASH RULE: No |, &&, ;, \ in commands. One command per Bash call.

Return: PASS with notes, or FAIL with specific violations
```
→ Mark "Verify: Backend Compliance Agent" complete

**Frontend Compliance Agent** (if *.tsx):
```
Check these files for frontend rule compliance:
[Files Changed - *.tsx files]

BLOCKING Checks from handover:
[paste BLOCKING Checks]

Verify:
1. No fetch/axios in components (use hooks)
2. Hooks in @rone/shared, not apps/
3. Component naming follows conventions
4. No inline styles for layout
5. Error states handled

BASH RULE: No |, &&, ;, \ in commands. One command per Bash call.

Return: PASS with notes, or FAIL with specific violations
```
→ Mark "Verify: Frontend Compliance Agent" complete

**Security Agent** (always for code):
```
Security review of changed files:
[Files Changed]

Check for:
1. BOLA vulnerabilities (missing org/tenant checks)
2. Auth bypass possibilities
3. Input validation gaps
4. Hardcoded secrets
5. SQL injection (if raw queries exist)

Return: PASS with notes, or FAIL with specific vulnerabilities
```
→ Mark "Verify: Security Agent" complete

**Rule Compliance Agent** (always):
```
Check workflow compliance:
[Task name]

Read kb/plan and check:
1. FIX/CURL Pairing: Every FIX-n has FIX-n.CURL
   - Grep for "FIX-" then verify each has ".CURL"
2. No SKIPPED: Check for "**SKIPPED**" without user approval
3. Issues in execution order: FIX tasks before dependent tasks

BASH RULE: No |, &&, ;, \ in commands. One command per Bash call.

Return: PASS or FAIL with specific violations
```
→ Mark "Verify: Rule Compliance Agent" complete

---

## PHASE 5: CODE INSPECTION

Use Grep and Glob tools directly. **Mark "Verify: Code Inspection" when complete.**

### BLOCKING Patterns (FAIL if found)

| Pattern | Tool | Path | Description |
|---------|------|------|-------------|
| `@ts-ignore` | Grep | Files Changed (*.tsx) | TypeScript escape |
| `@ts-nocheck` | Grep | Files Changed (*.tsx) | TypeScript disable |
| `t.Skip` | Grep | Files Changed (*.go) | Skipped test |
| `test.skip` | Grep | Files Changed (*.tsx) | Skipped test |
| Emoji icons | Grep | Files Changed (*.tsx) | Use Lucide instead |
| `fontFamily.*Inter` | Grep | Files Changed (*.tsx) | Wrong font family |

### BLOCKING Files (FAIL if exist)

| Pattern | Tool | Description |
|---------|------|-------------|
| `**/*-v2.*` | Glob | Version bloat |
| `**/*-new.*` | Glob | New file bloat |
| `**/*-fixed.*` | Glob | Fixed file bloat |
| `**/*.bak` | Glob | Backup bloat |

### BLOCKING Checks

| Check | Tool | Condition |
|-------|------|-----------|
| Generic names | Glob | `**/handler.go`, `**/service.go` without module prefix |
| Hooks in apps | Glob | `frontend/apps/**/hooks/*.ts` (should be in shared) |
| File size | Bash wc -l | Go >700 lines, TSX >300 lines (except cohesive single-entity files - see kb/rules/backend.md) |

### GUIDELINE Patterns (Add as next task if found)

| Pattern | Tool | Action |
|---------|------|--------|
| `TODO:` | Grep | Add cleanup task to plan |
| `FIXME:` | Grep | Add fix task to plan |
| `fetch(` in component | Grep | Add refactor task |
| `time.Hour` in services | Grep | Add "make configurable" task |
| `time.Minute` in services | Grep | Add "make configurable" task |

### Pre-existing Issues Rule

**If you find ANY issue during verification that you didn't cause:**
- Compiler warnings (unused vars, deprecated APIs)
- Linter warnings (interface{} vs any, staticcheck, etc.)
- Style issues in touched files
- Failing tests unrelated to current task
- Anything that makes you think "not related to this task"

**You MUST either:**
1. Add to plan: `- [ ] [PRE-EXISTING] {description} | Found in: {file}`
2. OR use AskUserQuestion: "Found pre-existing issue: X. Add to plan or ignore?"

**"Not my problem" is not allowed.** If you see it, track it.

**Common linter warnings to track:**
| Warning | Tag |
|---------|-----|
| `interface{} → any` | `[PRE-EXISTING] Modernize: interface{} → any` |
| `unused variable` | `[PRE-EXISTING] Cleanup: unused var` |
| `deprecated API` | `[PRE-EXISTING] Update: deprecated API` |

→ Mark "Verify: Code Inspection" complete

---

## PHASE 6: VERIFY BLOCKING CHECKS

**For each BLOCKING Check from handover, verify compliance.**

Example BLOCKING Checks and how to verify:

| BLOCKING Check | Verification |
|----------------|--------------|
| No raw SQL | Grep for INSERT/UPDATE/DELETE in Files Changed |
| Privacy rules exist | Read ent/schema/*.go, check for Policy() |
| No @ts-ignore | Grep in Files Changed |
| Hooks in shared | Glob for hooks in apps/ |

→ Mark each "Verify: BLOCKING - [item]" complete as verified

---

## PHASE 7: API CONTRACT VERIFICATION

**Purpose:** Ensure frontend TypeScript types match backend API responses. The "contract" is between backend handlers and frontend consumers.

**Skip if:** No handlers/*.go in Files Changed

### Step 1: Regenerate Swagger Docs

If any handler file changed, regenerate Swagger:

```bash
cd backend
swag init -g cmd/api/main.go -o docs
```

Check for uncommitted changes to `docs/swagger.json`. If changed → Swagger was out of date.

### Step 2: Regenerate Frontend Types

```bash
cd frontend
pnpm generate:api-types
```

Check for uncommitted changes to `frontend/packages/shared/src/types/api.generated.ts`. If changed → types were out of date.

### Step 3: Type Drift Check

Compare actual API response with generated TypeScript type:

1. Run a curl for the changed endpoint
2. Look at the response shape
3. Check the corresponding TypeScript type in `api.generated.ts`
4. **FAIL if:** Response has fields not in the type, or type has required fields not in response

**IMPORTANT: snake_case → camelCase Transformation**

The codebase has TWO type layers:
- `api.generated.ts` = Raw API contract (snake_case) - generated from Swagger
- `types/*.ts` (e.g., `grievance.ts`, `sams.ts`) = Runtime types (camelCase) - what code uses

The axios interceptor in `frontend/packages/shared/src/utils/api.ts` automatically transforms ALL responses:
```typescript
snakeToCamelDeep(response.data)
```

**Do NOT flag as mismatch:**
- API returns `student_id`, frontend type has `studentId` → CORRECT (transformed)
- `api.generated.ts` has `created_at`, `grievance.ts` has `createdAt` → CORRECT

**Only flag as mismatch:**
- Field exists in response but missing from BOTH type files
- Field has different meaning/type (not just casing)

### Step 4: Breaking Change Check

If response shape changed from before:
- Did field get removed? → **BREAKING** - frontend code may crash
- Did field become optional? → **BREAKING** - frontend may not handle undefined
- Did field type change? → **BREAKING** - runtime type mismatch

**If breaking change detected → AskUserQuestion before proceeding.**

### Step 5: Runtime Verification

Run curls from kb/plan related to this task:

```bash
curl -X POST http://localhost:5050/api/v1/endpoint \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"field": "value"}'
```

**One curl per Bash call. No pipes.**

### Step 6: Database Verification

After successful curl (200/201), verify data persisted:

```bash
docker exec resolvesone-shared psql -U postgres -d resolvesone_shared \
  -c "SET search_path TO org_testorg; SELECT * FROM table WHERE condition;"
```

**200 response does NOT mean success.** Check DB.

### Step 7: Security Tests (if auth endpoints)

1. **BOLA Test**: Try accessing with wrong org token
2. **Role Test**: Try unauthorized role
3. **Edge Cases**: Empty token, expired token, malformed token

→ Mark "Verify: API Contracts" complete

---

## PHASE 8: GENERATE REPORT

→ Mark "Generate Report" in_progress

### Report Template

```markdown
## Verification Report

**Task**: [task name from handover]
**Result**: PASS / FAIL

### Automated Checks
- Build: PASS/FAIL
- Vet: PASS/FAIL
- Test: PASS/FAIL
- Type-check: PASS/FAIL (or N/A)
- Lint: PASS/FAIL (or N/A)

### Agent Results
- Backend Compliance: PASS/FAIL/N/A
- Frontend Compliance: PASS/FAIL/N/A
- Security: PASS/FAIL
- Rule Compliance: PASS/FAIL

### BLOCKING Checks Verified
- [item 1]: PASS/FAIL
- [item 2]: PASS/FAIL
...

### Code Inspection
- Blocking patterns found: [count]
- File size violations: [list or none]
- Bloat files: [list or none]

### API Contracts (if handlers changed)
- Swagger regenerated: PASS/FAIL/N/A
- Frontend types regenerated: PASS/FAIL/N/A
- Type drift check: PASS/FAIL/N/A
- Breaking changes: None / [list]
- Curls run: X/Y passed
- DB verification: PASS/FAIL/N/A

### Issues Added to Plan
- [list or "None"]

### Workflow Log Entry
- Docs Read: [list from handover]
- Guided/Gut: [Guided if Docs Read has entries, Gut if empty]
- Code Problem: [Yes/No]
- Workflow Gap: [Yes/No]
```

### PASS Criteria

ALL must be true:
- [ ] Automated checks pass
- [ ] All agents report PASS
- [ ] All BLOCKING Checks verified
- [ ] No BLOCKING patterns found
- [ ] No bloat files
- [ ] FIX/CURL pairing verified
- [ ] No SKIPPED without approval
- [ ] No "NOT EXIST" or "MISSING" without FIX tasks (see below)

### NOT EXIST / MISSING Gate

**If ANY verification check reveals something doesn't exist or is missing:**
- UI component doesn't exist
- API endpoint not implemented
- File not found
- Feature missing

**You MUST add FIX/IMPL tasks to kb/plan BEFORE passing:**
```markdown
- [ ] **FIX-{ID}**: Implement {missing thing} | Found: {context}
- [ ] **FIX-{ID}.CURL.1**: Verify {missing thing} works
```

**"UI NOT EXIST" + PASS is NOT allowed.** Either:
1. Add FIX tasks → then PASS
2. Or FAIL with list of missing items

This prevents verification from "passing" when things are actually incomplete.

→ Mark "Generate Report" complete

---

## PHASE 9: CLEANUP AND CONTINUATION

### On PASS

1. **SET verification marker AND clear task invoked** in handover:
   ```markdown
   **Verified**: Yes
   **Task Invoked**: No
   ```
   (Task Invoked: No ensures next task must use /task via Skill tool)

2. **Update kb/plan**: Add workflow log entry
   ```markdown
   | Task | Docs Read | Guided/Gut | Code Problem? | Workflow Gap? |
   | [task] | [docs] | Guided/Gut | Yes/No | Yes/No |
   ```

3. **Clear Task Context** in handover:
   ```markdown
   ## Current Task Context
   **Task**: [cleared after verify]
   **Files Changed**: []
   **Docs Read**: []
   **BLOCKING Checks**: []
   ```

5. **Check Sprint-Run Mode** in handover:
   - If `Sprint-Run Mode: Active`:
     - Check if more tasks exist in kb/plan
     - If yes: Invoke `/task` using Skill tool
     - If no: Output "Sprint complete" and clear sprint-run mode

### On FAIL

1. Output failure report
2. Do NOT clear handover
3. Do NOT invoke next task
4. Add fix tasks to kb/plan for each failure
5. Wait for fixes, then re-run /verify

---

## QUICK REFERENCE

### TodoWrite Expansion Example

**Handover says:**
- Files Changed: `backend/internal/handlers/grievance/grievance_handler.go`, `backend/ent/schema/complaint.go`
- BLOCKING Checks: No raw SQL, Privacy rules exist, Handler naming

**TodoWrite becomes:**
```
[existing task items...]
N. [completed] Run /verify - started
N+1. [pending] Verify: go build
N+2. [pending] Verify: go vet
N+3. [pending] Verify: go test
N+4. [pending] Verify: Backend Compliance Agent
N+5. [pending] Verify: Security Agent
N+6. [pending] Verify: Rule Compliance Agent
N+7. [pending] Verify: Code Inspection
N+8. [pending] Verify: BLOCKING - No raw SQL
N+9. [pending] Verify: BLOCKING - Privacy rules exist
N+10. [pending] Verify: BLOCKING - Handler naming
N+11. [pending] Verify: API Contracts - Swagger regen
N+12. [pending] Verify: API Contracts - Frontend types regen
N+13. [pending] Verify: API Contracts - Type drift check
N+14. [pending] Verify: API Contracts - Curl tests
N+15. [pending] Generate Report
```

### Common Failures

| Failure | Cause | Fix |
|---------|-------|-----|
| Task Invoked missing | Manual execution, bypassed /task | Use Skill tool to invoke /task |
| Empty Files Changed | /task didn't track | Re-run /task |
| Empty BLOCKING Checks | Rules not read | Re-run /task with rule reading |
| FIX without CURL | Template not used | Add FIX-n.CURL to plan |
| SKIPPED found | Gate 8 bypass | Ask user or remove skip |

---

## BASH RULE

No `|`, `&&`, `;`, `\` in commands. One command per Bash call.

---

Executing verification...
