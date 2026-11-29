import type { CompareResult, Environment } from '../types/flagsmith';
import Badge from './Badge';

interface EnvironmentComparisonProps {
  data: CompareResult[];
  envKeys: string[];
  environments: Environment[];
}

export default function EnvironmentComparison({
  data,
  envKeys,
  environments,
}: EnvironmentComparisonProps) {
  const envNameMap = new Map(environments.map((e) => [e.api_key, e.name]));

  if (data.length === 0) {
    return (
      <div className="rounded-lg border border-slate-700 bg-slate-800 p-8 text-center">
        <p className="text-slate-400">No comparison data available.</p>
      </div>
    );
  }

  return (
    <div className="rounded-lg border border-slate-700 bg-slate-800 overflow-x-auto">
      <table className="w-full text-left text-sm">
        <thead>
          <tr className="border-b border-slate-700 text-xs uppercase tracking-wider text-slate-500">
            <th className="px-4 py-3 font-medium">Feature</th>
            {envKeys.map((key) => (
              <th key={key} className="px-4 py-3 font-medium text-center">
                {envNameMap.get(key) || key}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {data.map((row) => {
            const values = envKeys.map((key) => row.environments[key]);
            const allSame =
              values.length > 1 &&
              values.every(
                (v) =>
                  v &&
                  v.enabled === values[0]?.enabled &&
                  String(v.value) === String(values[0]?.value)
              );

            return (
              <tr key={row.featureId || row.featureName} className="border-b border-slate-700/50">
                <td className="px-4 py-3 font-medium text-slate-200">{row.featureName}</td>
                {envKeys.map((key) => {
                  const env = row.environments[key];
                  if (!env) {
                    return (
                      <td key={key} className="px-4 py-3 text-center text-slate-600">
                        N/A
                      </td>
                    );
                  }

                  const cellBg = allSame
                    ? 'bg-emerald-500/5'
                    : 'bg-amber-500/10';

                  return (
                    <td key={key} className={`px-4 py-3 text-center ${cellBg}`}>
                      <div className="flex flex-col items-center gap-1">
                        <Badge variant={env.enabled ? 'emerald' : 'red'}>
                          {env.enabled ? 'ON' : 'OFF'}
                        </Badge>
                        {env.value !== null && env.value !== undefined && (
                          <span className="text-xs text-slate-400 max-w-[120px] truncate">
                            {String(env.value)}
                          </span>
                        )}
                      </div>
                    </td>
                  );
                })}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
