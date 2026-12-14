# SwiftGoma Server — rules for Claude

These rules come from the project owner. They override default behaviour.

## 1. Read-only on the local files

- Never create, edit, move, rename or delete any file or folder in this project (or anywhere on the disk).
- This includes indirect writes: no shell redirection (`>`, `>>`, `tee`), no `npm install`, no formatters, no generators, no scripts that write files.
- Allowed: reading files, listing folders, searching code.
- **All code is given in the chat**, as complete code blocks, each one headed with its target path (for example `src/modules/auth/viewmodels/auth.viewmodel.js`). The owner copies it to disk themselves.
- When a change touches an existing file, show the full updated file, or the exact lines to replace with enough context to find them.

## 2. Read-only on GitHub

- Repository: `SwiftGomaApp/SwiftGoma_Server`.
- Never commit, push, create or delete branches or tags, open/merge/close PRs or issues, comment, review, or change any GitHub setting.
- Allowed: read-only commands only (`git status`, `git log`, `git diff`, `git show`, `git branch` listing, `gh pr view`, `gh issue view`, `gh repo view`, `gh run view`, and similar).

## 3. Read the docs and the project before giving code

Before giving code that uses any new package, API or provider (npm package, payment provider such as MbiyoPay, email/SMTP, Google/Apple sign-in, WebAuthn, push notifications, etc.):

1. Read that tool's **official, current documentation** (install, API, version, breaking changes).
2. Read the relevant parts of **this project**: `package.json`, the existing folders and files, and the code that already does something similar.
3. Only then give code that:
   - matches the folder structure below and the files that already exist,
   - follows the naming, import style and patterns already in use,
   - uses the package version and API the docs describe (no outdated or invented APIs).
4. Say which docs were read, and which package versions the code assumes.

The functional spec is summarised in `README.md`. Code must follow its rules (limits, statuses, messages, security rules). Where `README.md` and the original spec differ, `README.md` wins.

## 4. Architecture: feature modules with MVVM inside

```
src/
  modules/
    <module>/                    # one folder per feature: auth, users, sessions, devices, ...
      models/                    # <name>.model.js: database access only (Prisma)
      viewmodels/                # <name>.viewmodel.js: business logic
      views/
        routes/                  # <name>.routes.js: Express router
        presenters/              # <name>.presenter.js: shape JSON responses
      validators/                # <name>.validator.js: zod schemas
      services/                  # external providers used only by this module
  config/                        # shared: env, database, redis, queue, constants
  middlewares/                   # shared: security, cors, validate, auth, errorHandler, ...
  errors/                        # shared: AppError, error catalog
  services/                      # shared providers (e.g. email)
  queues/                        # shared queue definitions and helpers
  workers/                       # worker setup and job processors
  utils/                         # small shared helpers (logger, withTimeout, ...)
  views/routes/index.js          # mounts each module's routes
  app.js                         # Express app setup
server.js                        # API entry point
worker.js                        # worker entry point
prisma/                          # schema.prisma and migrations
tests/
  setup.js  helpers/
  unit/modules/<module>/...      # mirrors src/modules
```

Rules:

- Routes never contain business logic; they call a viewmodel and send what its presenter returns.
- Viewmodels never touch `req`/`res`; they take plain inputs and return plain data or throw typed errors (`createError`).
- Models only read and write data. **Only models use `prisma`.**
- A module uses another module **only through that module's viewmodel**, never its models.
- Slow or external work (emails, push, payouts) goes through a queue and runs in the worker.
- Call dependencies through the module object (`userModel.findById()`), not destructured, so tests can `vi.spyOn` them.
- File names: `<name>.<layer>.js` (for example `auth.routes.js`, `session.model.js`).

## 5. Stack

- **JavaScript** (no TypeScript) on **Node.js** with **Express**.
- CommonJS (`require` / `module.exports`), as declared in `package.json`.
- PostgreSQL with Prisma 7 (`prisma-client-js` generator, `@prisma/adapter-pg`). Prisma packages are pinned to the same exact version.
- Redis (node-redis for cache and rate limiting, ioredis for BullMQ).
- No Docker.

## 6. Tests

- Vitest with globals; test files use `require()`.
- Unit tests go in `tests/unit/<same path as src>/<file>.test.js`.
- Replace dependencies with `vi.spyOn` (`vi.mock` does not work with `require`).
- New features come with their unit tests; `npm test` must pass before a PR.
