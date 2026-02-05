# Task: $ARGUMENTS

Execute a task from kb/plan with full workflow enforcement.

---

## COMPACTION CHECK

If conversation starts with "This session is being continued...":
- You were **COMPACTED** - read docs fresh, don't trust memory
- Note `Compacted: Yes` in Task Context

---

## PHASE 1: FIND

### If $ARGUMENTS is empty:

1. **Read kb/plan** using Read tool
   - Missing → "Run `/sprint <module>` to create one" and STOP
   - Status: Complete → "Run `/sprint <next-module>`"

2. **Read kb/handover.md** using Read tool

3. **Find first unchecked task** using Grep tool:
   ```
   pattern="^- \[ \]" path="kb/plan" output_mode="content" head_limit=1
   ```

   **Task Type Check**:
   | Tag | Meaning | Action |
   |-----|---------|--------|
   | `[PRE-EXISTING]` | Real task from earlier discovery | Execute normally |
   | `[DEFERRED]` | User-approved skip | Skip to next task |
   | `[BLOCKED]` | Waiting on dependency | Skip to next task |
   | No tag | Regular task | Execute normally |

4. **Edit handover** - Initialize Task Context:
   ```markdown
   **Verified**: No
   **Task Invoked**: Yes

   ## Current Task Context
   **Task**: [task from plan with line number]
   **Compacted**: [Yes/No]
   **Files Changed**: []
   **Docs Read**: []
   **BLOCKING Checks**: []
   ```

   **IMPORTANT**:
   - Setting `**Verified**: No` clears any previous verification
   - Setting `**Task Invoked**: Yes` proves /task was used (not manual execution)
   - /verify will FAIL if `**Task Invoked**: Yes` is missing

5. **Announce**: "Continuing with: [task]"

### If $ARGUMENTS has content:

1. Read kb/plan
2. Edit plan: Add `- [ ] [AD-HOC] $ARGUMENTS (added YYYY-MM-DD)`
3. Initialize Task Context as above
4. Announce: "Added to plan: $ARGUMENTS"

---

## PHASE 2: CONTEXT

**Read kb/DOC-INDEX.md** for navigation, then read rules based on file types:

| Files | Read | Extract to BLOCKING Checks |
|-------|------|---------------------------|
| `*.go` | `kb/rules/backend.md` | § Enforcement Summary |
| `*.tsx` | `kb/rules/frontend.md` | § Enforcement Summary |
| hooks/repos | `kb/rules/data-access.md` | § Enforcement Summary |

**Edit handover** - Populate BLOCKING Checks:
```markdown
**BLOCKING Checks**:
- [ ] [item 1 from rule file]
- [ ] [item 2 from rule file]
...
```

**Read module docs if applicable:**
- Grievance → `kb/modules/GRIEVANCE.md`
- SAMS → `kb/modules/SAMS.md`
- Gate Pass → `kb/modules/GATE-PASS.md`

---

## PHASE 3: RECON

1. **Search codebase** using Grep/Glob tools for similar patterns
2. **Check field-pulse** using Glob: `../field-pulse/go/` or `../field-pulse/ui/`
3. **Read ADRs** if task involves:
   | Topic | ADR |
   |-------|-----|
   | Workflow/state machine | ADR-002 |
   | UI components | ADR-003 |
   | Backend tests | ADR-004, ADR-005 |
   | RBAC/roles | ADR-006 |

---

## PHASE 4: DECIDE

**Use AskUserQuestion tool if:**
- Multiple valid approaches exist
- Unexpected constraints block implementation
- Scope needs to expand beyond plan
- Any situation where you'd otherwise make assumption

**After user responds:**
| Response | Action |
|----------|--------|
| User picks approach | Proceed with that approach |
| User says defer | Add `[DEFERRED]` to task, move to next |
| Scope expands | Edit plan to add tasks before proceeding |

**Decision Communication Rule:**
When making any "NOT NEEDED" or "N/A" judgment, explain WHY proactively:
- Bad: "PE-5: NOT NEEDED" (user has to ask "why?")
- Good: "PE-5: NOT NEEDED - field already validated in schema layer, see complaint.go:45"

---

## PHASE 5: PLAN

**Use TaskCreate tool** to create each task (hook tracks these automatically):

**REQUIRED marker tasks** (hook will BLOCK completion without these):
```
TaskCreate: "⏸️ REFLECT: Am I rushing? Do I understand the task fully?"
TaskCreate: "⚠️ RATIONALIZE CHECK: Would user approve if they saw exactly what I did?"
TaskCreate: "🦥 LAZY CHECK: Any stubs? TODO/FIXME added? Workarounds instead of fixes?"
```

**Standard tasks to create:**
```
TaskCreate: "FIND: Task at line [N] in kb/plan"
TaskCreate: "CONTEXT: Read rules, populate BLOCKING Checks in handover"
TaskCreate: "RECON: Search codebase, check field-pulse"
TaskCreate: "⏸️ REFLECT: Am I rushing? Do I understand the task fully?"
TaskCreate: "DECIDE: AskUserQuestion if multiple approaches (or N/A)"
TaskCreate: "Implementation: [step 1]"
TaskCreate: "Implementation: [step 2]"
...
TaskCreate: "⏸️ REFLECT: Done thoroughly or just done? Any shortcuts taken?"
TaskCreate: "⚠️ RATIONALIZE CHECK: Am I about to skip/justify?"
TaskCreate: "🦥 LAZY CHECK: Any stubs (nil/empty returns)? Any TODO/FIXME I added?"
TaskCreate: "PRE-COMPLETE: Check for added TODO/FIXME → must be tasks in plan"
TaskCreate: "PRE-COMPLETE: Re-read original task - does output match intent?"
TaskCreate: "PRE-COMPLETE: Count X/Y items, if < planned → AskUserQuestion"
TaskCreate: "Run /verify"
```

**For vertical slice tasks (from sprint plan), match the slice sub-items:**
```
TaskCreate: "FIND: Task at line [N] in kb/plan"
TaskCreate: "CONTEXT: Read rules, populate BLOCKING Checks"
TaskCreate: "⏸️ REFLECT: Am I rushing? Do I understand the task fully?"
TaskCreate: "Backend: [implementation from IMPL item]"
TaskCreate: "CURL: [run the curl test]"
TaskCreate: "URL: Verify endpoint registered in routes"
TaskCreate: "Contract-BE: Verify response shape matches swagger"
TaskCreate: "Contract-FE: Verify repo/hook handles response (check types/*.ts, not api.generated.ts)"
TaskCreate: "FE-URL: Verify repo/hook calls correct endpoint"
TaskCreate: "DB: [run data verification query]"
TaskCreate: "Audit: Verify audit log entry"
TaskCreate: "UI: Verify component exists to trigger this"
TaskCreate: "⏸️ REFLECT: Did I actually verify each sub-item or just skim?"
TaskCreate: "⚠️ RATIONALIZE CHECK: Am I marking NOT EXIST without adding FIX tasks?"
TaskCreate: "🦥 LAZY CHECK: Any stubs? Skipping curls? Skipping DB checks?"
TaskCreate: "Run /verify"
```

**Vertical slice rules:**
- Each sub-item in the plan gets its own TaskCreate
- NOT EXIST = must add FIX task to plan before marking complete (hook enforced)
- Contract-FE: Check runtime types (`grievance.ts`, `sams.ts`), not `api.generated.ts` - axios interceptor transforms snake_case → camelCase
- Skip sub-items only with N/A + explanation (e.g., "DB: N/A - read-only endpoint")

**Mandatory pause items - don't tick without answering:**
- ⏸️ **REFLECT**: Pause and check if rushing or skimming
- ⚠️ **RATIONALIZE**: Catch self-justification for skipping/cutting corners
- 🦥 **LAZY**: Catch avoiding tedious but necessary work

If uneasy about any answer → AskUserQuestion.

**DO NOT write to a file** - use TaskCreate tool. Hook tracks TaskCreate calls automatically.

**For curl-only tasks (use TaskCreate for each):**
```
TaskCreate: "FIND: Task at line [N] in kb/plan"
TaskCreate: "CONTEXT: Read rules, populate BLOCKING Checks"
TaskCreate: "DATA CHECK: Is test data set up?"
TaskCreate: "Run [curl ID]: [description]"
...
TaskCreate: "⏸️ REFLECT: Each curl verified, or just executed? Results make sense?"
TaskCreate: "⚠️ RATIONALIZE CHECK: Am I skipping curls because 'no data'?"
TaskCreate: "🦥 LAZY CHECK: Am I avoiding running all curls?"
TaskCreate: "Update plan: PASS/FAIL for each"
TaskCreate: "Run /verify"
```

**"No test data" is NOT a reason to skip curls.** Either set up the data or AskUserQuestion.

---

## PHASE 6: IMPLEMENT

### Before Creating Files - Naming Check
- Backend → check `kb/rules/backend.md` § Naming Conventions
- Frontend → check `kb/rules/frontend.md` § Naming Conventions
- Quick test: "If someone greps for this module, will they find this file?"

**As you work:**
- Edit handover: Add files to `Files Changed`
- Edit plan immediately when issues found (don't batch)

### Backend Order (New Features)
1. Ent schema → `go generate ./ent`
2. Write failing test
3. Implement: Repo → Service → Handler
4. Make test pass

### Backend Order (Test Coverage Tasks)
When task is "Write tests for X" or "Add test coverage":
1. **Read existing code first** - Ent schemas, handlers, services
2. Fix mismatches if found
3. Write tests based on actual implementation
4. `go test ./...`

### Frontend Order
Types → Adapter → Repository → Hook → Component

### Discovered Issues

**Use FIX/CURL Template** (copy-paste):
```markdown
- [ ] **FIX-{ID}**: {description} | Location: {file:line}
- [ ] **FIX-{ID}.CURL.1**: {validation curl}
```
Add INLINE after current task. Both lines required.

### Type Regeneration (if handlers changed)

```bash
# From backend/
swag init -g cmd/api/main.go -o docs
```
```bash
# From frontend/
pnpm generate:api-types
```

### Test Failure Decision

If test fails, explicitly decide:
| Decision | Action |
|----------|--------|
| Test is wrong | Fix test, document why |
| Implementation is wrong | Fix code, re-run test |

Never ignore failing tests.

### Documentation (if significant changes)

| Change Type | Update |
|-------------|--------|
| New API endpoint | `curl-testing-cheatsheet.md` |
| New pattern | `PATTERN-REGISTRY.md` |
| Architecture decision | New ADR |
| Module behavior | `kb/modules/[MODULE].md` |

---

## PHASE 7: PRE-VERIFY

**Before invoking /verify, complete PRE-COMPLETE items:**

1. **Re-read original task** from kb/plan
2. **Count done vs planned** - X/Y items
3. **Outcome verification** - Verify actual results, not just "action completed":
   | Action | Insufficient | Required |
   |--------|--------------|----------|
   | API returned 200 | ❌ | Check DB has data |
   | Test passed | ❌ | Test actually tests behavior |
   | Config updated | ❌ | System behavior changed |
4. **File size check** - No file >700 lines (Go) or >300 lines (screens)
   - Exception: Cohesive single-entity files (CRUD + lifecycle for one entity) are OK
   - If exceeded AND low cohesion → Add "Split [file]" as next task

**If thinking any of these → STOP and use AskUserQuestion:**
- "good enough for now"
- "can finish later"
- "scope limitation"
- done < planned

---

## PHASE 8: VERIFY

```
Use Skill tool with skill: "verify"
```

- **PASS** → Continue to complete
- **FAIL** → Fix issues, re-run /verify

---

## PHASE 9: COMPLETE

1. Edit plan: `- [ ]` → `- [x]` for completed task
2. Announce: "Task complete. Run /task for next."

In sprint-run mode, /verify auto-invokes next /task.

---

## REFERENCE: When to AskUserQuestion

| Situation | Required? |
|-----------|-----------|
| Multiple valid approaches | Yes |
| Unexpected constraints | Yes |
| Scope expansion | Yes |
| Missing data you'd skip for | Yes |
| Test fails, unclear if test or impl wrong | Yes |
| Anything you'd mark SKIPPED or N/A | Yes |
| Technical blocker | Yes |
| Marking test as N/A | Yes - N/A = "couldn't run" = needs approval |

**Constraint Examples (ask immediately):**
- "OrgModuleConfig doesn't have PLATFORM module" → Ask for approach
- "This API doesn't exist yet" → Ask: implement now or defer?
- "Found 3 ways to do this" → Ask which approach

**After user responds to design decision:**
| Response | Action |
|----------|--------|
| User picks approach | Add implementation task, proceed |
| User says defer | Add `[DEFERRED]` task, move to next |
| User says not needed | Note "Decided: not needed" in plan |

**Never leave "Design decision needed" without prompting user.**

---

## REFERENCE: Banned Phrases (Gate 8)

If you're about to write any of these, use AskUserQuestion instead:

- "scope limitation"
- "mark as skipped"
- "not needed for MVP"
- "requires data we don't have"
- "Let me skip to..."
- "**SKIPPED**"
- "Given the progress and time..."
- "Good enough for now"
- "We can come back to this later"
- "workaround" / "work around"
- "direct DB insert" / "manual fix"
- "I'll just..." (shortcut indicator)
- "skip for now" (use [DEFERRED] with user approval)
- "pre-existing" without adding [PRE-EXISTING] task

---

## REFERENCE: Handover State for /verify

/verify reads Task Context. Ensure it contains:

```markdown
## Current Task Context
**Task**: [task with line number]
**Compacted**: [Yes/No]
**Files Changed**: [list of modified files]
**Docs Read**: [rules + modules read]
**BLOCKING Checks**:
- [ ] [actual items from rule files]
```

**/verify will FAIL if:**
- Files Changed is empty
- BLOCKING Checks is empty or generic
- FIX task exists without FIX.CURL

---

## BASH RULE

No `|`, `&&`, `;`, `\` in commands. One command per Bash call.

---

Executing task...
