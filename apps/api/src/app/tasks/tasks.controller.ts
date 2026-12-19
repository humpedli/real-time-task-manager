import { Body, Controller, Post } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiCreatedResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import {
  type CreateTaskRequest,
  CreateTaskSchema,
  type Task,
  TaskSchema,
  ValidationErrorSchema,
} from '@task-manager/contracts';
import { TasksService } from './tasks.service';

@ApiTags('Tasks')
@Controller('tasks')
export class TasksController {
  constructor(private readonly tasksService: TasksService) {}

  @Post()
  @ApiOperation({ summary: 'Create a new task' })
  @ApiCreatedResponse({ standardSchema: TaskSchema })
  @ApiBadRequestResponse({
    description: 'Invalid task data',
    standardSchema: ValidationErrorSchema,
  })
  create(
    @Body({ schema: CreateTaskSchema })
    request: CreateTaskRequest,
  ): Promise<Task> {
    return this.tasksService.create(request);
  }
}
