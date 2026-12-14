import { Request, Response } from 'express';
import { SchedulingStrategyType } from '../../graph/scheduling/SchedulingStrategy';
import { ScheduleService } from '../../services/ScheduleService';
import { parseId, validatedQuery } from '../middleware';

export class ScheduleController {
  constructor(private readonly schedule: ScheduleService) {}

  strategies = async (_req: Request, res: Response) => {
    res.json({ strategies: this.schedule.listStrategies() });
  };

  analyze = async (req: Request, res: Response) => {
    const { strategy } = validatedQuery<{ strategy: SchedulingStrategyType }>(res);
    res.json({ schedule: await this.schedule.analyze(parseId(req.params.projectId), strategy) });
  };
}
