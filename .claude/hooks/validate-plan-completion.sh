#!/bin/bash
# Hook: Validate task completion in kb/plan requires /verify first AND markers exist
# Exit 0 = allow, Exit 2 = block with message

INPUT=$(cat)

# Debug logging
echo "$(date): validate-plan-completion hook called" >> /tmp/claude-hook-debug.log
echo "$INPUT" >> /tmp/claude-hook-debug.log
echo "---" >> /tmp/claude-hook-debug.log

# Extract edit details from tool_input
FILE_PATH=$(echo "$INPUT" | jq -r '.tool_input.file_path // empty')
OLD_STRING=$(echo "$INPUT" | jq -r '.tool_input.old_string // empty')
NEW_STRING=$(echo "$INPUT" | jq -r '.tool_input.new_string // empty')

# Only check edits to kb/plan
if [[ "$FILE_PATH" != *"kb/plan"* ]]; then
  exit 0
fi

# Only check if marking task complete ([ ] → [x])
if [[ "$OLD_STRING" != *"- [ ]"* ]] || [[ "$NEW_STRING" != *"- [x]"* ]]; then
  exit 0
fi

# Check if handover exists
HANDOVER="/Users/kash/Documents/GitHub/rone/kb/handover.md"
if [ ! -f "$HANDOVER" ]; then
  echo "BLOCKED: Cannot find kb/handover.md to verify task completion." >&2
  exit 2
fi

# CHECK 1: Task Invoked marker (proves /task was used)
if ! grep -q '\*\*Task Invoked\*\*: Yes' "$HANDOVER"; then
  echo "BLOCKED: Cannot mark task complete without /task workflow.

You're trying to mark a task [x] complete in kb/plan, but:
- kb/handover.md does not have '**Task Invoked**: Yes'

Run /task first to properly initialize the workflow." >&2
  exit 2
fi

# CHECK 2: Rationalization markers exist in actual todo list (prevent rushing)
# This file is written by PostToolUse hook on TaskCreate - can't be bypassed
TRACK_FILE="/Users/kash/Documents/GitHub/rone/.claude/task-tracker.md"

if [ ! -f "$TRACK_FILE" ]; then
  echo "BLOCKED: Cannot mark task complete - no tasks created.

You need to create tasks with markers using TaskCreate:
  - ⏸️ REFLECT: Am I rushing?
  - ⚠️ RATIONALIZE CHECK: Would user approve?
  - 🦥 LAZY CHECK: Any stubs/workarounds?

Run /task to set up proper todo list." >&2
  exit 2
fi

# Check for markers in the tracker file (populated by TaskCreate hook)
HAS_REFLECT=$(grep -i "reflect\|⏸️" "$TRACK_FILE" | head -1)
HAS_RATIONALIZE=$(grep -i "rationalize\|⚠️" "$TRACK_FILE" | head -1)
HAS_LAZY=$(grep -i "lazy\|🦥" "$TRACK_FILE" | head -1)

if [ -z "$HAS_REFLECT" ] || [ -z "$HAS_RATIONALIZE" ] || [ -z "$HAS_LAZY" ]; then
  echo "BLOCKED: Cannot mark task complete - todo list missing marker tasks.

Your todo list is missing:
$([ -z "$HAS_REFLECT" ] && echo "  - ⏸️ REFLECT task (create with TaskCreate)")
$([ -z "$HAS_RATIONALIZE" ] && echo "  - ⚠️ RATIONALIZE task (create with TaskCreate)")
$([ -z "$HAS_LAZY" ] && echo "  - 🦥 LAZY task (create with TaskCreate)")

Create these marker tasks first, then retry." >&2
  exit 2
fi

# CHECK 3: Verify marker file (proves /verify was actually invoked via Skill tool)
# This can't be bypassed by editing handover - only the PostToolUse hook creates this file
VERIFY_MARKER="/Users/kash/Documents/GitHub/rone/.claude/verify-invoked.marker"

if [ ! -f "$VERIFY_MARKER" ]; then
  echo "BLOCKED: Cannot mark task complete without running /verify.

You're trying to mark a task [x] complete in kb/plan, but:
- /verify was not invoked via Skill tool this session

Use 'Skill tool with skill: verify' to run verification.
Do NOT manually edit handover to set Verified: Yes." >&2
  exit 2
fi

# CHECK 4: NOT EXIST gate - if marking something with "NOT EXIST", FIX tasks must exist
PLAN_FILE="/Users/kash/Documents/GitHub/rone/kb/plan"

if echo "$NEW_STRING" | grep -qi "NOT EXIST"; then
  HAS_FIX_TASKS=$(grep -c '^\- \[ \] \*\*FIX' "$PLAN_FILE" 2>/dev/null)
  if [ "$HAS_FIX_TASKS" -eq 0 ] 2>/dev/null; then
    echo "BLOCKED: Cannot mark 'NOT EXIST' item complete without FIX tasks.

You're acknowledging something doesn't exist, but no FIX tasks were added to kb/plan.

Add FIX tasks to kb/plan for each missing item, then retry." >&2
    exit 2
  fi
fi

# CHECK 5: PRE-EXISTING gate - must have [PRE-EXISTING] task in plan
if echo "$NEW_STRING" | grep -qi "PRE-EXISTING\|pre.existing"; then
  HAS_PE_TASKS=$(grep -c '\[PRE-EXISTING\]' "$PLAN_FILE" 2>/dev/null)
  if [ "$HAS_PE_TASKS" -eq 0 ] 2>/dev/null; then
    echo "BLOCKED: Cannot mark 'PRE-EXISTING' item complete without tracking task.

You found a pre-existing issue but no [PRE-EXISTING] task was added to kb/plan.

Add a tracking task: - [ ] [PRE-EXISTING] {description} | Found in: {file}" >&2
    exit 2
  fi
fi

exit 0
