import { Request, Response } from 'express';
import { AuthService } from '../../services/AuthService';
import { contextOf } from '../middleware';

/** Controller'lar ince tutulur: HTTP'yi çözümler, servisi çağırır, yanıtı biçimlendirir. */
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  register = async (req: Request, res: Response) => {
    res.status(201).json(await this.auth.register(req.body));
  };

  login = async (req: Request, res: Response) => {
    res.json(await this.auth.login(req.body));
  };

  me = async (_req: Request, res: Response) => {
    res.json({ user: await this.auth.getProfile(contextOf(res).user.id) });
  };
}
