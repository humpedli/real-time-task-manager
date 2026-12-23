# Local development

Use this setup to edit the code and see changes as you work. Docker runs PostgreSQL. Nx runs Angular and NestJS on your machine.

To run the whole app in Docker instead, follow the [quick start](../README.md#run-the-app).

## First run

Install Node.js 26 with npm and Docker with Compose v2. The project includes Nx. Run all commands from the project root.

1. Run `npm ci` to install the versions in `package-lock.json`.
2. Copy [`.env.example`](../.env.example) to `.env` if you don’t already have one. On macOS or Linux, run `cp -n .env.example .env`.
3. If you have the full Docker app running, stop it with `docker compose down`. This keeps the database volume.
4. Start the database, apply the migrations and start the app.

```sh
npm run db:start
npm run migration:run
npm run dev
```

Open [the app](http://localhost:4200/tasks) or [Swagger UI](http://localhost:3000/api/docs). The [health endpoint](http://localhost:3000/api/health) checks the database connection.

`npm run dev` starts the API and the frontend. Nx also generates the frontend config. The [Angular proxy](../apps/web/proxy.conf.json) forwards `/api` and `/socket.io` to the API.

## Daily use

| I want to…                                   | Command                      |
| -------------------------------------------- | ---------------------------- |
| Start PostgreSQL and wait for it to be ready | `npm run db:start`           |
| Start both apps in watch mode                | `npm run dev`                |
| Start only the API                           | `npm run dev:api`            |
| Stop the dev servers                         | Press Ctrl+C in the terminal |
| Stop PostgreSQL and keep the data            | `npm run db:stop`            |
| List all npm scripts                         | `npm run`                    |

The Docker and local setups share the same database volume by default. To add sample data, run [the seed command](../README.md#seed-data) while the Docker API is running, then switch to local development.

## Generate files

Run `npm run generate:config` if your editor reports a missing `apps/web/src/environment.generated.ts`. Nx reads `PRIMEUI_LICENSE_KEY` from the environment. The key is optional. Git ignores the generated file. Restart the dev server after changing the key.

These examples show what Nx would create. Remove `--dry-run` to write the files. Replace the example names and paths with your own.

### Angular component

```sh
npm run generate:component -- apps/web/src/app/features/tasks/components/task-badge/task-badge --dry-run
```

The last part of the path is the file name. This creates a component, template, SCSS file and test in the `task-badge` folder.

### Angular service

```sh
npm run generate:web-service -- task-history --path=apps/web/src/app/features/tasks/data-access --dry-run
```

### NestJS service

```sh
npm run generate:api-service -- apps/api/src/app/tasks/task-history --dry-run
```

Nx also registers this service in `TasksModule`.

## Database changes

The local setup uses `RUN_MIGRATIONS=false` by default. Run `npm run migration:show` to see which migrations have run. After pulling changes, use `npm run migration:run` to apply any pending migrations.

To change the database schema:

1. Apply pending migrations and edit the TypeORM entity.
2. Generate a migration with a name that describes the change.

   ```sh
   npm run migration:generate -- apps/api/src/database/migrations/AddTaskPriority
   ```

3. Review the SQL in both `up` and `down`. Import the new class in [migrations/index.ts](../apps/api/src/database/migrations/index.ts) and append it to the `migrations` array.
4. Run `npm run migration:run`, then `npm run test:api` and `npm run test:integration`.

`npm run migration:revert` undoes the last migration on the database selected by `.env`. Check the database and the `down` method first. A rollback can delete data.

## Checks

| Command                    | What it runs                                            |
| -------------------------- | ------------------------------------------------------- |
| `npm run lint`             | ESLint across the workspace                             |
| `npm test`                 | Web and API unit tests                                  |
| `npm run test:web`         | Angular tests                                           |
| `npm run test:api`         | NestJS unit tests                                       |
| `npm run build`            | Web and API builds                                      |
| `npm run check`            | Lint, unit tests and builds                             |
| `npm run test:integration` | API tests with a temporary PostgreSQL database          |
| `npm run test:e2e`         | Playwright tests with a separate Docker Compose project |

Start Docker for the last two commands. Before the first browser test, run `npx playwright install chromium firefox webkit`.

To run the two-window tests in Chromium only:

```sh
npm run test:e2e -- --project=chromium tasks.realtime.spec.ts
```

To run the main checks without the Nx cache, use `npm run check -- --skip-nx-cache`. To preview formatting issues in a file, run `npx prettier --check path/to/file.ts`. Use `--write` to format it.

## Ports

- **PostgreSQL** uses port 5432. Change `POSTGRES_PORT` in the root `.env` before starting the database if needed.
- **Angular** uses port 4200. To use another port, run `npm run dev -- --port=4300`. The `WEB_PORT` setting only affects Docker.
- **NestJS** uses port 3000. To change it, set `PORT=3100` in `apps/api/.env` and update both targets in [proxy.conf.json](../apps/web/proxy.conf.json) to `http://localhost:3100`. Keep `PORT` out of the root `.env` because both servers read it.

[Project overview](../README.md) · [Architecture diagrams](architecture.md)
