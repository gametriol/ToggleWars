import { useState, useMemo } from 'react';
import SearchBar from './SearchBar';
import FeatureRow from './FeatureRow';
import EmptyState from './EmptyState';
import type { FeatureState } from '../types/flagsmith';
import { Flag } from 'lucide-react';

interface FeatureTableProps {
  featureStates: FeatureState[];
  onToggle: (featureState: FeatureState) => void;
  onSelect: (featureState: FeatureState) => void;
  selectedId: number | null;
}

export default function FeatureTable({
  featureStates,
  onToggle,
  onSelect,
  selectedId,
}: FeatureTableProps) {
  const [search, setSearch] = useState('');

  const filtered = useMemo(() => {
    if (!search.trim()) return featureStates;
    const q = search.toLowerCase();
    return featureStates.filter((fs) => fs.feature.name.toLowerCase().includes(q));
  }, [featureStates, search]);

  return (
    <div className="rounded-lg border border-slate-700 bg-slate-800">
      <div className="border-b border-slate-700 p-4">
        <SearchBar value={search} onChange={setSearch} />
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<Flag className="h-12 w-12" />}
          title="No flags found"
          description={search ? 'Try adjusting your search term.' : 'No feature flags available in this environment.'}
        />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="border-b border-slate-700 text-xs uppercase tracking-wider text-slate-500">
                <th className="px-4 py-3 font-medium">Name</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium">Value</th>
                <th className="px-4 py-3 font-medium">Type</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((fs) => (
                <FeatureRow
                  key={fs.id}
                  featureState={fs}
                  onToggle={onToggle}
                  onSelect={onSelect}
                  isSelected={selectedId === fs.id}
                />
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
