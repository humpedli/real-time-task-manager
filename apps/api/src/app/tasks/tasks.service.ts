import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import {
  CreateTaskRequest,
  Task,
  TaskDeleted,
  TaskEvent,
  TaskVersionConflict,
  UpdateTaskRequest,
} from '@task-manager/contracts';
import { TaskEntity } from './task.entity';
import { EventEmitter2 } from '@nestjs/event-emitter';

@Injectable()
export class TasksService {
  constructor(
    @InjectRepository(TaskEntity)
    private readonly taskRepository: Repository<TaskEntity>,
    private readonly eventEmitter: EventEmitter2,
  ) {}

  async findAll(): Promise<Task[]> {
    const entities = await this.taskRepository.find({
      order: {
        id: 'DESC',
      },
    });

    return entities.map((entity) => this.toTask(entity));
  }

  async findOne(id: number): Promise<Task> {
    const entity = await this.taskRepository.findOneBy({ id });

    if (!entity) {
      throw new NotFoundException(`Task with ID ${id} not found.`);
    }

    return this.toTask(entity);
  }

  async create(request: CreateTaskRequest): Promise<Task> {
    const entity = this.taskRepository.create({
      title: request.title,
      description: request.description,
      status: request.status,
    });

    const savedEntity = await this.taskRepository.save(entity);

    const task = this.toTask(savedEntity);

    this.eventEmitter.emit(TaskEvent.CREATED, task);

    return task;
  }

  async update(id: number, request: UpdateTaskRequest): Promise<Task> {
    const { version, title, description, status } = request;

    const result = await this.taskRepository.update(
      { id, version },
      { title, description, status },
      {
        returning: `
        id,
        title,
        description,
        status,
        version,
        created_at AS "createdAt",
        updated_at AS "updatedAt"
      `,
      },
    );

    if (result.affected === 0) {
      return this.handleVersionConflict(id);
    }

    const [updatedEntity] = result.raw as TaskEntity[];
    const task = this.toTask(updatedEntity);

    this.eventEmitter.emit(TaskEvent.UPDATED, task);

    return task;
  }

  async remove(id: number, version: number): Promise<void> {
    const result = await this.taskRepository.delete({
      id,
      version,
    });

    if (result.affected === 0) {
      return this.handleVersionConflict(id);
    }

    this.eventEmitter.emit(TaskEvent.DELETED, { id } satisfies TaskDeleted);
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

  private async handleVersionConflict(id: number): Promise<never> {
    const currentTask = await this.taskRepository.findOneBy({ id });

    if (!currentTask) {
      throw new NotFoundException(`Task with ID ${id} not found.`);
    }

    throw new ConflictException({
      statusCode: 409,
      error: 'Conflict',
      code: 'TASK_VERSION_CONFLICT',
      message: 'This task has been modified by another user.',
      currentTask: this.toTask(currentTask),
    } satisfies TaskVersionConflict);
  }
}
