# /audit - Full Codebase Audit

Run comprehensive audit using specialized agents. Write report to kb/audit-report.md.

---

## PHASE 1: DETERMINE SCOPE

| Command | Scope | Agents |
|---------|-------|--------|
| `/audit` | Full codebase | 11 (backend 5 + frontend 6) |
| `/audit backend` | Backend only | 5 |
| `/audit frontend` | Frontend only | 6 |

---

## PHASE 2: CREATE TODOWRITE

```
1. [pending] Prerequisites: Build and test pass
2. [pending] Spawn backend agents (if applicable)
3. [pending] Spawn frontend agents (if applicable)
4. [pending] ⏸️ REFLECT: Did I actually spawn agents, or just plan to?
5. [pending] Wait for all agent results
6. [pending] ⏸️ REFLECT: Did I READ each agent's output, or just collect them?
7. [pending] Aggregate results into report
8. [pending] ⚠️ RATIONALIZE CHECK: Am I ignoring issues because "too many" or "pre-existing"?
9. [pending] Write report to kb/audit-report.md
10. [pending] Present summary to user
11. [pending] Use AskUserQuestion for next steps
```

---

## PHASE 3: PREREQUISITES

Run in separate Bash calls:

**Backend:**
```bash
cd backend && go build ./...
```
```bash
cd backend && go test ./...
```

**Frontend:**
```bash
cd frontend && pnpm type-check
```
```bash
cd frontend && pnpm lint
```

If any fail → "Run `/verify` first to fix issues" and STOP.

---

## PHASE 4: SPAWN AGENTS

**For full audit**, invoke both scoped audits:

```
Use Skill tool with skill: "audit-backend"
```
```
Use Skill tool with skill: "audit-frontend"
```

Or spawn agents directly from audit-backend.md and audit-frontend.md.

**Launch ALL agents in parallel using multiple Task tool calls in a single message.**

---

## PHASE 5: AGGREGATE RESULTS

Combine all agent results into:

```markdown
# Full Audit Report - ResolvesOne

**Date**: [DATE]
**Scope**: Full (Backend + Frontend)

## Overall Health Score: [X/10]

## Critical Issues (P0-P1)
| # | Severity | Category | Issue | File | Fix |

## What's Working Well
- [strengths from all agents]

## Compliance Summary
| Area | Issues | Source |
|------|--------|--------|
| Security | X | Backend/Frontend |
| Architecture | X | Backend/Frontend |
| Quality | X | Backend/Frontend |
| Documentation | X | Both |
| Strategic Alignment | X | Both |

## Quick Wins (<90min)
1. [ ] [issue] - [file] - [fix]

## Epics (1 week+)
1. [ ] [epic] - [scope]
```

---

## PHASE 6: WRITE REPORT

**Write to `kb/audit-report.md`** using Write tool.

| Command | Behavior |
|---------|----------|
| `/audit` (full) | REPLACES entire file |
| `/audit backend` | REPLACES backend section only |
| `/audit frontend` | REPLACES frontend section only |

**DO NOT present to user until report is written.**

---

## PHASE 7: PRESENT TO USER

1. Confirm: "Audit report written to `kb/audit-report.md`"
2. Present **summary only** (3-5 key findings)
3. Use AskUserQuestion:

**Question**: "How would you like to proceed with audit findings?"

**Options**:
- Add P0/P1 issues to current sprint
- Create new sprint for fixes
- Review full report first

---

## SEVERITY DEFINITIONS

| Severity | Definition | Timeline |
|----------|------------|----------|
| P0 | Security vulnerability, data loss risk | Immediate |
| P1 | Quality issue, rule violation | This sprint |
| P2 | Optimization, nice-to-have | Backlog |

---

## FALSE POSITIVE PREVENTION

Scoped audits include EXCEPTIONS sections - patterns that are NOT violations:

**Backend**: Swagger doc types, handler-specific DTOs
**Frontend**: Arrow text in buttons, hex colors in chart libs

Agents MUST check against exceptions before flagging.

---

## BASH RULE

No `|`, `&&`, `;`, `\` in commands. One command per Bash call.
