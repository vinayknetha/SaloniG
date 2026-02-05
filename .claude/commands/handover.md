# Create Session Handover

## FIRST: Create TodoWrite

```
TodoWrite([
  {content: "Check current state (git status, tests)", status: "pending"},
  {content: "Review progress (completed, in-progress, blockers)", status: "pending"},
  {content: "Update kb/handover.md", status: "pending"},
  {content: "Optional: commit WIP", status: "pending"}
])
```

---

Manually save session state. Usually auto-saved by `/task`.

**Use when:** Stopping mid-task, context getting long, need checkpoint.

---

## STEP 1: GATHER INFO

### Check Current State
```bash
git status --short
```

```bash
cd backend && go test ./...
```

```bash
cd frontend && pnpm run type-check
```

### Review Progress
- What tasks were completed?
- What's partially done?
- Any blockers or notes?

---

## STEP 2: UPDATE kb/handover.md

```markdown
# Session Handover
Last Updated: [DATE]

## Sprint Progress
**Current Sprint**: [Name]
**Status**: [% complete]

### Completed
- [x] Task 1
- [x] Task 2

### In Progress
- [ ] Task 3 (60% done - [details])

## Last Session
**Date**: [today]
**Completed**: [what was done]
**Files Changed**:
- file1.go
- file2.tsx

## Next Tasks
1. [Priority task]
2. [Next task]

## Current State
- Tests: [Passing/Failing]
- TypeScript: [0 errors / N errors]
- Docker: [Running/Stopped]

## Key Context
[Any important notes for next session]

## Blockers
[None / List blockers]
```

---

## STEP 3: OPTIONAL - COMMIT

If at a good stopping point:
```bash
git add -A
git commit -m "wip: [progress description]"
```

---

## HANDOVER CHECKLIST

- [ ] `kb/handover.md` updated
- [ ] `kb/plan` has current task status
- [ ] Tests passing (or failures documented)
- [ ] Next priority task is clear

---

Creating handover...
