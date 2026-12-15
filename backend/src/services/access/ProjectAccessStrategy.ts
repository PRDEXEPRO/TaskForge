import { AccessGrant } from '../../domain/access/permissions';
import { IProjectMemberRepository } from '../../repositories/interfaces';

/**
 * Strategy (Strateji) deseni — erişim çözümleme.
 * Bir kullanıcının bir projeye erişimi, kullanıcının sistem rolüne göre
 * farklı bir algoritmayla belirlenir: sistem yöneticisi her projeye tam
 * yetkiyle erişir, standart kullanıcı ise yalnızca üyelik rolü kadar.
 * Politika, kullanıcının sistem rolüne karşılık gelen stratejiyi seçer;
 * yeni bir sistem rolü (ör. denetçi) eklemek yeni bir strateji yazmaktır.
 */
export interface ProjectAccessStrategy {
  /** Erişim yoksa `null` döner. */
  resolve(projectId: number, userId: number): Promise<AccessGrant | null>;
}

/** Standart kullanıcı: erişim, projedeki üyelik rolüyle sınırlıdır. */
export class MembershipAccessStrategy implements ProjectAccessStrategy {
  constructor(private readonly members: IProjectMemberRepository) {}

  async resolve(projectId: number, userId: number): Promise<AccessGrant | null> {
    const membership = await this.members.find(projectId, userId);
    return membership ? AccessGrant.forRole(membership.role) : null;
  }
}

/** Sistem yöneticisi: üyesi olsun olmasın her projede tüm yetkiler. */
export class AdminAccessStrategy implements ProjectAccessStrategy {
  constructor(private readonly members: IProjectMemberRepository) {}

  async resolve(projectId: number, userId: number): Promise<AccessGrant> {
    const membership = await this.members.find(projectId, userId);
    return AccessGrant.forAdmin(membership?.role ?? null);
  }
}
