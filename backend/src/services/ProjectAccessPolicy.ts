import { ProjectMember } from '../domain/entities';
import { ProjectRole } from '../domain/enums';
import { ForbiddenError, NotFoundError } from '../domain/errors';
import { IProjectMemberRepository, IProjectRepository } from '../repositories/interfaces';

/**
 * Yetkilendirme kuralları tek bir sınıfta toplanır (High Cohesion).
 * Hem HTTP ara katmanı hem de Socket.IO ağ geçidi aynı politikayı kullanır;
 * böylece "kim hangi projeye erişebilir" kuralı tekrarlanmaz (DRY).
 */
export class ProjectAccessPolicy {
  constructor(
    private readonly projects: IProjectRepository,
    private readonly members: IProjectMemberRepository,
  ) {}

  async assertMember(projectId: number, userId: number): Promise<ProjectMember> {
    const project = await this.projects.findById(projectId);
    if (!project) throw new NotFoundError('Proje bulunamadı.');

    const membership = await this.members.find(projectId, userId);
    if (!membership) throw new ForbiddenError('Bu projeye erişim yetkiniz yok.');
    return membership;
  }

  async assertOwner(projectId: number, userId: number): Promise<ProjectMember> {
    const membership = await this.assertMember(projectId, userId);
    if (membership.role !== ProjectRole.OWNER) {
      throw new ForbiddenError('Bu işlem yalnızca proje sahibi tarafından yapılabilir.');
    }
    return membership;
  }
}
