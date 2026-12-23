# Real-Time Task Manager

Create, edit and move tasks on a board or in a list. Everyone sees changes without refreshing the page.

## Run the app

Start Docker with Compose v2. From the project root, run:

```sh
docker compose up -d --build --wait
```

Docker builds the app, starts PostgreSQL and runs the database migrations. You don’t need to install Node.js or create an `.env` file.

- [Open Task Manager](http://localhost:8080/tasks)
- [View the API docs](http://localhost:8080/api/docs)
- [Check the database connection](http://localhost:8080/api/health)

Run `docker compose down` to stop the app. Docker keeps your tasks in a volume so they’re still there the next time you start the app.

## Seed data

The board starts empty. To add sample tasks, run this while the app is running:

```sh
npm run seed
```

You can skip `npm ci` for this step. If you don’t have npm, use Bash or Zsh:

```sh
docker compose exec -T api node --input-type=module < tools/seed-demo.mjs
```

Both commands leave the board unchanged if it already has tasks.

## Try it in two windows

1. Open the board in one window and the list in another.
2. Move a card to **Done**. Its status changes in the list too.
3. Edit the same task in both windows. Give it a different title in each window, then save both edits. The first edit is saved. The second window shows a warning and keeps your draft open. Copy any text you want to keep before you close it.

## How it works

- **Frontend** (`apps/web`) uses Angular and PrimeNG. The board and list share one store. When you move a card, the store shows the new status right away and keeps the last saved status until the API responds.
- **API** (`apps/api`) uses NestJS and TypeORM to store tasks in PostgreSQL. To update or delete a task, the ID and version must both match. The API returns `404` if the task is missing or `409` with the latest task if the version has changed.
- **Live updates** use Socket.IO. The API sends a message when someone creates, edits or deletes a task. After a reconnect, the app loads the full list and keeps any newer changes that arrived while it was loading.
- **Shared schemas** (`libs/contracts`) let the frontend and API check task data with the same Zod rules. The frontend also checks API responses and Socket.IO messages.

## Design decisions and trade-offs

- **Task versions** let two people edit the same task without locking it. The first save wins, even if each person changed a different field.
- **Edit conflicts** appear when you save. Live updates leave your draft alone so you don’t lose what you typed. The app doesn’t merge edits, so you need to copy any changes you want to keep and reopen the task.
- **Moving a card** updates the board right away. The store keeps pending moves separate from saved data. If a move fails, the board shows the latest known status, including any changes from other users.
- **Reconnecting** reloads the full task list to catch up on missed changes. The server doesn’t need to store and replay events. For large boards, loading only the changes would reduce network traffic.
- **One API instance** keeps the setup simple. Each instance sends live updates only to its own clients. To run several instances, they would need to share events through a Socket.IO adapter.
- **Shared Zod schemas** keep validation rules in one place. TypeScript checks types during development, while Zod checks the actual data at runtime.
- **[Automatic deployment](deploy/README.md)** keeps the demo up to date without a manual deploy for each release. The server checks GitHub every five minutes, so it doesn’t need an incoming SSH connection. A new release may take a few minutes to appear.

## Development

- [Local setup and commands](docs/development.md) covers Node.js, the dev servers, file generation, database migrations and tests.
- [Architecture diagrams](docs/architecture.md) show how live updates and edit conflicts work.

## Tests

Use Node.js 26 and run `npm ci` from the project root. Start Docker for the integration and browser tests. Both use separate databases, so you can leave the app running.

| Check                       | Command                                          |
|-----------------------------|--------------------------------------------------|
| Lint, unit tests and builds | `npm run check`                                  |
| API integration tests       | `npm run test:integration`                       |
| Install browsers once       | `npx playwright install chromium firefox webkit` |
| Browser tests               | `npm run test:e2e`                               |

[GitHub Actions](.github/workflows/ci.yml) runs the full set of checks on pull requests and pushes to `main`.

## Local settings

The app has one shared board and no login. The default setup is for local use only.

### Ports and database

If a port is busy, set `WEB_PORT` (default 8080) or `POSTGRES_PORT` (default 5432) in an `.env` file in the project root. See [.env.example](.env.example). Both ports are only available on your machine.

To start PostgreSQL on its own, run `docker compose up -d postgres`. If you reuse a database volume, keep the same username and password.

### PrimeNG

The app may show a license notice if you don’t have a PrimeUI key. See the [license terms](https://primeui.dev/licenses). If you have a key, set `PRIMEUI_LICENSE_KEY` in `.env` and rebuild the app. The key is visible in the browser code and may appear in Docker build metadata.

## AI assistance

I used OpenAI Codex extensively throughout development, including implementation, code review, refactoring, testing and documentation. I made the final technical decisions and reviewed the generated code.

For example, I used Codex to reproduce a bug where a late API response could bring back a deleted task after a reconnect, and to test the fix.
