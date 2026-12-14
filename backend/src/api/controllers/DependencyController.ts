import { Request, Response } from 'express';
import { DependencyService } from '../../services/DependencyService';
import { actorOf, parseId } from '../middleware';

export class DependencyController {
  constructor(private readonly dependencies: DependencyService) {}

  list = async (req: Request, res: Response) => {
    res.json({ dependencies: await this.dependencies.list(parseId(req.params.projectId)) });
  };

  create = async (req: Request, res: Response) => {
    const dependency = await this.dependencies.add(actorOf(res), parseId(req.params.projectId), req.body);
    res.status(201).json({ dependency });
  };

  remove = async (req: Request, res: Response) => {
    await this.dependencies.remove(
      actorOf(res),
      parseId(req.params.projectId),
      parseId(req.params.dependencyId, 'Bağımlılık kimliği'),
    );
    res.status(204).end();
  };
}
