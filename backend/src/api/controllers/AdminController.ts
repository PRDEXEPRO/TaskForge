import { Request, Response } from 'express';
import { UserAdminService } from '../../services/UserAdminService';
import { contextOf, parseId } from '../middleware';

/** Sistem yöneticisi uç noktaları: kullanıcı listesi ve sistem rolü yönetimi. */
export class AdminController {
  constructor(private readonly users: UserAdminService) {}

  listUsers = async (_req: Request, res: Response) => {
    res.json({ users: await this.users.list() });
  };

  changeSystemRole = async (req: Request, res: Response) => {
    const user = await this.users.changeSystemRole(
      contextOf(res).user.id,
      parseId(req.params.userId, 'Kullanıcı kimliği'),
      req.body.systemRole,
    );
    res.json({ user });
  };
}
