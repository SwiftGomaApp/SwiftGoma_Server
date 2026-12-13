## Summary

<!-- What does this PR do, and why? -->

## Type of change

- [ ] Feature
- [ ] Bug fix
- [ ] Refactor (no behaviour change)
- [ ] Chore / config / CI
- [ ] Documentation

## Related

<!-- Issue (Closes #...) and/or spec section from README.md -->

## Changes

-
-

## MVVM checklist

- [ ] Routes (`views/routes`) contain no business logic
- [ ] ViewModels don't use `req` / `res`
- [ ] Models only read and write data
- [ ] Responses are shaped by a presenter

## Security checklist

- [ ] No secrets, keys or `.env` values committed
- [ ] Inputs are validated on the server
- [ ] Amounts and prices are computed on the server, never taken from the client
- [ ] Admin / Support actions write to the audit log (if relevant)
- [ ] Sensitive data (ID documents, selfies, TOTP secrets) stays encrypted and access-restricted (if relevant)

## How to test

1.
2.

## Checklist

- [ ] `npm run dev` starts without errors
- [ ] `/api/health` responds
- [ ] CI is green
- [ ] Target branch is `dev` (only release PRs go to `main`)
- [ ] User-facing messages are in French
