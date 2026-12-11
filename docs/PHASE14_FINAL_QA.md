# Phase 14 — Final QA, Security, Performance & Launch

## Implemented
- Chromium end-to-end smoke coverage for the home page, tool directory, PDF Merger, and Document Studio direct routes.
- Automated axe-core WCAG 2.1 A/AA scan of the homepage; critical violations fail the browser QA job.
- Production output budget: total `dist` capped at 60 MiB and individual JavaScript files capped at 8 MiB. JavaScript files above 1 MiB are reported for review.
- Cloudflare Pages security headers and long-lived immutable caching for Vite assets.
- GitHub Actions workflow builds the production site, enforces budgets, runs Chromium tests, and deploys on pushes to `main` only when Cloudflare credentials are configured.

## Required GitHub configuration for deployment
In repository Settings → Secrets and variables → Actions, add:
- Secret `CLOUDFLARE_API_TOKEN`: a Cloudflare API token permitted to deploy to Pages.
- Secret `CLOUDFLARE_ACCOUNT_ID`: the Cloudflare account ID.
- Optional variable `CLOUDFLARE_PAGES_PROJECT`: Pages project name. Defaults to `toolora-online-tools`.

Without these values, CI still runs all browser QA but explicitly skips deployment. A successful build is not evidence of a live deployment.

## Scope and known limitations
- Automated browser coverage currently targets Chromium. Firefox, WebKit/Safari, mobile device coverage, and real-user Core Web Vitals monitoring remain future validation.
- Accessibility automation currently blocks critical homepage violations; a full manual keyboard/screen-reader audit and comprehensive per-tool accessibility review are still required.
- The 60 MiB output cap is a guardrail, not a guarantee of fast downloads on every connection. Large WebAssembly/model assets remain documented performance risks.
- Dependency audit exceptions for IMG.LY/Zod remain tracked in the existing Phase 10 policy; this phase does not claim a clean dependency audit.
- No Cloudflare deployment is claimed until the deployment step reports success with valid credentials.
