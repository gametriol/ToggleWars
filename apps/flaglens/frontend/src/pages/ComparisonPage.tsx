import { useState } from 'react';
import ProjectSelector from '../components/ProjectSelector';
import EnvironmentComparison from '../components/EnvironmentComparison';
import LoadingSpinner from '../components/LoadingSpinner';
import EmptyState from '../components/EmptyState';
import { useProjects } from '../hooks/useProjects';
import { useEnvironments } from '../hooks/useEnvironments';
import { useQuery } from '@tanstack/react-query';
import { compareEnvironments } from '../api/flagsmith';
import { GitCompareArrows, CheckCircle } from 'lucide-react';

export default function ComparisonPage() {
  const { data: projects } = useProjects();
  const { data: environments } = useEnvironments();

  const [selectedProject, setSelectedProject] = useState<number | null>(null);
  const [selectedEnvKeys, setSelectedEnvKeys] = useState<string[]>([]);
  const [triggerCompare, setTriggerCompare] = useState(false);

  const projectId = selectedProject ?? projects?.[0]?.id ?? null;
  const projectEnvs = environments?.filter((e) => !projectId || e.project === projectId) || [];

  const {
    data: compareData,
    isLoading: comparing,
    isFetched,
  } = useQuery({
    queryKey: ['compare', selectedEnvKeys],
    queryFn: () => compareEnvironments(selectedEnvKeys),
    enabled: triggerCompare && selectedEnvKeys.length >= 2,
  });

  const toggleEnvKey = (key: string) => {
    setTriggerCompare(false);
    setSelectedEnvKeys((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  };

  const handleCompare = () => {
    if (selectedEnvKeys.length >= 2) {
      setTriggerCompare(true);
    }
  };

  return (
    <div className="space-y-6">
      {/* Project selector */}
      <ProjectSelector
        selectedProjectId={projectId}
        onChange={(id) => {
          setSelectedProject(id);
          setSelectedEnvKeys([]);
          setTriggerCompare(false);
        }}
      />

      {/* Environment selection */}
      <div className="rounded-lg border border-slate-700 bg-slate-800 p-5">
        <h3 className="mb-3 text-sm font-medium text-slate-300">
          Select environments to compare (at least 2)
        </h3>
        <div className="flex flex-wrap gap-3">
          {projectEnvs.map((env) => {
            const isSelected = selectedEnvKeys.includes(env.api_key);
            return (
              <button
                key={env.api_key}
                onClick={() => toggleEnvKey(env.api_key)}
                className={`flex items-center gap-2 rounded-lg border px-4 py-2 text-sm font-medium transition-colors ${
                  isSelected
                    ? 'border-indigo-500 bg-indigo-500/15 text-indigo-400'
                    : 'border-slate-600 text-slate-400 hover:border-slate-500 hover:text-slate-300'
                }`}
              >
                {isSelected && <CheckCircle className="h-4 w-4" />}
                {env.name}
              </button>
            );
          })}
        </div>

        <button
          onClick={handleCompare}
          disabled={selectedEnvKeys.length < 2}
          className="mt-4 rounded-lg bg-indigo-500 px-5 py-2 text-sm font-medium text-white transition-colors hover:bg-indigo-600 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <span className="flex items-center gap-2">
            <GitCompareArrows className="h-4 w-4" />
            Compare Environments
          </span>
        </button>
      </div>

      {/* Results */}
      {comparing && (
        <div className="flex h-48 items-center justify-center">
          <LoadingSpinner />
        </div>
      )}

      {isFetched && compareData && (
        <EnvironmentComparison
          data={compareData}
          envKeys={selectedEnvKeys}
          environments={projectEnvs}
        />
      )}

      {!triggerCompare && selectedEnvKeys.length < 2 && (
        <EmptyState
          icon={<GitCompareArrows className="h-12 w-12" />}
          title="Select environments"
          description="Choose at least two environments to compare their feature flag configurations."
        />
      )}
    </div>
  );
}
