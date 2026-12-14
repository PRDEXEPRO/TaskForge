import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { UnauthorizedError } from '../../domain/errors';

/** Kimliği doğrulanmış isteğin taşıdığı kullanıcı bilgisi. */
export interface AuthUser {
  id: number;
  name: string;
  email: string;
}

/**
 * Parola özetleme soyutlaması (DIP). AuthService bcrypt'i tanımaz;
 * testlerde hızlı bir sahte uygulama verilebilir, algoritma değişirse
 * yalnızca bu sınıf değişir.
 */
export interface IPasswordHasher {
  hash(plain: string): Promise<string>;
  compare(plain: string, hash: string): Promise<boolean>;
}

export interface ITokenService {
  sign(user: AuthUser): string;
  /** Geçersiz veya süresi dolmuş belirteçte UnauthorizedError fırlatır. */
  verify(token: string): AuthUser;
}

export class BcryptPasswordHasher implements IPasswordHasher {
  constructor(private readonly rounds = 10) {}

  hash(plain: string): Promise<string> {
    return bcrypt.hash(plain, this.rounds);
  }

  compare(plain: string, hash: string): Promise<boolean> {
    return bcrypt.compare(plain, hash);
  }
}

export class JwtTokenService implements ITokenService {
  constructor(
    private readonly secret: string,
    private readonly expiresIn: string,
  ) {}

  sign(user: AuthUser): string {
    return jwt.sign({ name: user.name, email: user.email }, this.secret, {
      subject: String(user.id),
      expiresIn: this.expiresIn as jwt.SignOptions['expiresIn'],
    });
  }

  verify(token: string): AuthUser {
    try {
      const payload = jwt.verify(token, this.secret) as jwt.JwtPayload;
      return { id: Number(payload.sub), name: String(payload.name), email: String(payload.email) };
    } catch {
      throw new UnauthorizedError('Oturum geçersiz veya süresi dolmuş. Lütfen tekrar giriş yapın.');
    }
  }
}
