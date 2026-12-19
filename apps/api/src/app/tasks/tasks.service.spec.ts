import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { TaskStatus } from '@task-manager/contracts';
import { TaskEntity } from './task.entity';
import { TasksService } from './tasks.service';

describe('TasksService', () => {
  let service: TasksService;

  const repository = {
    create: vi.fn(),
    save: vi.fn(),
    find: vi.fn(),
  };

  beforeEach(async () => {
    vi.resetAllMocks();

    const module = await Test.createTestingModule({
      providers: [
        TasksService,
        {
          provide: getRepositoryToken(TaskEntity),
          useValue: repository,
        },
      ],
    }).compile();

    service = module.get(TasksService);
  });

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

  describe('create', () => {
    it('should create and save a task', async () => {
      const entity = Object.assign(new TaskEntity(), request);

      repository.create.mockReturnValue(entity);
      repository.save.mockResolvedValue(savedEntity);

      await service.create(request);

      expect(repository.create).toHaveBeenCalledExactlyOnceWith(request);
      expect(repository.save).toHaveBeenCalledExactlyOnceWith(entity);
    });

    it('should map the saved entity to a task', async () => {
      repository.create.mockReturnValue(request);
      repository.save.mockResolvedValue(savedEntity);

      const result = await service.create(request);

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

  describe('findAll', () => {
    it('should return an empty array when no tasks exist', async () => {
      repository.find.mockResolvedValue([]);

      const result = await service.findAll();

      expect(result).toEqual([]);
    });

    it('should request tasks in descending ID order and map them', async () => {
      const secondEntity: TaskEntity = {
        ...savedEntity,
        id: 2,
        title: 'Second task',
      };

      repository.find.mockResolvedValue([secondEntity, savedEntity]);

      const result = await service.findAll();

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
});
