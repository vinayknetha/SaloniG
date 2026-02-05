#!/bin/bash
# Hook: PostToolUse on Skill - creates verify marker when /verify is invoked
# This marker can't be bypassed because only this hook creates it
# Exit 0 always (PostToolUse doesn't block)

INPUT=$(cat)

# Extract skill name
SKILL=$(echo "$INPUT" | jq -r '.tool_input.skill // empty')

# Only track /verify invocations
if [[ "$SKILL" != "verify" ]]; then
  exit 0
fi

# Create verify marker - this proves /verify was actually invoked via Skill tool
VERIFY_MARKER="/Users/kash/Documents/GitHub/rone/.claude/verify-invoked.marker"
echo "$(date): /verify invoked via Skill tool" > "$VERIFY_MARKER"

exit 0
