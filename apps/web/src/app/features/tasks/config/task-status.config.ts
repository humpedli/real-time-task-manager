import { TaskStatus } from '@task-manager/contracts';

interface TaskStatusConfig {
  label: string;
  icon: string;
  order: number;
}

export const TASK_STATUS_CONFIG = {
  [TaskStatus.TODO]: {
    label: 'To do',
    icon: 'pi pi-circle',
    order: 0,
  },
  [TaskStatus.IN_PROGRESS]: {
    label: 'In progress',
    icon: 'pi pi-clock',
    order: 1,
  },
  [TaskStatus.DONE]: {
    label: 'Done',
    icon: 'pi pi-check-circle',
    order: 2,
  },
} satisfies Record<TaskStatus, TaskStatusConfig>;

export const TASK_STATUS_OPTIONS = Object.values(TaskStatus)
  .map((status) => ({
    status,
    ...TASK_STATUS_CONFIG[status],
  }))
  .sort((a, b) => a.order - b.order);
