# /commit - Quality-Gated Commit

## Purpose
Runs all quality checks before committing. Only commits if ALL checks pass.

---

## STEP 1: RUN QUALITY CHECKS (ALL MUST PASS)

**Run all checks in parallel where possible:**

```bash
# Backend checks (run in parallel)
cd backend && go build ./... 2>&1
cd backend && go vet ./... 2>&1
TEST_DB_PORT=5435 go test -tags="unit integration" ./... 2>&1
cd backend && go run honnef.co/go/tools/cmd/staticcheck@latest ./... 2>&1

# Frontend checks (run in parallel)
cd frontend && pnpm run type-check 2>&1
cd frontend && pnpm run lint 2>&1
```

**Check results:**
- If ANY check fails → STOP, show errors, do NOT commit
- If ALL pass → Continue to Step 2

---

## STEP 2: SHOW CHANGES AND CONFIRM

```bash
git status
git diff --stat
```

Show user summary:
```
## Quality Checks: ALL PASSED ✓
- go build: ✓
- go vet: ✓
- go test: ✓ (X tests)
- staticcheck: ✓
- type-check: ✓
- lint: ✓

## Changes to commit:
[git diff --stat output]
```

---

## STEP 3: COMMIT (Follow CLAUDE.md rules)

**If user provided a message**: Use `/commit <message>`
**If no message**: Draft one based on changes

**Commit format (from CLAUDE.md):**
```bash
git add -A

git commit -m "$(cat <<'EOF'
<type>: <description>

<optional body>

🤖 Generated with [Claude Code](https://claude.com/claude-code)

Co-Authored-By: Claude <noreply@anthropic.com>
EOF
)"
```

**Types:**
- `feat:` - New feature
- `fix:` - Bug fix
- `refactor:` - Code refactoring
- `chore:` - Maintenance (deps, config)
- `docs:` - Documentation only
- `test:` - Adding/fixing tests

---

## STEP 4: POST-COMMIT VERIFICATION

```bash
git status  # Verify commit succeeded
git log -1 --oneline  # Show commit hash
```

Report: "Committed: `<hash>` - `<message>`"

---

## FAILURE HANDLING

If any check fails, show:
```
## Quality Checks: FAILED ✗

❌ [check name]: FAILED
   [error output]

✓ [other checks that passed]

## NOT COMMITTED - Fix errors first
```

**Do NOT commit if any check fails. This is BLOCKING.**

---

## QUICK REFERENCE

```
/commit                    # Run checks, draft message, commit
/commit fix typo in auth   # Run checks, use provided message
```

**Checks run:**
1. `go build ./...` - Compilation
2. `go vet ./...` - Go analyzer
3. `go test -tags="unit integration" ./...` - All tests (unit + integration + untagged)
4. `staticcheck ./...` - Lint warnings
5. `pnpm type-check` - TypeScript
6. `pnpm lint` - ESLint

**All must pass before commit.**

**Note:** Integration tests require test database on port 5435 (docker-compose up).
