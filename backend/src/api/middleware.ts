import { NextFunction, Request, RequestHandler, Response } from 'express';
import { ZodSchema } from 'zod';
import { AccessGrant, Permission } from '../domain/access/permissions';
import { SystemRole } from '../domain/enums';
import { AppError, NotFoundError, UnauthorizedError, ValidationError } from '../domain/errors';
import { EventActor } from '../domain/events';
import { AuthUser, ITokenService } from '../infrastructure/security/security';
import { ProjectAccessPolicy } from '../services/ProjectAccessPolicy';

/**
 * Express ara katman zinciri (pipeline): kimlik doğrulama -> yetkilendirme
 * -> doğrulama -> controller -> hata yakalayıcı. Her ara katman tek bir
 * kesişen ilgiyle (cross-cutting concern) ilgilenir.
 */

/** İstek nesnesine eklenen bağlam; `res.locals` yerine tipli erişim sağlar. */
export interface RequestContext {
  user: AuthUser;
  /** Yetkilendirme ara katmanından geçen isteklerde kullanıcının projedeki etkin erişimi. */
  access?: AccessGrant;
}

export function contextOf(res: Response): RequestContext {
  const ctx = res.locals.ctx as RequestContext | undefined;
  if (!ctx) throw new UnauthorizedError('Kimlik doğrulaması gerekli.');
  return ctx;
}

export function actorOf(res: Response): EventActor {
  const { user } = contextOf(res);
  return { id: user.id, name: user.name };
}

/** Express 4 asenkron hataları yakalamadığı için tüm async handler'lar sarmalanır. */
export const asyncHandler =
  (handler: (req: Request, res: Response) => Promise<unknown>): RequestHandler =>
  (req, res, next) => {
    handler(req, res).catch(next);
  };

export function authenticate(tokens: ITokenService): RequestHandler {
  return (req, res, next) => {
    const header = req.headers.authorization ?? '';
    const [scheme, token] = header.split(' ');
    if (scheme !== 'Bearer' || !token) {
      return next(new UnauthorizedError('Kimlik doğrulaması gerekli.'));
    }
    try {
      res.locals.ctx = { user: tokens.verify(token) } satisfies RequestContext;
      next();
    } catch (error) {
      next(error);
    }
  };
}

export function parseId(value: string | undefined, label = 'Kimlik'): number {
  const id = Number(value);
  if (!Number.isInteger(id) || id <= 0) throw new ValidationError(`${label} geçersiz.`);
  return id;
}

/** Başarılı olduğunda `next()` çağıran asenkron ara katman sarmalayıcısı. */
export function middleware(handler: (req: Request, res: Response) => Promise<void>): RequestHandler {
  return (req, res, next) => {
    handler(req, res).then(() => next(), next);
  };
}

/**
 * `:projectId` parametresindeki projede istenen yetkiyi şart koşar.
 * Rotalar rol adı bilmez, yalnızca gereken yetkiyi bildirir
 * (ör. `can(Permission.TASK_DELETE)`); rol -> yetki eşlemesi tek bir
 * matriste durduğu için yeni rol eklemek rotaları değiştirmez (OCP).
 */
export function requirePermission(access: ProjectAccessPolicy, permission: Permission): RequestHandler {
  return middleware(async (req, res) => {
    const ctx = contextOf(res);
    const projectId = parseId(req.params.projectId, 'Proje kimliği');
    ctx.access = await access.authorize(projectId, ctx.user.id, permission);
  });
}

/** Sistem genelindeki rolü (ör. yönetim paneli için ADMIN) şart koşar. */
export function requireSystemRole(access: ProjectAccessPolicy, role: SystemRole): RequestHandler {
  return middleware(async (_req, res) => {
    await access.assertSystemRole(contextOf(res).user.id, role);
  });
}

type RequestPart = 'body' | 'query';

/**
 * Zod şemasıyla doğrulama. Gövde doğrulanmış ve dönüştürülmüş veriyle
 * değiştirilir; Express 4'te `req.query` değiştirilemediği için doğrulanmış
 * sorgu `res.locals.query` alanında tutulur.
 */
export function validate(schema: ZodSchema, part: RequestPart = 'body'): RequestHandler {
  return (req, res, next) => {
    const result = schema.safeParse(req[part]);
    if (!result.success) {
      const details = result.error.issues.map((i) => ({ field: i.path.join('.'), message: i.message }));
      return next(new ValidationError(details[0]?.message ?? 'Geçersiz istek.', details));
    }
    if (part === 'body') req.body = result.data;
    else res.locals.query = result.data;
    next();
  };
}

export function validatedQuery<T>(res: Response): T {
  return res.locals.query as T;
}

export const notFoundHandler: RequestHandler = (req, _res, next) => {
  next(new NotFoundError(`Uç nokta bulunamadı: ${req.method} ${req.originalUrl}`));
};

/** Merkezi hata yakalayıcı: tüm hatalar tek ve tutarlı JSON biçimine dönüştürülür. */
export function errorHandler(error: unknown, _req: Request, res: Response, _next: NextFunction): void {
  if (error instanceof AppError) {
    res.status(error.statusCode).json({ error: { code: error.code, message: error.message, details: error.details } });
    return;
  }
  if (error instanceof SyntaxError && 'body' in error) {
    res.status(400).json({ error: { code: 'INVALID_JSON', message: 'İstek gövdesi geçerli JSON değil.' } });
    return;
  }
  console.error('[api] Beklenmeyen hata:', error);
  res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Beklenmeyen bir sunucu hatası oluştu.' } });
}
