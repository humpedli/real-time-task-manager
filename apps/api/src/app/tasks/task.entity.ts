import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
  VersionColumn,
} from 'typeorm';

import { TaskConstraints, TaskStatus } from '@task-manager/contracts';

@Entity('tasks')
export class TaskEntity {
  @PrimaryGeneratedColumn('identity', {
    primaryKeyConstraintName: 'pk_tasks',
  })
  id!: number;

  @Column({ type: 'varchar', length: TaskConstraints.TITLE_MAX_LENGTH })
  title!: string;

  @Column({
    type: 'varchar',
    length: TaskConstraints.DESCRIPTION_MAX_LENGTH,
    default: '',
  })
  description!: string;

  @Column({
    type: 'enum',
    enum: TaskStatus,
    enumName: 'task_status',
    default: TaskStatus.TODO,
  })
  status!: TaskStatus;

  @VersionColumn({ default: 1 })
  version!: number;

  @CreateDateColumn({
    name: 'created_at',
    type: 'timestamptz',
  })
  createdAt!: Date;

  @UpdateDateColumn({
    name: 'updated_at',
    type: 'timestamptz',
  })
  updatedAt!: Date;
}
