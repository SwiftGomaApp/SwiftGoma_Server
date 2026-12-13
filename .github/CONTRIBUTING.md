# Contributing to SwiftGoma Server

## Branches

- `main`: production. Every push deploys to the VPS.
- `dev`: integration branch. All feature work merges here first.
- Work branches come from `dev`: `feat/<name>`, `fix/<name>`, `chore/<name>`.

Flow: `feat/x` → PR to `dev` → CI green + review → merge → release PR `dev` → `main` → automatic deploy.

## Commits

Use Conventional Commits:

- `feat: add seller KYC submission`
- `fix: reject stock below zero`
- `chore: update dependencies`
- `docs: update README`
- `refactor: move pricing to viewmodel`

## Code

- JavaScript (CommonJS) on Node.js 24 + Express 5.
- MVVM layout, see `CLAUDE.md`: routes → viewmodels → models; presenters shape responses.
- User-facing messages in French.
- Never commit `.env` or secrets.

## Local setup

    npm install
    cp .env.example .env
    npm run dev

Check `http://localhost:3000/api/health`.
