import { DependencyCandidate, DependencyRule } from './DependencyRule';
import {
  CycleRule,
  DuplicateDependencyRule,
  SameProjectRule,
  SelfDependencyRule,
  StatusConsistencyRule,
} from './rules';

/**
 * Bağımlılık doğrulama zincirini kuran sınıf.
 * Sıralama bilinçlidir: ucuz ve basit kontroller önce, graf taraması
 * gerektiren döngü kontrolü en sonda çalışır.
 */
export class DependencyValidationChain {
  private readonly head: DependencyRule;

  constructor(rules: DependencyRule[] = DependencyValidationChain.defaultRules()) {
    if (rules.length === 0) throw new Error('Doğrulama zinciri en az bir kural içermelidir.');
    this.head = rules[0];
    rules.reduce((previous, current) => previous.setNext(current));
  }

  static defaultRules(): DependencyRule[] {
    return [
      new SelfDependencyRule(),
      new SameProjectRule(),
      new DuplicateDependencyRule(),
      new StatusConsistencyRule(),
      new CycleRule(),
    ];
  }

  validate(candidate: DependencyCandidate): void {
    this.head.validate(candidate);
  }
}
