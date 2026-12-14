import { Request, Response } from 'express';
import { TaskService } from '../../services/TaskService';
import { actorOf, parseId } from '../middleware';

const ids = (req: Request) => ({
  projectId: parseId(req.params.projectId, 'Proje kimliği'),
  taskId: parseId(req.params.taskId, 'Görev kimliği'),
});

export class TaskController {
  constructor(private readonly tasks: TaskService) {}

  list = async (req: Request, res: Response) => {
    res.json({ tasks: await this.tasks.list(parseId(req.params.projectId)) });
  };

  create = async (req: Request, res: Response) => {
    const task = await this.tasks.create(actorOf(res), parseId(req.params.projectId), req.body);
    res.status(201).json({ task });
  };

  update = async (req: Request, res: Response) => {
    const { projectId, taskId } = ids(req);
    res.json({ task: await this.tasks.update(actorOf(res), projectId, taskId, req.body) });
  };

  remove = async (req: Request, res: Response) => {
    const { projectId, taskId } = ids(req);
    await this.tasks.delete(actorOf(res), projectId, taskId);
    res.status(204).end();
  };

  changeStatus = async (req: Request, res: Response) => {
    const { projectId, taskId } = ids(req);
    res.json({ task: await this.tasks.changeStatus(actorOf(res), projectId, taskId, req.body.action) });
  };
}
