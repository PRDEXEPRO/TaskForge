import { PROJECT_ROLE_LABEL, ProjectRole } from '../enums';
import { ForbiddenError } from '../errors';

/**
 * Rol tabanlı erişim denetimi (RBAC).
 * Kod hiçbir yerde "rol X mi?" diye sormaz; yalnızca "bu kullanıcının
 * şu yetkisi var mı?" diye sorar. Roller ile yetkiler arasındaki eşleme
 * aşağıdaki tek tabloda tutulur (veri güdümlü tasarım): yeni bir rol veya
 * yetki eklemek, kontrol yapılan yerleri değiştirmeyi gerektirmez (OCP).
 */
export enum Permission {
  PROJECT_VIEW = 'PROJECT_VIEW',
  PROJECT_UPDATE = 'PROJECT_UPDATE',
  PROJECT_DELETE = 'PROJECT_DELETE',
  MEMBER_MANAGE = 'MEMBER_MANAGE',
  TASK_CREATE = 'TASK_CREATE',
  TASK_UPDATE = 'TASK_UPDATE',
  TASK_DELETE = 'TASK_DELETE',
  TASK_STATUS_CHANGE = 'TASK_STATUS_CHANGE',
  DEPENDENCY_MANAGE = 'DEPENDENCY_MANAGE',
}

/** Yetki reddedildiğinde kullanıcıya gösterilecek, işlemi anlatan ifade. */
const PERMISSION_ACTION: Readonly<Record<Permission, string>> = {
  [Permission.PROJECT_VIEW]: 'projeyi görüntüleme',
  [Permission.PROJECT_UPDATE]: 'proje bilgilerini düzenleme',
  [Permission.PROJECT_DELETE]: 'projeyi silme',
  [Permission.MEMBER_MANAGE]: 'ekip üyelerini yönetme',
  [Permission.TASK_CREATE]: 'görev ekleme',
  [Permission.TASK_UPDATE]: 'görev düzenleme',
  [Permission.TASK_DELETE]: 'görev silme',
  [Permission.TASK_STATUS_CHANGE]: 'görev durumunu değiştirme',
  [Permission.DEPENDENCY_MANAGE]: 'bağımlılık ekleme/kaldırma',
};

const ALL_PERMISSIONS: ReadonlySet<Permission> = new Set(Object.values(Permission));

const VIEWER_PERMISSIONS = new Set<Permission>([Permission.PROJECT_VIEW]);

const MEMBER_PERMISSIONS = new Set<Permission>([
  ...VIEWER_PERMISSIONS,
  Permission.TASK_CREATE,
  Permission.TASK_UPDATE,
  Permission.TASK_STATUS_CHANGE,
  Permission.DEPENDENCY_MANAGE,
]);

/** Rol → yetki matrisi. Her rol bir alttakinin tüm yetkilerini kapsar. */
export const ROLE_PERMISSIONS: Readonly<Record<ProjectRole, ReadonlySet<Permission>>> = {
  [ProjectRole.VIEWER]: VIEWER_PERMISSIONS,
  [ProjectRole.MEMBER]: MEMBER_PERMISSIONS,
  [ProjectRole.MANAGER]: ALL_PERMISSIONS,
};

/**
 * Bir kullanıcının belirli bir projedeki etkin erişimi (değer nesnesi).
 * `role`, kullanıcının o projedeki üyelik rolüdür; sistem yöneticisi üye
 * olmadığı bir projeye eriştiğinde `null` olur ve `viaAdmin` true olur.
 */
export class AccessGrant {
  private constructor(
    readonly role: ProjectRole | null,
    readonly viaAdmin: boolean,
    private readonly permissions: ReadonlySet<Permission>,
  ) {}

  static forRole(role: ProjectRole): AccessGrant {
    return new AccessGrant(role, false, ROLE_PERMISSIONS[role]);
  }

  static forAdmin(membershipRole: ProjectRole | null): AccessGrant {
    return new AccessGrant(membershipRole, true, ALL_PERMISSIONS);
  }

  can(permission: Permission): boolean {
    return this.permissions.has(permission);
  }

  /** Yetki yoksa, hangi işlemin hangi rol için kapalı olduğunu söyleyen 403 fırlatır. */
  require(permission: Permission): void {
    if (this.can(permission)) return;
    const roleLabel = this.role ? PROJECT_ROLE_LABEL[this.role] : 'Bu kullanıcı';
    throw new ForbiddenError(`${roleLabel} rolü ${PERMISSION_ACTION[permission]} yetkisine sahip değil.`, {
      permission,
      role: this.role,
    });
  }

  toJSON() {
    return { role: this.role, viaAdmin: this.viaAdmin, permissions: [...this.permissions] };
  }
}
