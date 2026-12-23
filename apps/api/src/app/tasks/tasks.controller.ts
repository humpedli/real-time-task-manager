import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import {
  type CreateTaskRequest,
  CreateTaskSchema,
  DeleteTaskQuery,
  DeleteTaskQuerySchema,
  type Task,
  TaskParams,
  TaskParamsSchema,
  TaskSchema,
  TaskVersionConflictSchema,
  UpdateTaskRequest,
  UpdateTaskSchema,
  ValidationErrorSchema,
} from '@task-manager/contracts';
import { TasksService } from './tasks.service';

@ApiTags('Tasks')
@Controller('tasks')
export class TasksController {
  constructor(private readonly tasksService: TasksService) {}

  @Get()
  @ApiOperation({ summary: 'Get all tasks' })
  @ApiOkResponse({ standardSchema: TaskSchema.array() })
  findAll(): Promise<Task[]> {
    return this.tasksService.findAll();
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get one task' })
  @ApiOkResponse({ standardSchema: TaskSchema })
  @ApiBadRequestResponse({
    description: 'Invalid task ID',
    standardSchema: ValidationErrorSchema,
  })
  @ApiNotFoundResponse({
    description: 'Task not found',
  })
  findOne(
    @Param({ schema: TaskParamsSchema }) params: TaskParams,
  ): Promise<Task> {
    return this.tasksService.findOne(params.id);
  }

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

  @Patch(':id')
  @ApiOperation({ summary: 'Update a task' })
  @ApiOkResponse({ standardSchema: TaskSchema })
  @ApiBadRequestResponse({
    description: 'Invalid task data or task ID',
    standardSchema: ValidationErrorSchema,
  })
  @ApiNotFoundResponse({
    description: 'Task not found',
  })
  @ApiConflictResponse({
    description: 'Task has been modified by another user',
    standardSchema: TaskVersionConflictSchema,
  })
  update(
    @Param({ schema: TaskParamsSchema }) params: TaskParams,
    @Body({ schema: UpdateTaskSchema }) request: UpdateTaskRequest,
  ): Promise<Task> {
    return this.tasksService.update(params.id, request);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete a task' })
  @ApiNoContentResponse({
    description: 'Task successfully deleted',
  })
  @ApiBadRequestResponse({
    description: 'Invalid task ID or version',
    standardSchema: ValidationErrorSchema,
  })
  @ApiNotFoundResponse({
    description: 'Task not found',
  })
  @ApiConflictResponse({
    description: 'Task has been modified by another user',
    standardSchema: TaskVersionConflictSchema,
  })
  remove(
    @Param({ schema: TaskParamsSchema }) params: TaskParams,
    @Query({ schema: DeleteTaskQuerySchema }) query: DeleteTaskQuery,
  ): Promise<void> {
    return this.tasksService.remove(params.id, query.version);
  }
}
