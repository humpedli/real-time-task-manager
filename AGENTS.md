# Real-Time Task Manager

Run npm and Nx commands from the repository root.

## Angular (`apps/web`)

- Organize code by feature under `src/app/features/<feature>`. Keep HTTP calls in the API service for the feature that owns the endpoint.
- Let the page coordinate actions. Use signal inputs and outputs for child components. When several views share state, provide the store at their common parent.
- Follow the existing `.component.ts` and `.service.ts` naming conventions. Reuse PrimeNG components and theme tokens.

## NestJS and shared contracts (`apps/api`, `libs/contracts`)

- Share request schemas, response types and error shapes through `@task-manager/contracts`. Keep TypeORM entities and UI state local to their applications.
- When changing an endpoint, check its validation, Swagger documentation and frontend callers.
- Put TypeORM migrations in `apps/api/src/database/migrations`. Review the generated SQL before applying it.

## Task-specific behavior

- Keep pending moves separate from saved task data. Clear the pending status when the request ends. Ignore responses older than the stored task version.
- For task updates and deletes, match both ID and version in one database operation. Distinguish missing tasks (404) from version conflicts (409).

## Verification

- Run `npx nx test web` or `npx nx test api` for the affected application.
- For shared contract changes, run `npx nx run-many -t lint test build -p web api`.
- For API or database changes, run `npx nx test-integration api` (requires Docker).
- For browser interactions, run `npx nx e2e web-e2e`.
