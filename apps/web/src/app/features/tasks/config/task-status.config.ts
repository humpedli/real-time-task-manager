import { TaskStatus } from '@task-manager/contracts';

interface TaskStatusConfig {
  label: string;
  icon: string;
}

export const TASK_STATUS_CONFIG = {
  [TaskStatus.TODO]: {
    label: 'To do',
    icon: 'pi pi-circle',
  },
  [TaskStatus.IN_PROGRESS]: {
    label: 'In progress',
    icon: 'pi pi-clock',
  },
  [TaskStatus.DONE]: {
    label: 'Done',
    icon: 'pi pi-check-circle',
  },
} satisfies Record<TaskStatus, TaskStatusConfig>;

export const TASK_STATUS_OPTIONS = Object.values(TaskStatus).map((status) => ({
  status,
  ...TASK_STATUS_CONFIG[status],
}));
