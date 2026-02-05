#!/bin/bash
# Hook: PostToolUse on TaskCreate - track created tasks
# Appends task subject to tracking file so other hooks can verify markers exist
# Exit 0 = allow (PostToolUse doesn't block)

INPUT=$(cat)

# Debug logging
echo "$(date): track-task-create hook called" >> /tmp/claude-hook-debug.log
echo "$INPUT" >> /tmp/claude-hook-debug.log
echo "---" >> /tmp/claude-hook-debug.log

# Extract task subject from tool_input
SUBJECT=$(echo "$INPUT" | jq -r '.tool_input.subject // empty')

if [ -z "$SUBJECT" ]; then
  exit 0
fi

# Append to tracking file
TRACK_FILE="/Users/kash/Documents/GitHub/rone/.claude/task-tracker.md"
echo "- $SUBJECT" >> "$TRACK_FILE"

exit 0
