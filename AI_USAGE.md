# AI Usage Disclosure

AI assistance was used during development. This project was not written
entirely by hand.

## Tools and assistance

Development used ChatGPT and Codex/Copilot assistance in VS Code (Copilot SDK).
Assistance covered:

- Interpreting the warehouse assessment and planning the backend/UI work.
- Drafting and refining Django models, API views, URL configuration, seed
  command and tests.
- Drafting React/TypeScript pages, authentication and API integration, role
  navigation, styling and Playwright tests.
- Reviewing source against the brief, explaining implementation details, and
  preparing project documentation.
- Debugging issues found during validation.

## Review and verification

AI-generated or AI-edited code was inspected against the existing source and
assessment requirements. The developer ran the verification commands and
reviewed actual results rather than treating generated code or suggested test
outcomes as proof.

Concrete validation included:

- Running Django's test suite, system checks and migration consistency check.
- Running the frontend production build and ESLint.
- Running the Playwright suite in Chromium against the local running API and
  UI with disposable environment-supplied credentials.
- Reviewing the generated Playwright JSON report.
- Fixing a CORS-origin mismatch discovered by the browser tests, then rerunning
  the suite successfully.
- Adding a transaction rollback test for a simulated occupancy snapshot
  failure.
- Inspecting endpoint implementations and database constraints while writing
  the design documentation.

The most recent recorded local verification was 78 passing Django tests, 12
passing Chromium Playwright tests, a passing Django system check, no missing
migrations, and passing frontend build and lint commands. These results are
specific to the local environment and should be reproduced before submission.

## Developer responsibility

The developer remains responsible for all code and submission decisions,
including AI-assisted code. AI output was used as a draft and implementation
aid; it was not accepted as authoritative without inspection and execution.
The developer supplied requirements, selected the intended behavior, resolved
issues revealed by tests and is responsible for being able to explain and
maintain the system.

## Limitations and uncertainty

- PostgreSQL and hosted deployment have not been verified.
- No hosted URLs, provider behavior or 14-day availability claim is included.
- The current JWT refresh endpoint returns the same refresh token rather than
  implementing rotation; this is documented as a limitation.
- Historical occupancy samples are synthetic and are not reconstructed from
  historical operations.
- AI-assisted review is not a substitute for independent security or
  production-readiness review.
