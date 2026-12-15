import { AppConfig } from './config/env';
import { SystemRole } from './domain/enums';
import { IEventBus, InMemoryEventBus } from './domain/events';
import { TaskStateMachine } from './domain/task-state/TaskStateMachine';
import { CriticalPathAnalyzer } from './graph/CriticalPathAnalyzer';
import { CycleDetector } from './graph/CycleDetector';
import { ParallelGroupAnalyzer } from './graph/ParallelGroupAnalyzer';
import { SchedulingStrategyFactory } from './graph/scheduling/SchedulingStrategyFactory';
import { BcryptPasswordHasher, ITokenService, JwtTokenService } from './infrastructure/security/security';
import { RepositoryFactory } from './repositories/interfaces';
import { InMemoryRepositoryFactory } from './repositories/memory/InMemoryRepositories';
import { Database } from './repositories/mysql/Database';
import { MySqlRepositoryFactory } from './repositories/mysql/MySqlRepositories';
import { AdminAccessStrategy, MembershipAccessStrategy } from './services/access/ProjectAccessStrategy';
import { ActivityService } from './services/ActivityService';
import { AuthService } from './services/AuthService';
import { DependencyService } from './services/DependencyService';
import { KeyedLock } from './services/KeyedLock';
import { ProjectAccessPolicy } from './services/ProjectAccessPolicy';
import { ProjectService } from './services/ProjectService';
import { ScheduleService } from './services/ScheduleService';
import { TaskService } from './services/TaskService';
import { UserAdminService } from './services/UserAdminService';
import { DependencyValidationChain } from './validation/DependencyValidationChain';

export interface AppContainer {
  config: AppConfig;
  eventBus: IEventBus;
  tokens: ITokenService;
  access: ProjectAccessPolicy;
  authService: AuthService;
  projectService: ProjectService;
  taskService: TaskService;
  dependencyService: DependencyService;
  scheduleService: ScheduleService;
  activityService: ActivityService;
  userAdminService: UserAdminService;
  dispose(): Promise<void>;
}

/** Yapılandırmaya göre hangi depo ailesinin kullanılacağına karar verir. */
export function createRepositoryFactory(config: AppConfig): RepositoryFactory {
  return config.dbDriver === 'memory'
    ? new InMemoryRepositoryFactory()
    : new MySqlRepositoryFactory(Database.getInstance(config.database));
}

/**
 * Bileşim kökü (Composition Root) — Dependency Injection.
 * Tüm somut sınıflar yalnızca burada `new` ile oluşturulur ve yapıcılar
 * üzerinden birbirine enjekte edilir. Diğer tüm sınıflar yalnızca
 * soyutlamalara (arayüzlere) bağımlıdır (DIP). Testler aynı fonksiyonu
 * bellek içi depo fabrikasıyla çağırarak tüm uygulamayı MySQL'siz kurar.
 */
export function createContainer(
  config: AppConfig,
  repositories: RepositoryFactory = createRepositoryFactory(config),
): AppContainer {
  const users = repositories.createUserRepository();
  const projects = repositories.createProjectRepository();
  const members = repositories.createProjectMemberRepository();
  const tasks = repositories.createTaskRepository();
  const dependencies = repositories.createDependencyRepository();
  const activities = repositories.createActivityLogRepository();

  const eventBus = new InMemoryEventBus();
  const tokens = new JwtTokenService(config.jwt.secret, config.jwt.expiresIn);
  const projectLock = new KeyedLock();

  const activityService = new ActivityService(activities);
  eventBus.subscribe(activityService);

  return {
    config,
    eventBus,
    tokens,
    // Sistem rolü -> erişim stratejisi kaydı (Strategy deseni).
    access: new ProjectAccessPolicy(projects, users, {
      [SystemRole.ADMIN]: new AdminAccessStrategy(members),
      [SystemRole.USER]: new MembershipAccessStrategy(members),
    }),
    authService: new AuthService(users, new BcryptPasswordHasher(), tokens),
    projectService: new ProjectService(projects, members, users, eventBus),
    taskService: new TaskService(tasks, dependencies, new TaskStateMachine(), eventBus, projectLock),
    dependencyService: new DependencyService(
      tasks,
      dependencies,
      new DependencyValidationChain(),
      eventBus,
      projectLock,
    ),
    scheduleService: new ScheduleService(
      tasks,
      dependencies,
      SchedulingStrategyFactory.withDefaults(),
      new CycleDetector(),
      new ParallelGroupAnalyzer(),
      new CriticalPathAnalyzer(),
    ),
    activityService,
    userAdminService: new UserAdminService(users),
    dispose: () => repositories.close(),
  };
}
