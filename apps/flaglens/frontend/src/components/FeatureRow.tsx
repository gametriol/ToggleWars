import ToggleSwitch from './ToggleSwitch';
import Badge from './Badge';
import type { FeatureState } from '../types/flagsmith';

interface FeatureRowProps {
  featureState: FeatureState;
  onToggle: (featureState: FeatureState) => void;
  onSelect: (featureState: FeatureState) => void;
  isSelected: boolean;
}

export default function FeatureRow({ featureState, onToggle, onSelect, isSelected }: FeatureRowProps) {
  const { feature, enabled, feature_state_value } = featureState;

  const typeBadgeVariant = feature.type === 'MULTIVARIATE' ? 'violet' : 'indigo';

  const displayValue =
    feature_state_value === null || feature_state_value === undefined
      ? '—'
      : String(feature_state_value);

  return (
    <tr
      onClick={() => onSelect(featureState)}
      className={`cursor-pointer border-b border-slate-700/50 transition-colors hover:bg-slate-800/60 ${
        isSelected ? 'bg-indigo-500/10' : ''
      }`}
    >
      <td className="px-4 py-3">
        <div className="flex flex-col">
          <span className="text-sm font-medium text-slate-100">{feature.name}</span>
          {feature.description && (
            <span className="mt-0.5 text-xs text-slate-500 line-clamp-1">
              {feature.description}
            </span>
          )}
        </div>
      </td>
      <td className="px-4 py-3">
        <ToggleSwitch enabled={enabled} onChange={() => onToggle(featureState)} />
      </td>
      <td className="px-4 py-3">
        <span className="text-sm text-slate-400 font-mono truncate max-w-[200px] inline-block">
          {displayValue}
        </span>
      </td>
      <td className="px-4 py-3">
        <Badge variant={typeBadgeVariant}>{feature.type}</Badge>
      </td>
    </tr>
  );
}
