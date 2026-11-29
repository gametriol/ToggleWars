import { useProjects } from '../hooks/useProjects';
import LoadingSpinner from './LoadingSpinner';

interface ProjectSelectorProps {
  selectedProjectId: number | null;
  onChange: (projectId: number) => void;
}

export default function ProjectSelector({ selectedProjectId, onChange }: ProjectSelectorProps) {
  const { data: projects, isLoading } = useProjects();

  if (isLoading) {
    return <LoadingSpinner size="sm" />;
  }

  return (
    <div className="flex items-center gap-3">
      <label htmlFor="project-select" className="text-sm font-medium text-slate-400">
        Project
      </label>
      <select
        id="project-select"
        value={selectedProjectId ?? ''}
        onChange={(e) => onChange(Number(e.target.value))}
        className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-slate-100 outline-none transition-colors focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500"
      >
        <option value="" disabled>
          Select a project
        </option>
        {projects?.map((project) => (
          <option key={project.id} value={project.id}>
            {project.name}
          </option>
        ))}
      </select>
    </div>
  );
}
