---
name: handoff
description: Compress current session into a short handoff note so work continues in a fresh, cheap session. Use when user says /handoff, "new session", "context getting long", or before /clear.
---

# Handoff

Long sessions re-send whole history every turn. Fresh session + short note = far fewer tokens.

## Steps
1. Write `.claude/handoff.md` (overwrite). Max ~40 lines. Caveman style.
2. Sections:
   - **Goal** — one line.
   - **Done** — bullets, with file paths touched.
   - **State** — what works, what broken, exact error text if any.
   - **Next** — ordered bullets, first one concrete.
   - **Gotchas** — decisions made, things tried that failed, constraints.
3. No code dumps. Reference `path:line` instead.
4. Tell user: run `/clear`, then say "read .claude/handoff.md and continue".

`.claude/handoff.md` is gitignored — scratch only.
