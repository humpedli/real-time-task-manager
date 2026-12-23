// Run inside the Compose API container so the demo uses the normal HTTP and Socket.IO paths.
const url = 'http://127.0.0.1:3000/api/tasks';
const tasks = [
  {
    title: 'Start the app',
    description: 'Start the app with Docker Compose.',
    status: 'DONE',
  },
  {
    title: 'Load the demo tasks',
    description: 'Run the seed script to add the review checklist.',
    status: 'DONE',
  },
  {
    title: 'Open the task board',
    description: 'Check that the demo tasks appear on the board.',
    status: 'DONE',
  },
  {
    title: 'Review the tests',
    description: 'Check which cases the unit and browser tests cover.',
    status: 'IN_PROGRESS',
  },
  {
    title: 'Review the API',
    description: 'Open Swagger and compare the example responses with the app.',
    status: 'IN_PROGRESS',
  },
  {
    title: 'Review the source code',
    description: 'Follow a task from the form to the database.',
    status: 'IN_PROGRESS',
  },
  {
    title: 'Schedule the next interview',
    description: 'Find a time that works for the candidate and the team.',
    status: 'TODO',
  },
  {
    title: 'Write feedback',
    description: 'Note what worked well and one thing that could be better.',
    status: 'TODO',
  },
  {
    title: 'Check the mobile layout',
    description: 'Open the list on a small screen and change a task status.',
    status: 'TODO',
  },
  {
    title: 'Test concurrent editing',
    description:
      'Edit this task in two windows. Save different titles and check what happens to the second draft.',
    status: 'TODO',
  },
  {
    title: 'Check real-time updates',
    description:
      'Open the list in another window. Move this card to Done and watch the status change there.',
    status: 'TODO',
  },
];

const response = await fetch(url);
if (!response.ok)
  throw new Error(`Could not load tasks (HTTP ${response.status})`);
const existing = await response.json();

if (existing.length > 0) {
  console.log('The board already has tasks. Nothing was added.');
} else {
  // Create tasks in order because the board sorts them by descending ID.
  for (const task of tasks) {
    const result = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(task),
    });
    if (!result.ok)
      throw new Error(
        `Could not create "${task.title}" (HTTP ${result.status})`,
      );
  }
  console.log(`Added ${tasks.length} demo tasks.`);
}
