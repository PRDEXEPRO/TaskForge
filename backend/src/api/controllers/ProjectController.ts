import { Request, Response } from 'express';
import { ActivityService } from '../../services/ActivityService';
import { ProjectService } from '../../services/ProjectService';
import { actorOf, contextOf, parseId } from '../middleware';

export class ProjectController {
  constructor(
    private readonly projects: ProjectService,
    private readonly activity: ActivityService,
  ) {}

  list = async (_req: Request, res: Response) => {
    res.json({ projects: await this.projects.listForUser(contextOf(res).user.id) });
  };

  create = async (req: Request, res: Response) => {
    res.status(201).json({ project: await this.projects.create(actorOf(res), req.body) });
  };

  get = async (req: Request, res: Response) => {
    const project = await this.projects.getById(parseId(req.params.projectId));
    res.json({ project, role: contextOf(res).membership?.role });
  };

  update = async (req: Request, res: Response) => {
    const project = await this.projects.update(actorOf(res), parseId(req.params.projectId), req.body);
    res.json({ project });
  };

  remove = async (req: Request, res: Response) => {
    await this.projects.delete(actorOf(res), parseId(req.params.projectId));
    res.status(204).end();
  };

  listMembers = async (req: Request, res: Response) => {
    res.json({ members: await this.projects.listMembers(parseId(req.params.projectId)) });
  };

  addMember = async (req: Request, res: Response) => {
    const member = await this.projects.addMember(actorOf(res), parseId(req.params.projectId), req.body.email);
    res.status(201).json({ member });
  };

  removeMember = async (req: Request, res: Response) => {
    await this.projects.removeMember(
      actorOf(res),
      parseId(req.params.projectId),
      parseId(req.params.userId, 'Kullanıcı kimliği'),
    );
    res.status(204).end();
  };

  listActivity = async (req: Request, res: Response) => {
    res.json({ activities: await this.activity.listRecent(parseId(req.params.projectId)) });
  };
}
