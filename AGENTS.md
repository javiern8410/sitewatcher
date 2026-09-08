<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Reglas del usuario (obligatorias)

- **Git: pedir autorización siempre.** No ejecutes `git commit`, `git push`, `git tag` ni `git branch -f`/`git reset`/otras operaciones destructivas sin que el usuario las solicite o las apruebe explícitamente por mensaje. Antes de realizar cualquier commit/push, confirma con el usuario.
- Workflow: rama `develop`; commits por feature con mensaje breve descriptivo.
- Verificar siempre `npx tsc --noEmit`, `npm run lint` y `npm run build` antes de ofrecer un commit. El warning preexistente de fuentes en `src/app/layout.tsx` no bloquea.
- Los cambios y decisiones aplicados se registran en `CHANGELOG.md`; los pendientes, en `ROADMAP.md`.
