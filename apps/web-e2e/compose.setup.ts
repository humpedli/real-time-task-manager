import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { workspaceRoot } from '@nx/devkit';
import type { FullConfig } from '@playwright/test';

export default function setup(config: FullConfig) {
  if (config.workers !== 1) {
    throw new Error('Use one worker: all tests share the same task board.');
  }

  const project = `tasks-e2e-${randomUUID()}`;
  function compose(...args: string[]) {
    return execFileSync(
      'docker',
      ['compose', '-f', 'compose.yaml', '-p', project, ...args],
      {
        cwd: workspaceRoot,
        encoding: 'utf8',
        env: {
          ...process.env,
          WEB_PORT: '0',
          POSTGRES_PORT: '0',
          POSTGRES_USER: 'tasks_e2e',
          POSTGRES_PASSWORD: project,
          POSTGRES_DB: 'tasks_e2e',
        },
        stdio: ['ignore', 'pipe', 'inherit'],
      },
    );
  }

  const teardown = () => {
    compose('down', '--volumes', '--rmi', 'local');
  };

  try {
    compose('up', '--build', '--wait', '--wait-timeout', '120');
    const address = compose('port', 'web', '80').trim();
    if (!/^127\.0\.0\.1:\d+$/.test(address)) {
      throw new Error(`Unexpected E2E address: ${address}`);
    }
    process.env['TASKS_E2E_URL'] = `http://${address}`;
    return teardown;
  } catch (error) {
    teardown();
    throw error;
  }
}
