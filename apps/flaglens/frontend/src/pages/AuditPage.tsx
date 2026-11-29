import { useState } from 'react';
import ProjectSelector from '../components/ProjectSelector';
import AuditLog from '../components/AuditLog';
import LoadingSpinner from '../components/LoadingSpinner';
import { useProjects } from '../hooks/useProjects';
import { useAuditLogs } from '../hooks/useAuditLogs';

export default function AuditPage() {
  const { data: projects } = useProjects();
  const [selectedProject, setSelectedProject] = useState<number | null>(null);
  const projectId = selectedProject ?? projects?.[0]?.id ?? null;
  const { data: auditLogs, isLoading: loadingLogs } = useAuditLogs(projectId);

  return (
    <div className="space-y-6">
      <ProjectSelector
        selectedProjectId={projectId}
        onChange={setSelectedProject}
      />

      {loadingLogs ? (
        <div className="flex h-48 items-center justify-center">
          <LoadingSpinner />
        </div>
      ) : (
        <AuditLog logs={auditLogs || []} />
      )}
    </div>
  );
}
