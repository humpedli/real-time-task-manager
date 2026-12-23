import { TaskStatus } from '@task-manager/contracts';

interface TaskStatusConfig {
  label: string;
  icon: string;
  order: number;
}

export const TASK_STATUS_CONFIG = {
  [TaskStatus.TODO]: {
    label: 'To do',
    icon: 'pi pi-circle text-slate-500',
    order: 0,
  },
  [TaskStatus.IN_PROGRESS]: {
    label: 'In progress',
    icon: 'pi pi-clock text-blue-600',
    order: 1,
  },
  [TaskStatus.DONE]: {
    label: 'Done',
    icon: 'pi pi-check-circle text-green-700',
    order: 2,
  },
} satisfies Record<TaskStatus, TaskStatusConfig>;

export const TASK_STATUS_OPTIONS = Object.values(TaskStatus)
  .map((status) => ({
    status,
    ...TASK_STATUS_CONFIG[status],
  }))
  .sort((a, b) => a.order - b.order);
