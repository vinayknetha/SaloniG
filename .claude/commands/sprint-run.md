# Sprint Run: Execute All Tasks Until Complete

Execute all remaining tasks from kb/plan sequentially until the sprint is complete.

---

## PHASE 1: ACTIVATE

### Create TodoWrite:
```
1. [in_progress] Activate: Read plan and handover
2. [pending] Activate: Add sprint-run marker to handover
3. [pending] Execute: Start task loop
4. [pending] ⏸️ REFLECT (periodic): Are tasks being done thoroughly, or just completed?
5. [pending] ⚠️ RATIONALIZE CHECK: Am I marking sprint complete when tasks are actually skipped/failed?
6. [pending] Complete: Clear marker, announce done
```

**⏸️ REFLECT should trigger every 3-4 tasks during the loop.** Review quality, not just completion.

### Read state using Read tool:
1. `kb/plan` - Count total/remaining tasks
2. `kb/handover.md` - Check current state

### Add sprint-run marker using Edit tool:

Add to handover:
```markdown
## Sprint-Run Mode
**Active**: Yes
**Started**: [timestamp]
**Progress**: 0/[total] tasks
```

→ Mark "Activate: Add sprint-run marker" complete.

---

## PHASE 2: EXECUTE

### Task Loop

```
1. Show: "━━━ [X/Y] Starting next task... ━━━"
2. Use Skill tool with skill: "task"
3. /task executes full workflow
4. /verify runs and checks sprint-run mode
5. On PASS: /verify invokes next /task automatically
6. Update progress in handover after each task
7. Show: "✅ [X/Y] Completed: [task name]"
```

**How FIX tasks work:**
- FIX task added INLINE in kb/plan (after discovering task)
- Sequential scan finds it as first unchecked `- [ ]`
- No separate logic needed

**Example:**
```
- [x] T1.1: Run curl tests
- [ ] FIX-T1.1: Bug found  ← /task finds this next
- [ ] T1.2: More tests
```

→ Mark "Execute: Start task loop" in_progress (stays here until done).

---

## PHASE 3: STOP CONDITIONS

Use AskUserQuestion if:
- /task reports failure or blocker
- User interrupts (Ctrl+C or message)
- All tasks complete

**On blocker**: Wait for user decision before continuing.

---

## PHASE 4: COMPLETE

When ALL tasks done:

1. Edit handover: Set `**Active**: No`
2. Show: "Sprint complete! [N] tasks finished."
3. Announce: "Run `/sprint <next-module>` for next sprint."

→ Mark "Complete: Clear marker, announce done" complete.

---

## CRITICAL: /verify Auto-Continuation

/verify checks for sprint-run mode in handover:
- If `Active: Yes` AND verification PASS
- /verify automatically invokes next /task
- This is how the loop continues

**The marker MUST be set** before starting, otherwise /verify won't continue.

---

## RULES

| Rule | Why |
|------|-----|
| Set marker BEFORE starting | /verify checks it for continuation |
| ALWAYS use Skill tool for /task | Ensures full workflow |
| Each /task handles one task | Clean isolation |
| Progress saved after each task | Survives compaction |
| /task owns task-finding logic | Don't duplicate - just invoke |

---

## BASH RULE

No `|`, `&&`, `;`, `\` in commands. One command per Bash call.

---

Now begin: Read kb/plan, read kb/handover.md, set sprint-run mode, invoke /task...
