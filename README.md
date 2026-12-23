# Real-Time Task Manager

## Run locally with Docker Compose

With Docker and Compose v2 running, start the full application from the repository root.

```sh
docker compose up --build
```

Open [Task Manager](http://localhost:8080/tasks) in two browser windows. Create or edit a task in one window and watch the other update. The [Swagger UI](http://localhost:8080/api/docs) is available on the same origin.

- No local Node.js installation or `.env` file is required. Compose builds the Angular and NestJS apps, starts PostgreSQL and runs pending migrations before the API accepts requests.
- The web port (8080) and PostgreSQL port (5432) bind to loopback. Set `WEB_PORT` or `POSTGRES_PORT` in a local `.env` if either is busy. The API is accessible through Nginx only.
- The default credentials are for local development. For an existing volume, keep the database credentials used when it was initialized. The app has no authentication.
- Stop the stack with `docker compose down`. The named volume preserves tasks across restarts. To run just the database for local development, use `docker compose up -d postgres`.

## PrimeNG license

The public repository does not include a PrimeUI key. Without a key, PrimeNG may display a license notice. See the [PrimeUI license terms](https://primeui.dev/licenses).

Set the following variable in the repository root `.env` file to configure your key.

```dotenv
PRIMEUI_LICENSE_KEY=YOUR_KEY
```

Nx generates `apps/web/src/environment.generated.ts` before serving, building or testing the web app. Run `npx nx run web:generate-config` to generate it separately for your editor. Restart the dev server after changing the key. Git ignores both files.

Docker Compose passes the key as a build argument to the web stage. The key is visible in the compiled browser app and may appear in build metadata. After adding, changing or removing the key, rebuild with `docker compose up --build`.

## Tests

With Node.js installed, run `npm ci` once from the repository root. Run the following commands from the same directory.

### Unit tests

```sh
npx nx test api
npx nx test web
```

### API integration tests

These tests require Docker. The application stack can stay stopped.

```sh
npx nx test-integration api
```

Testcontainers starts a temporary PostgreSQL instance and the API runs migrations against it. The tests cover task creation, updates, deletion, version conflicts, the health endpoint and Socket.IO broadcasts. The suite removes the container when it finishes.

### Browser tests

With Docker running, install the Playwright browsers and run the suite.

```sh
npx playwright install chromium firefox webkit
npm run test:e2e
```

Playwright builds and starts the same Compose services in a separate project with dynamic ports and a fresh PostgreSQL volume. The tests use the real API and Socket.IO connection through Nginx. One worker runs the tests sequentially because all clients share a single board. Playwright clears the test board before each test and removes the test project and its volume on teardown.

For a focused run, use `npm run test:e2e -- --project=chromium tasks.realtime.spec.ts`.
