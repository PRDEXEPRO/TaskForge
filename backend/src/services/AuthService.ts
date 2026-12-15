import { PublicUser, toPublicUser } from '../domain/entities';
import { SystemRole } from '../domain/enums';
import { ConflictError, NotFoundError, UnauthorizedError } from '../domain/errors';
import { IPasswordHasher, ITokenService } from '../infrastructure/security/security';
import { IUserRepository } from '../repositories/interfaces';

export interface RegisterInput {
  name: string;
  email: string;
  password: string;
}

export interface LoginInput {
  email: string;
  password: string;
}

export interface AuthResult {
  user: PublicUser;
  token: string;
}

/** Kayıt, giriş ve oturum doğrulama kullanım senaryoları. */
export class AuthService {
  constructor(
    private readonly users: IUserRepository,
    private readonly hasher: IPasswordHasher,
    private readonly tokens: ITokenService,
  ) {}

  /**
   * Yeni hesaplar her zaman standart kullanıcı olarak açılır; HTTP şeması
   * `systemRole` alanını kabul etmez. İkinci parametre yalnızca sunucu içi
   * kullanım (demo verisi) içindir.
   */
  async register(input: RegisterInput, systemRole: SystemRole = SystemRole.USER): Promise<AuthResult> {
    const email = input.email.trim().toLowerCase();
    if (await this.users.findByEmail(email)) {
      throw new ConflictError('Bu e-posta adresiyle kayıtlı bir kullanıcı zaten var.');
    }
    const user = await this.users.create({
      name: input.name.trim(),
      email,
      passwordHash: await this.hasher.hash(input.password),
      systemRole,
    });
    return this.issue(toPublicUser(user));
  }

  async login(input: LoginInput): Promise<AuthResult> {
    const user = await this.users.findByEmail(input.email.trim().toLowerCase());
    // Kullanıcının var olup olmadığı sızdırılmasın diye iki durumda da aynı mesaj.
    if (!user || !(await this.hasher.compare(input.password, user.passwordHash))) {
      throw new UnauthorizedError('E-posta veya parola hatalı.');
    }
    return this.issue(toPublicUser(user));
  }

  async getProfile(userId: number): Promise<PublicUser> {
    const user = await this.users.findById(userId);
    if (!user) throw new NotFoundError('Kullanıcı bulunamadı.');
    return toPublicUser(user);
  }

  private issue(user: PublicUser): AuthResult {
    return { user, token: this.tokens.sign(user) };
  }
}
