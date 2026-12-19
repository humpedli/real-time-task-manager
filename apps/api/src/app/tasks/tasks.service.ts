import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import type { CreateTaskRequest, Task } from '@task-manager/contracts';
import { TaskEntity } from './task.entity';

@Injectable()
export class TasksService {
  constructor(
    @InjectRepository(TaskEntity)
    private readonly taskRepository: Repository<TaskEntity>,
  ) {}

  async create(request: CreateTaskRequest): Promise<Task> {
    const entity = this.taskRepository.create({
      title: request.title,
      description: request.description,
      status: request.status,
    });

    const savedEntity = await this.taskRepository.save(entity);

    return this.toTask(savedEntity);
  }

  async findAll(): Promise<Task[]> {
    const entities = await this.taskRepository.find({
      order: {
        id: 'DESC',
      },
    });

    return entities.map((entity) => this.toTask(entity));
  }

  private toTask(entity: TaskEntity): Task {
    return {
      id: entity.id,
      title: entity.title,
      description: entity.description,
      status: entity.status,
      version: entity.version,
      createdAt: entity.createdAt.toISOString(),
      updatedAt: entity.updatedAt.toISOString(),
    };
  }
}
