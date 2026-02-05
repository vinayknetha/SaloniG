#!/bin/bash
# Hook: On /task skill invoke, clear task tracker for fresh start
# Exit 0 = allow

INPUT=$(cat)

# Debug logging
echo "$(date): validate-task-skill hook called" >> /tmp/claude-hook-debug.log
echo "$INPUT" >> /tmp/claude-hook-debug.log
echo "---" >> /tmp/claude-hook-debug.log

# Check if this is the /task skill
SKILL_NAME=$(echo "$INPUT" | jq -r '.tool_input.skill // empty')

if [ "$SKILL_NAME" != "task" ]; then
  # Not /task skill, allow
  exit 0
fi

# Clear task tracker for fresh start
TRACK_FILE="/Users/kash/Documents/GitHub/rone/.claude/task-tracker.md"
rm -f "$TRACK_FILE"
echo "# Task Tracker - auto-populated by TaskCreate hook" > "$TRACK_FILE"

# Clear verify marker (new task = need fresh verification)
VERIFY_MARKER="/Users/kash/Documents/GitHub/rone/.claude/verify-invoked.marker"
rm -f "$VERIFY_MARKER"

echo "Cleared task tracker and verify marker for new /task run" >&2
exit 0
