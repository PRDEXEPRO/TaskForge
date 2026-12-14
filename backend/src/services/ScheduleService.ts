import { TaskPriority, TaskStatus } from '../domain/enums';
import { CycleNode } from '../domain/errors';
import { CriticalPathAnalyzer, TaskTiming } from '../graph/CriticalPathAnalyzer';
import { CycleDetector } from '../graph/CycleDetector';
import { DependencyGraph } from '../graph/DependencyGraph';
import { DependencyGraphBuilder } from '../graph/DependencyGraphBuilder';
import { ParallelGroup, ParallelGroupAnalyzer } from '../graph/ParallelGroupAnalyzer';
import { SchedulingStrategyType, StrategyInfo } from '../graph/scheduling/SchedulingStrategy';
import { SchedulingStrategyFactory } from '../graph/scheduling/SchedulingStrategyFactory';
import { IDependencyRepository, ITaskRepository } from '../repositories/interfaces';

export interface ExecutionStep {
  position: number;
  taskId: number;
  title: string;
  priority: TaskPriority;
  durationHours: number;
  status: TaskStatus;
}

export interface ScheduleStats {
  taskCount: number;
  dependencyCount: number;
  todo: number;
  inProgress: number;
  done: number;
  completionPercent: number;
  /** Tüm görevler tek kişi tarafından sırayla yapılsaydı geçecek süre. */
  sequentialDurationHours: number;
}

export interface ScheduleAnalysis {
  projectId: number;
  generatedAt: Date;
  strategy: StrategyInfo;
  stats: ScheduleStats;
  hasCycle: boolean;
  cycle: CycleNode[];
  executionOrder: ExecutionStep[];
  parallelGroups: ParallelGroup[];
  readyTaskIds: number[];
  blockedTaskIds: number[];
  criticalPath: {
    taskIds: number[];
    totalDurationHours: number;
    /** Tamamlanan görevler düşüldükten sonra kalan en kısa süre. */
    remainingDurationHours: number;
  };
  timings: TaskTiming[];
}

/**
 * Facade (Cephe) deseni.
 * "Bir projenin akıllı iş sıralamasını çıkar" isteği; graf kurma, döngü
 * tespiti, strateji seçimi, paralel grup analizi ve kritik yol hesabı gibi
 * birçok alt sistemi koordine eder. İstemciler (controller) bu karmaşıklığı
 * görmez, tek bir `analyze` çağrısı yapar.
 */
export class ScheduleService {
  constructor(
    private readonly tasks: ITaskRepository,
    private readonly dependencies: IDependencyRepository,
    private readonly strategies: SchedulingStrategyFactory,
    private readonly cycleDetector: CycleDetector,
    private readonly parallelAnalyzer: ParallelGroupAnalyzer,
    private readonly criticalPathAnalyzer: CriticalPathAnalyzer,
  ) {}

  listStrategies(): StrategyInfo[] {
    return this.strategies.listAvailable();
  }

  async analyze(projectId: number, strategyType: SchedulingStrategyType): Promise<ScheduleAnalysis> {
    const strategy = this.strategies.create(strategyType);
    const [tasks, dependencies] = await Promise.all([
      this.tasks.findByProject(projectId),
      this.dependencies.findByProject(projectId),
    ]);
    const graph = DependencyGraphBuilder.from(tasks, dependencies);

    const base = {
      projectId,
      generatedAt: new Date(),
      strategy: { type: strategy.type, label: strategy.label, description: strategy.description },
      stats: this.computeStats(graph),
    };

    // Döngü varsa sıralama tanımsızdır: yalnızca döngü raporlanır.
    const cycleResult = this.cycleDetector.detect(graph);
    if (cycleResult.hasCycle) {
      return {
        ...base,
        hasCycle: true,
        cycle: cycleResult.cycle.map((id) => ({ id, title: graph.getNode(id).title })),
        executionOrder: [],
        parallelGroups: [],
        readyTaskIds: [],
        blockedTaskIds: [],
        criticalPath: { taskIds: [], totalDurationHours: 0, remainingDurationHours: 0 },
        timings: [],
      };
    }

    const order = strategy.createOrder(graph);
    const position = new Map(order.map((id, index) => [id, index]));
    const parallelGroups = this.parallelAnalyzer
      .groupByLevel(graph)
      .map((group) => ({ ...group, taskIds: [...group.taskIds].sort((a, b) => position.get(a)! - position.get(b)!) }));
    const readiness = this.parallelAnalyzer.findReadiness(graph);
    const plan = this.criticalPathAnalyzer.analyze(graph);
    const remaining = this.criticalPathAnalyzer.analyze(graph, (node) =>
      node.status === TaskStatus.DONE ? 0 : node.durationHours,
    );

    return {
      ...base,
      hasCycle: false,
      cycle: [],
      executionOrder: order.map((id, index) => this.toStep(graph, id, index + 1)),
      parallelGroups,
      readyTaskIds: this.sortBy(readiness.readyTaskIds, position),
      blockedTaskIds: this.sortBy(readiness.blockedTaskIds, position),
      criticalPath: {
        taskIds: plan.criticalPath,
        totalDurationHours: plan.projectDurationHours,
        remainingDurationHours: remaining.projectDurationHours,
      },
      timings: plan.timings,
    };
  }

  private toStep(graph: DependencyGraph, id: number, position: number): ExecutionStep {
    const { title, priority, durationHours, status } = graph.getNode(id);
    return { position, taskId: id, title, priority, durationHours, status };
  }

  private sortBy(ids: number[], position: Map<number, number>): number[] {
    return [...ids].sort((a, b) => position.get(a)! - position.get(b)!);
  }

  private computeStats(graph: DependencyGraph): ScheduleStats {
    const nodes = graph.getNodes();
    const count = (status: TaskStatus) => nodes.filter((n) => n.status === status).length;
    const done = count(TaskStatus.DONE);
    return {
      taskCount: nodes.length,
      dependencyCount: graph.edgeCount,
      todo: count(TaskStatus.TODO),
      inProgress: count(TaskStatus.IN_PROGRESS),
      done,
      completionPercent: nodes.length === 0 ? 0 : Math.round((done / nodes.length) * 100),
      sequentialDurationHours: Math.round(nodes.reduce((sum, n) => sum + n.durationHours, 0) * 100) / 100,
    };
  }
}
