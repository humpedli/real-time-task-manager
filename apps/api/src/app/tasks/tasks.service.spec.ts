import { EventEmitter2 } from '@nestjs/event-emitter';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { TaskEvent, TaskStatus } from '@task-manager/contracts';
import { TaskEntity } from './task.entity';
import { TasksService } from './tasks.service';
import { ConflictException, NotFoundException } from '@nestjs/common';

describe('TasksService', () => {
  let service: TasksService;

  const emit = vi.fn<EventEmitter2['emit']>();
  const repository = {
    create: vi.fn(),
    save: vi.fn(),
    find: vi.fn(),
    update: vi.fn(),
    findOneBy: vi.fn(),
    delete: vi.fn(),
  };

  const request = {
    title: 'My task',
    description: 'My description',
    status: TaskStatus.TODO,
  };

  const savedEntity: TaskEntity = {
    ...request,
    id: 1,
    version: 1,
    createdAt: new Date('2026-12-19T10:00:00.000Z'),
    updatedAt: new Date('2026-12-19T10:00:00.000Z'),
  };

  beforeEach(async () => {
    vi.resetAllMocks();

    const module = await Test.createTestingModule({
      providers: [
        TasksService,
        { provide: EventEmitter2, useValue: { emit } },
        {
          provide: getRepositoryToken(TaskEntity),
          useValue: repository,
        },
      ],
    }).compile();

    service = module.get(TasksService);
  });

  describe('findAll', () => {
    it('should return an empty array when no tasks exist', async () => {
      repository.find.mockResolvedValue([]);

      const result = await service.findAll();

      expect(result).toEqual([]);
      expect(emit).not.toHaveBeenCalled();
    });

    it('should request tasks in descending ID order and map them', async () => {
      const secondEntity: TaskEntity = {
        ...savedEntity,
        id: 2,
        title: 'Second task',
      };

      repository.find.mockResolvedValue([secondEntity, savedEntity]);

      const result = await service.findAll();

      expect(emit).not.toHaveBeenCalled();
      expect(repository.find).toHaveBeenCalledExactlyOnceWith({
        order: { id: 'DESC' },
      });

      expect(result).toEqual([
        {
          ...secondEntity,
          createdAt: secondEntity.createdAt.toISOString(),
          updatedAt: secondEntity.updatedAt.toISOString(),
        },
        {
          ...savedEntity,
          createdAt: savedEntity.createdAt.toISOString(),
          updatedAt: savedEntity.updatedAt.toISOString(),
        },
      ]);
    });
  });

  describe('findOne', () => {
    it('should return an empty array when no tasks exist', async () => {
      repository.findOneBy.mockResolvedValue(null);

      await expect(service.findOne(1)).rejects.toBeInstanceOf(
        NotFoundException,
      );
      expect(emit).not.toHaveBeenCalled();
    });

    it('should request task and map it', async () => {
      repository.findOneBy.mockResolvedValue(savedEntity);

      const result = await service.findOne(1);

      expect(emit).not.toHaveBeenCalled();
      expect(repository.findOneBy).toHaveBeenCalledExactlyOnceWith({ id: 1 });

      expect(result).toEqual({
        ...savedEntity,
        createdAt: savedEntity.createdAt.toISOString(),
        updatedAt: savedEntity.updatedAt.toISOString(),
      });
    });
  });

  describe('create', () => {
    it('should not emit an event if the database save fails', async () => {
      const error = new Error('Database error');
      repository.save.mockRejectedValue(error);

      await expect(service.create(request)).rejects.toBe(error);
      expect(emit).not.toHaveBeenCalled();
    });

    it('should create and save a task', async () => {
      const entity = Object.assign(new TaskEntity(), request);

      repository.create.mockReturnValue(entity);
      repository.save.mockResolvedValue(savedEntity);

      await service.create(request);

      expect(repository.create).toHaveBeenCalledExactlyOnceWith(request);
      expect(repository.save).toHaveBeenCalledExactlyOnceWith(entity);
    });

    it('should emit and return the mapped task after saving', async () => {
      repository.create.mockReturnValue(request);
      repository.save.mockResolvedValue(savedEntity);

      const result = await service.create(request);

      expect(emit).toHaveBeenCalledExactlyOnceWith(TaskEvent.CREATED, result);

      expect(result).toEqual({
        ...request,
        id: 1,
        version: 1,
        createdAt: '2026-12-19T10:00:00.000Z',
        updatedAt: '2026-12-19T10:00:00.000Z',
      });
    });

    it('should ignore client-provided id and version', async () => {
      const invalidRequest = {
        ...request,
        id: 999,
        version: 100,
      };

      repository.create.mockReturnValue(request);
      repository.save.mockResolvedValue(savedEntity);

      await service.create(invalidRequest);

      expect(repository.create).toHaveBeenCalledExactlyOnceWith(request);
    });
  });

  describe('update', () => {
    const updateRequest = {
      status: TaskStatus.IN_PROGRESS,
      version: 1,
    };

    const updatedEntity: TaskEntity = {
      ...savedEntity,
      status: TaskStatus.IN_PROGRESS,
      version: 2,
      updatedAt: new Date('2026-12-19T11:00:00.000Z'),
    };

    it('should not emit an event if the database update fails', async () => {
      const error = new Error('Database error');
      repository.update.mockRejectedValue(error);

      await expect(service.update(1, updateRequest)).rejects.toBe(error);
      expect(emit).not.toHaveBeenCalled();
    });

    it('should update a task using its ID and version', async () => {
      repository.update.mockResolvedValue({
        affected: 1,
        raw: [updatedEntity],
      });

      const result = await service.update(1, updateRequest);

      expect(emit).toHaveBeenCalledExactlyOnceWith(TaskEvent.UPDATED, result);

      expect(repository.update).toHaveBeenCalledOnce();
      const [criteria, changes] = repository.update.mock.calls[0];
      expect(criteria).toEqual({ id: 1, version: 1 });
      expect(changes).toMatchObject({ status: TaskStatus.IN_PROGRESS });

      expect(result).toEqual({
        ...updatedEntity,
        createdAt: updatedEntity.createdAt.toISOString(),
        updatedAt: updatedEntity.updatedAt.toISOString(),
      });

      expect(repository.findOneBy).not.toHaveBeenCalled();
    });

    it('should return the current task on version conflict', async () => {
      repository.update.mockResolvedValue({
        affected: 0,
        raw: [],
      });

      repository.findOneBy.mockResolvedValue(updatedEntity);

      const update = service.update(1, updateRequest);

      await expect(update).rejects.toBeInstanceOf(ConflictException);

      await expect(update).rejects.toMatchObject({
        response: {
          statusCode: 409,
          code: 'TASK_VERSION_CONFLICT',
          currentTask: {
            ...updatedEntity,
            createdAt: updatedEntity.createdAt.toISOString(),
            updatedAt: updatedEntity.updatedAt.toISOString(),
          },
        },
      });

      expect(emit).not.toHaveBeenCalled();
      expect(repository.findOneBy).toHaveBeenCalledExactlyOnceWith({
        id: 1,
      });
    });

    it('should throw NotFoundException when the task does not exist', async () => {
      repository.update.mockResolvedValue({
        affected: 0,
        raw: [],
      });

      repository.findOneBy.mockResolvedValue(null);

      await expect(service.update(1, updateRequest)).rejects.toBeInstanceOf(
        NotFoundException,
      );
      expect(emit).not.toHaveBeenCalled();
    });
  });

  describe('remove', () => {
    it('should not emit an event if the database delete fails', async () => {
      const error = new Error('Database error');
      repository.delete.mockRejectedValue(error);

      await expect(service.remove(1, 3)).rejects.toBe(error);
      expect(emit).not.toHaveBeenCalled();
    });

    it('should delete a task using its ID and version', async () => {
      repository.delete.mockResolvedValue({
        affected: 1,
      });

      await service.remove(1, 3);

      expect(emit).toHaveBeenCalledExactlyOnceWith(TaskEvent.DELETED, {
        id: 1,
      });

      expect(repository.delete).toHaveBeenCalledExactlyOnceWith({
        id: 1,
        version: 3,
      });

      expect(repository.findOneBy).not.toHaveBeenCalled();
    });

    it('should throw ConflictException when the version is outdated', async () => {
      repository.delete.mockResolvedValue({
        affected: 0,
      });

      repository.findOneBy.mockResolvedValue({
        ...savedEntity,
        version: 2,
      });

      const remove = service.remove(1, 1);

      await expect(remove).rejects.toBeInstanceOf(ConflictException);

      await expect(remove).rejects.toMatchObject({
        response: {
          statusCode: 409,
          code: 'TASK_VERSION_CONFLICT',
          currentTask: {
            id: 1,
            version: 2,
          },
        },
      });

      expect(emit).not.toHaveBeenCalled();
      expect(repository.findOneBy).toHaveBeenCalledExactlyOnceWith({
        id: 1,
      });
    });

    it('should throw NotFoundException when the task does not exist', async () => {
      repository.delete.mockResolvedValue({
        affected: 0,
      });

      repository.findOneBy.mockResolvedValue(null);

      await expect(service.remove(1, 1)).rejects.toBeInstanceOf(
        NotFoundException,
      );
      expect(emit).not.toHaveBeenCalled();
    });
  });
});
