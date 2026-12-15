import { useCallback, useEffect, useRef, useState } from 'react';
import { dependencyApi, projectApi, scheduleApi, taskApi } from '../api/endpoints';
import { Activity, Dependency, Member, Project, ProjectAccess, Schedule, StrategyType, Task } from '../api/types';

export interface ProjectData {
  project: Project;
  access: ProjectAccess;
  tasks: Task[];
  dependencies: Dependency[];
  members: Member[];
  activities: Activity[];
  schedule: Schedule;
}

/**
 * Proje sayfasının tüm verisini tek yerde yükler (Container/Presentational
 * ayrımı: bileşenler veri çekmez, yalnızca prop alır).
 * `reload` gerçek zamanlı olaylarda ve kullanıcı işlemlerinden sonra çağrılır.
 */
export function useProjectData(projectId: number, strategy: StrategyType) {
  const [data, setData] = useState<ProjectData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const requestId = useRef(0);

  const reload = useCallback(async () => {
    const current = ++requestId.current;
    try {
      const [{ project, access }, tasks, dependencies, members, activities, schedule] = await Promise.all([
        projectApi.get(projectId),
        taskApi.list(projectId),
        dependencyApi.list(projectId),
        projectApi.members(projectId),
        projectApi.activity(projectId),
        scheduleApi.analyze(projectId, strategy),
      ]);
      // Yalnızca en son isteğin sonucu uygulanır (yarış durumuna karşı).
      if (current === requestId.current) {
        setData({ project, access, tasks, dependencies, members, activities, schedule });
        setError(null);
      }
    } catch (e) {
      if (current === requestId.current) setError(e instanceof Error ? e.message : 'Veriler yüklenemedi.');
    }
  }, [projectId, strategy]);

  useEffect(() => {
    void reload();
  }, [reload]);

  return { data, error, reload };
}
