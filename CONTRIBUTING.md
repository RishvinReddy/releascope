# Contributing to Releascope

Thank you for contributing to Releascope!

## Development Workflow

1. Fork or branch from `main`.
2. Install dependencies: `npm install`
3. Copy environment template: `cp .env.example .env` (never commit `.env` or real tokens).
4. Build shared contracts before running typechecks if you modify `packages/shared`:
   ```bash
   npm run typecheck
   npm run build
   npm test
   git diff --check
   ```

## Documentation Maintenance Checklist

Every substantial feature or API change should update:
- [ ] User & Developer Docs in `packages/frontend/src/data/documentation/` (`/guide`)
- [ ] Submission / architecture docs in `docs/submission/` or `docs/diagrams/` if affected
- [ ] Security boundaries in `SECURITY.md` and `docs/submission/SECURITY_AND_PRIVACY.md`
- [ ] `CHANGELOG.md`
