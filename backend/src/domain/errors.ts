/**
 * Uygulama hata hiyerarşisi.
 * Her hata kendi HTTP durum kodunu ve makine tarafından okunabilir kodunu
 * taşır; böylece merkezi hata yakalayıcı (errorHandler) `instanceof`
 * zinciri kurmadan tüm hataları tek biçimde yanıtlayabilir (OCP).
 */
export abstract class AppError extends Error {
  abstract readonly statusCode: number;
  abstract readonly code: string;

  constructor(
    message: string,
    public readonly details?: unknown,
  ) {
    super(message);
    this.name = new.target.name;
  }
}

export class ValidationError extends AppError {
  readonly statusCode = 400;
  readonly code: string = 'VALIDATION_ERROR';
}

export class UnauthorizedError extends AppError {
  readonly statusCode = 401;
  readonly code = 'UNAUTHORIZED';
}

export class ForbiddenError extends AppError {
  readonly statusCode = 403;
  readonly code = 'FORBIDDEN';
}

export class NotFoundError extends AppError {
  readonly statusCode = 404;
  readonly code = 'NOT_FOUND';
}

export class ConflictError extends AppError {
  readonly statusCode = 409;
  readonly code: string = 'CONFLICT';
}

/** Görev durumu geçişi iş kurallarına aykırı olduğunda fırlatılır. */
export class InvalidStateTransitionError extends AppError {
  readonly statusCode = 422;
  readonly code = 'INVALID_TRANSITION';
}

export interface CycleNode {
  id: number;
  title: string;
}

/** Eklenmek istenen bağımlılık döngü oluşturuyorsa fırlatılır; döngü yolunu taşır. */
export class CycleDetectedError extends ConflictError {
  readonly code = 'CYCLE_DETECTED';

  constructor(public readonly cycle: CycleNode[]) {
    super(
      `Bu bağımlılık döngü oluşturur: ${cycle.map((n) => n.title).join(' → ')}`,
      { cycle },
    );
  }
}
