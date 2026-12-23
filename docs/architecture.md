# How tasks stay in sync

## App structure

The board and list use the same Angular store. The browser sends changes over HTTP. Socket.IO tells all connected browsers what changed, including the browser that saved the task.

```mermaid
flowchart TD
    Board[Board] <--> Store[Angular TasksStore]
    List[List] <--> Store
    Store <-->|HTTP| API[NestJS TasksController]
    API <--> Service[TasksService]
    Service <-->|TypeORM| DB[(PostgreSQL)]
    Service -->|Task event| Gateway[TasksGateway]
    Gateway -->|Socket.IO| Store
```

Nginx forwards HTTP and WebSocket traffic in Docker. The Angular dev server does the same during [local development](development.md). Both apps use the [shared Zod schemas](../libs/contracts/src/lib) to check task data.

## Angular component hierarchy

The arrows show which component renders each child. The diagram leaves out the `Component` suffix and third-party UI controls.

```mermaid
flowchart LR
    App --> Header --> ConnectionStatus
    App -->|/tasks| TasksPage
    TasksPage --> TaskToolbar
    TasksPage -->|Board view| TaskBoard
    TasksPage -->|List view| TaskList
    TaskBoard --> TaskCard
    TaskCard --> TaskActions
    TaskList --> TaskActions
    TasksPage -->|Create or edit| TaskFormDialog
    TasksPage -->|Delete| TaskDeleteDialog
```

[TasksPage](../apps/web/src/app/features/tasks/tasks-page.component.html) shows either the board or the list. Both views use `TaskActions` for the edit and delete menu. The page opens the requested dialog. Both dialogs save changes through the same page-level `TasksStore`.

## Optimistic status updates

When you move a card or change its status in the list, the [store](../apps/web/src/app/features/tasks/data-access/tasks.store.ts) shows the new status right away. It keeps the pending status separate from the saved task until the request ends.

```mermaid
flowchart TD
    Move[Change task status] --> Check{Same status or move already pending?}
    Check -->|Yes| Skip[Ignore this request]
    Check -->|No| Show[Show the pending status]
    Show --> Request[Send PATCH with status and version]
    Request --> Result{Response}
    Result -->|200| Save[Apply the saved task if newer]
    Result -->|409| Conflict[Use the latest valid version if newer]
    Result -->|404| Delete[Remove the task]
    Result -->|Other error| Keep[Keep the last saved state]
    Conflict --> Notify[Show a notification]
    Delete --> Notify
    Keep --> Notify
    Save --> Clear[Clear the pending status]
    Notify --> Clear
```

The HTTP response and the Socket.IO event can arrive in either order. If the store already has the same version or a newer one, it ignores the incoming update.

## When two people edit the same task

Both windows open version 1. The first save creates version 2. The second window keeps the original version in its open form, even when its board gets a live update.

```mermaid
sequenceDiagram
    participant A as Window A
    participant B as Window B
    participant API as NestJS API
    participant DB as PostgreSQL
    Note over A,B: Both forms open task 42 at version 1
    A->>API: PATCH /api/tasks/42 (version 1)
    API->>DB: Update task 42 if version is 1
    DB-->>API: Updated task (version 2)
    par HTTP response
        API-->>A: 200 OK, version 2
    and Live update
        API-->>A: task.updated, version 2
        API-->>B: task.updated, version 2
    end
    B->>API: PATCH /api/tasks/42 (version 1)
    API->>DB: Update task 42 if version is 1
    DB-->>API: No rows updated
    API->>DB: Find task 42
    DB-->>API: Current task (version 2)
    API-->>B: 409 Conflict, version 2
    Note over B: Keep the draft open and show a warning
```

[TasksService](../apps/api/src/app/tasks/tasks.service.ts) checks the ID and version in one database operation for both updates and deletes. If the task is already gone, the API returns `404`.

## WebSocket reconnect

The browser can miss events while offline. In this example, someone deletes task 42 while the browser is offline and creates task 43 while the browser is loading the list.

```mermaid
sequenceDiagram
    participant WS as Socket.IO client
    participant Store as TasksStore
    participant API as NestJS API
    Note over WS,Store: PATCH for task 42 is pending when the socket disconnects.
    Note over API: Another user deletes task 42
    WS->>Store: Connected again
    Store->>Store: Cancel any previous load and record known IDs
    Store->>API: GET /api/tasks
    Note over API: The list no longer includes task 42
    API-->>WS: task.created for task 43
    WS->>Store: Add task 43
    API-->>Store: Return the list without tasks 42 and 43
    Store->>Store: Mark task 42 as deleted and keep task 43
    API-->>Store: Late PATCH response for task 42
    Store->>Store: Ignore the update for the deleted task
```

The difference is when each task first appeared. The store knew about task 42 before the GET, so its absence means it was deleted. Task 43 arrived after the GET started, so the store keeps it. If a task appears in both lists, the newer version wins.

If a background refresh fails, the board or list stays visible. Choose **Retry** to fetch the latest tasks without reloading the page.

[Try it in two windows](../README.md#try-it-in-two-windows) · [Store tests](../apps/web/src/app/features/tasks/data-access/tasks.store.spec.ts)
