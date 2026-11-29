import type { Environment } from '../types/flagsmith';

interface EnvironmentSelectorProps {
  environments: Environment[];
  selectedEnvKey: string | null;
  onChange: (envKey: string) => void;
}

export default function EnvironmentSelector({
  environments,
  selectedEnvKey,
  onChange,
}: EnvironmentSelectorProps) {
  return (
    <div className="flex items-center gap-2">
      {environments.map((env) => (
        <button
          key={env.api_key}
          onClick={() => onChange(env.api_key)}
          className={`rounded-lg px-4 py-2 text-sm font-medium transition-colors ${
            selectedEnvKey === env.api_key
              ? 'bg-indigo-500 text-white shadow-lg shadow-indigo-500/20'
              : 'bg-slate-800 text-slate-400 hover:bg-slate-700 hover:text-slate-200'
          }`}
        >
          {env.name}
        </button>
      ))}
    </div>
  );
}
