import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import ProjectSelector from '../components/ProjectSelector';
import EnvironmentSelector from '../components/EnvironmentSelector';
import FeatureTable from '../components/FeatureTable';
import FlagDetailPanel from '../components/FlagDetailPanel';
import LoadingSpinner from '../components/LoadingSpinner';
import EmptyState from '../components/EmptyState';
import { useProjects } from '../hooks/useProjects';
import { useEnvironments } from '../hooks/useEnvironments';
import { useFeatureStates } from '../hooks/useFeatureStates';
import { updateFeatureState } from '../api/flagsmith';
import type { FeatureState } from '../types/flagsmith';
import { Layers } from 'lucide-react';

export default function FlagsPage() {
  const queryClient = useQueryClient();
  const { data: projects } = useProjects();
  const { data: environments } = useEnvironments();

  const [selectedProject, setSelectedProject] = useState<number | null>(null);
  const [selectedEnvKey, setSelectedEnvKey] = useState<string | null>(null);
  const [selectedFlag, setSelectedFlag] = useState<FeatureState | null>(null);

  const projectId = selectedProject ?? projects?.[0]?.id ?? null;
  const projectEnvs = environments?.filter((e) => !projectId || e.project === projectId) || [];
  const envKey = selectedEnvKey || projectEnvs[0]?.api_key || null;

  const { data: featureStates, isLoading: loadingFlags } = useFeatureStates(envKey);

  const mutation = useMutation({
    mutationFn: (params: {
      envKey: string;
      featureStateId: number;
      data: { enabled?: boolean; feature_state_value?: string | number | boolean | null };
    }) => updateFeatureState(params.envKey, params.featureStateId, params.data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['featureStates', envKey] });
      setSelectedFlag(null);
    },
  });

  const handleToggle = (fs: FeatureState) => {
    if (!envKey) return;
    mutation.mutate({
      envKey,
      featureStateId: fs.id,
      data: { enabled: !fs.enabled },
    });
  };

  const handleSave = (data: {
    enabled: boolean;
    feature_state_value: string | number | boolean | null;
  }) => {
    if (!envKey || !selectedFlag) return;
    mutation.mutate({
      envKey,
      featureStateId: selectedFlag.id,
      data,
    });
  };

  return (
    <div className="space-y-5">
      {/* Selectors */}
      <div className="flex flex-wrap items-center gap-4">
        <ProjectSelector
          selectedProjectId={projectId}
          onChange={(id) => {
            setSelectedProject(id);
            setSelectedEnvKey(null);
          }}
        />
      </div>

      {projectEnvs.length > 0 && (
        <EnvironmentSelector
          environments={projectEnvs}
          selectedEnvKey={envKey}
          onChange={setSelectedEnvKey}
        />
      )}

      {/* Flag table */}
      {loadingFlags ? (
        <div className="flex h-48 items-center justify-center">
          <LoadingSpinner />
        </div>
      ) : !envKey ? (
        <EmptyState
          icon={<Layers className="h-12 w-12" />}
          title="No environment selected"
          description="Select a project and environment to view feature flags."
        />
      ) : (
        <FeatureTable
          featureStates={featureStates || []}
          onToggle={handleToggle}
          onSelect={setSelectedFlag}
          selectedId={selectedFlag?.id || null}
        />
      )}

      {/* Detail panel */}
      {selectedFlag && envKey && (
        <FlagDetailPanel
          featureState={selectedFlag}
          onClose={() => setSelectedFlag(null)}
          onSave={handleSave}
          isSaving={mutation.isPending}
        />
      )}
    </div>
  );
}
