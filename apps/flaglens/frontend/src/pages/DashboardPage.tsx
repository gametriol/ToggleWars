import { useState } from 'react';
import { Flag, ToggleRight, Layers, Activity } from 'lucide-react';
import ProjectSelector from '../components/ProjectSelector';
import EnvironmentSelector from '../components/EnvironmentSelector';
import AuditLog from '../components/AuditLog';
import LoadingSpinner from '../components/LoadingSpinner';
import { useProjects } from '../hooks/useProjects';
import { useEnvironments } from '../hooks/useEnvironments';
import { useFeatureStates } from '../hooks/useFeatureStates';
import { useAuditLogs } from '../hooks/useAuditLogs';

export default function DashboardPage() {
  const { data: projects } = useProjects();
  const { data: environments, isLoading: loadingEnvs } = useEnvironments();
  const [selectedProject, setSelectedProject] = useState<number | null>(null);
  const [selectedEnvKey, setSelectedEnvKey] = useState<string | null>(null);

  const projectId = selectedProject ?? projects?.[0]?.id ?? null;
  const projectEnvs = environments?.filter((e) => !projectId || e.project === projectId) || [];
  const envKey = selectedEnvKey || projectEnvs[0]?.api_key || null;

  const { data: featureStates } = useFeatureStates(envKey);
  const { data: auditLogs } = useAuditLogs(projectId);

  if (loadingEnvs) {
    return (
      <div className="flex h-64 items-center justify-center">
        <LoadingSpinner />
      </div>
    );
  }

  const totalFlags = featureStates?.length || 0;
  const enabledFlags = featureStates?.filter((f) => f.enabled).length || 0;
  const disabledFlags = totalFlags - enabledFlags;
  const envCount = projectEnvs.length;

  const stats = [
    { label: 'Total Flags', value: totalFlags, icon: Flag, color: 'text-indigo-400', bg: 'bg-indigo-500/10' },
    { label: 'Enabled', value: enabledFlags, icon: ToggleRight, color: 'text-emerald-400', bg: 'bg-emerald-500/10' },
    { label: 'Disabled', value: disabledFlags, icon: ToggleRight, color: 'text-rose-400', bg: 'bg-rose-500/10' },
    { label: 'Environments', value: envCount, icon: Layers, color: 'text-amber-400', bg: 'bg-amber-500/10' },
  ];

  return (
    <div className="space-y-6">
      {/* Project selector */}
      <div className="flex items-center gap-4">
        <ProjectSelector
          selectedProjectId={projectId}
          onChange={(id) => {
            setSelectedProject(id);
            setSelectedEnvKey(null);
          }}
        />
        {projectEnvs.length > 0 && (
          <EnvironmentSelector
            environments={projectEnvs}
            selectedEnvKey={envKey}
            onChange={setSelectedEnvKey}
          />
        )}
      </div>

      {/* Stats cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((stat) => (
          <div
            key={stat.label}
            className="rounded-lg border border-slate-700 bg-slate-800 p-5"
          >
            <div className="flex items-center gap-3">
              <div className={`rounded-lg p-2.5 ${stat.bg}`}>
                <stat.icon className={`h-5 w-5 ${stat.color}`} />
              </div>
              <div>
                <p className="text-2xl font-bold text-slate-100">{stat.value}</p>
                <p className="text-sm text-slate-400">{stat.label}</p>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Recent Activity */}
      <div>
        <div className="mb-3 flex items-center gap-2">
          <Activity className="h-4 w-4 text-slate-400" />
          <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-400">
            Recent Activity
          </h2>
        </div>
        <AuditLog logs={(auditLogs || []).slice(0, 5)} />
      </div>
    </div>
  );
}
