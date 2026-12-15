import { AccessGrant, Permission } from '../domain/access/permissions';
import { User } from '../domain/entities';
import { SYSTEM_ROLE_LABEL, SystemRole } from '../domain/enums';
import { ForbiddenError, NotFoundError, UnauthorizedError } from '../domain/errors';
import { IProjectRepository, IUserRepository } from '../repositories/interfaces';
import { ProjectAccessStrategy } from './access/ProjectAccessStrategy';

/**
 * Yetkilendirme kuralları tek bir sınıfta toplanır (High Cohesion).
 * Hem HTTP ara katmanı hem de Socket.IO ağ geçidi aynı politikayı kullanır;
 * böylece "kim hangi projede ne yapabilir" kuralı tekrarlanmaz (DRY).
 *
 * Kullanıcının sistem rolü her istekte depodan okunur: bir yöneticinin
 * yetkisi geri alındığında, belirtecinin (JWT) süresi dolmasını beklemeden
 * hemen etkili olur.
 */
export class ProjectAccessPolicy {
  constructor(
    private readonly projects: IProjectRepository,
    private readonly users: IUserRepository,
    private readonly strategies: Readonly<Record<SystemRole, ProjectAccessStrategy>>,
  ) {}

  /** Kullanıcının projedeki etkin erişimini döndürür; erişimi yoksa 403, proje yoksa 404. */
  async resolve(projectId: number, userId: number): Promise<AccessGrant> {
    const project = await this.projects.findById(projectId);
    if (!project) throw new NotFoundError('Proje bulunamadı.');

    const user = await this.requireUser(userId);
    const grant = await this.strategies[user.systemRole].resolve(projectId, userId);
    if (!grant) throw new ForbiddenError('Bu projeye erişim yetkiniz yok.');
    return grant;
  }

  /** Erişimi çözümler ve istenen yetkiyi şart koşar. */
  async authorize(projectId: number, userId: number, permission: Permission): Promise<AccessGrant> {
    const grant = await this.resolve(projectId, userId);
    grant.require(permission);
    return grant;
  }

  async assertSystemRole(userId: number, role: SystemRole): Promise<User> {
    const user = await this.requireUser(userId);
    if (user.systemRole !== role) {
      throw new ForbiddenError(`Bu işlem yalnızca ${SYSTEM_ROLE_LABEL[role].toLocaleLowerCase('tr-TR')} tarafından yapılabilir.`);
    }
    return user;
  }

  private async requireUser(userId: number): Promise<User> {
    const user = await this.users.findById(userId);
    if (!user) throw new UnauthorizedError('Oturumdaki kullanıcı artık mevcut değil. Lütfen tekrar giriş yapın.');
    return user;
  }
}
