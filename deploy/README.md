# Production deployment

The application uses a pull-based deployment process. The server checks GitHub for new releases and pulls the Docker images when a new version is available. No incoming SSH connection is required.

## Requirements

- Docker with Docker Compose
- Bash
- curl
- jq
- flock (provided by util-linux)
- cron
- An existing nginx-proxy setup with acme-companion

- Logrotate is recommended for automatic log rotation.

## Server setup

Copy the contents of this directory to a directory on your server, for example `/opt/task-manager`.

Make sure the directory and its files are owned by root and cannot be modified by other users.

Create the environment file:

```bash
cp .env.production.example .env
chmod 600 .env
```

Set your domain and database password in `.env`.

Set PROXY_NETWORK if your external proxy network has a different name. The default is nginx-proxy.

Configure your DNS to point to the server. Make sure the external Docker network exists and matches the production Compose configuration.

Never commit the `.env` file, deployment state or log files.

## Creating a release

Create and push a stable version tag:

```bash
git tag -a 1.0.0 -m "Release 1.0.0"
git push origin 1.0.0
```

The release workflow runs the required checks, builds both Docker images, pushes them to GitHub Container Registry and creates a GitHub release.

Before the first deployment, make sure both container packages are public.

## First deployment

Run the deployment script manually:

```bash
chmod +x deploy.sh
./deploy.sh
```

Check that the application is running before enabling automatic deployment.

## Automatic deployment

Add the following entry to the root user's crontab:

```cron
PATH=/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin

*/5 * * * * cd /opt/task-manager && ./deploy.sh >> deploy.log 2>&1
```

Replace `/opt/task-manager` with your deployment directory.

The script checks for new releases every five minutes. It prevents multiple deployments from running at the same time and produces no output when there is no new release.

## Log rotation

Update the log path in `task-manager.logrotate` to match your deployment directory.

Install the configuration:

```bash
install -m 0644 task-manager.logrotate /etc/logrotate.d/task-manager
```

Test the configuration:

```bash
logrotate -d /etc/logrotate.d/task-manager
```

Make sure logrotate is scheduled to run automatically.

## Demo data

Run once from the deployment directory to add 11 demo tasks to an empty board.
The script skips boards that already contain tasks. Deployment never runs it automatically.

```bash
(
  set -e
  export VERSION="$(cat .deployed-version)"
  seed=$(mktemp)
  trap 'rm -f "$seed"' EXIT
  curl -fsS --max-time 30 "https://raw.githubusercontent.com/humpedli/real-time-task-manager/refs/tags/$VERSION/tools/seed-demo.mjs" -o "$seed"
  docker compose --env-file .env -f compose.production.yaml exec -T api node --input-type=module < "$seed"
)
```

## Failed deployments

A new version is only recorded after all services pass their health checks.

If a deployment fails, the next scheduled run will retry it. Some containers or database changes may already have been applied.

To check the container logs, run:

```bash
VERSION=<version> docker compose --env-file .env -f compose.production.yaml logs
```

Replace `<version>` with the release version.

## Manual rollback

Disable automatic deployment before rolling back.

```bash
VERSION=<previous-version> docker compose --env-file .env -f compose.production.yaml up -d --wait
```

Database migrations are not automatically reverted. Make sure the previous version is compatible with the current database, or restore a suitable backup.

Do not enable automatic deployment again until the deployment issue is resolved and the latest release is safe to deploy.

## Maintenance

Update the deployment script and production Compose configuration manually when needed.

Application updates are automatic. Deployment configuration updates are not.
