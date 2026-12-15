import { PublicUser, toPublicUser } from '../domain/entities';
import { SYSTEM_ROLE_LABEL, SystemRole } from '../domain/enums';
import { NotFoundError, ValidationError } from '../domain/errors';
import { IUserRepository } from '../repositories/interfaces';

/**
 * Sistem yöneticisinin kullanıcı yönetimi kullanım senaryoları.
 * "Yalnızca yönetici çağırabilir" kuralı API katmanında (requireSystemRole)
 * uygulanır; servis yalnızca iş kurallarını korur.
 */
export class UserAdminService {
  constructor(private readonly users: IUserRepository) {}

  async list(): Promise<PublicUser[]> {
    return (await this.users.list()).map(toPublicUser);
  }

  async changeSystemRole(actorId: number, userId: number, role: SystemRole): Promise<PublicUser> {
    const user = await this.users.findById(userId);
    if (!user) throw new NotFoundError('Kullanıcı bulunamadı.');
    if (user.systemRole === role) throw new ValidationError(`Kullanıcı zaten ${SYSTEM_ROLE_LABEL[role].toLocaleLowerCase('tr-TR')}.`);

    if (user.systemRole === SystemRole.ADMIN) {
      if (userId === actorId) throw new ValidationError('Kendi yönetici yetkinizi kaldıramazsınız.');
      if ((await this.users.countBySystemRole(SystemRole.ADMIN)) <= 1) {
        throw new ValidationError('Sistemde en az bir yönetici kalmalıdır.');
      }
    }
    return toPublicUser(await this.users.updateSystemRole(userId, role));
  }
}
