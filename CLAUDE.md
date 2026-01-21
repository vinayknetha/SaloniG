# Project Rules for Claude

## Git Workflow
- **Always pull before commit/push**: When committing and pushing to GitHub, ALWAYS run `git pull origin main` first before performing any git add, commit, or push operations. This prevents rejected push errors due to remote changes.

## Database
- Production database: Neon PostgreSQL (connection string in .env)
- Run migrations with: `npm run db:migrate`

## Tech Stack
- Frontend: React + TypeScript + Vite
- Backend: Express.js (server/index.ts)
- Database: PostgreSQL (Neon)
- Styling: Tailwind CSS
