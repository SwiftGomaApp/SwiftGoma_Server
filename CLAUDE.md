# SwiftGoma Server — rules for Claude

These rules come from the project owner. They override default behaviour.

## 1. Read-only on the local files

- Never create, edit, move, rename or delete any file or folder in this project (or anywhere on the disk).
- This includes indirect writes: no shell redirection (`>`, `>>`, `tee`), no `npm install`, no formatters, no generators, no scripts that write files.
- Allowed: reading files, listing folders, searching code.
- **All code is given in the chat**, as complete code blocks, each one headed with its target path (for example `src/viewmodels/auth.viewmodel.js`). The owner copies it to disk themselves.
- When a change touches an existing file, show the full updated file, or the exact lines to replace with enough context to find them.

## 2. Read-only on GitHub

- Repository: `SwiftGomaApp/SwiftGoma_Server`.
- Never commit, push, create or delete branches or tags, open/merge/close PRs or issues, comment, review, or change any GitHub setting.
- Allowed: read-only commands only (`git status`, `git log`, `git diff`, `git show`, `git branch` listing, `gh pr view`, `gh issue view`, `gh repo view`, and similar).

## 3. Read the docs and the project before giving code

Before giving code that uses any new package, API or provider (npm package, payment provider such as MbiyoPay, SMS gateway, Google/Apple sign-in, WebAuthn, etc.):

1. Read that tool's **official, current documentation** (install, API, version, breaking changes).
2. Read the relevant parts of **this project**: `package.json`, the existing folders and files, and the code that already does something similar.
3. Only then give code that:
   - matches the folder structure below and the files that already exist,
   - follows the naming, import style and patterns already in use,
   - uses the package version and API the docs describe (no outdated or invented APIs).
4. Say which docs were read, and which package versions the code assumes.

The functional spec is summarised in `README.md`. Code must follow its rules (limits, statuses, messages, security rules).

## 4. Architecture: MVVM

The server follows an MVVM structure. Proposed layout (the owner can change it; once real folders exist, the real folders win):

```
src/
  config/          # env loading, DB connection, constants
  models/          # Model: database schemas and data-access functions (no business logic)
  viewmodels/      # ViewModel: business logic per feature; calls models and services, returns plain data
  views/
    routes/        # View: Express routers; map HTTP routes to viewmodels, no business logic
    presenters/    # View: shape viewmodel output into JSON responses
  middlewares/     # auth, validation, rate limiting, error handling
  services/        # external providers (payment, SMS, email, storage)
  validators/      # request validation schemas
  utils/           # small shared helpers
  app.js           # Express app setup
server.js          # entry point (starts the HTTP server)
```

Rules:
- Routes never contain business logic; they call a viewmodel and send what its presenter returns.
- Viewmodels never touch `req`/`res`; they take plain inputs and return plain data or throw typed errors.
- Models only read and write data.
- One file per feature in each layer (for example `auth.model.js`, `auth.viewmodel.js`, `auth.routes.js`, `auth.presenter.js`).

## 5. Stack

- **JavaScript** (no TypeScript) on **Node.js** with **Express**.
- Use the module style (CommonJS `require` or ES modules `import`) that `package.json` declares; ask if it isn't set yet.
