# CHANGELOG

## [1.0.1] - 2026-11-30

### Added

- Unified sync, match, and report pipeline in `src/pipeline.ts` and `src/run-pipeline.ts`.
- HMAC-SHA256 webhook signature verification server in `src/webhook.ts` and `src/run-webhook.ts`.
- Webhook security tests in `tests/webhook.test.ts` verifying `202` on valid signatures and `401` on invalid or missing signatures.
- Weekly scheduled GitHub Actions workflow in `.github/workflows/forkpatch.yml`.

### Changed

- Updated `.env.example` with webhook secret and target repository variables.
