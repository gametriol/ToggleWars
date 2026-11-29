import { useState, useEffect } from 'react';
import { X } from 'lucide-react';
import ToggleSwitch from './ToggleSwitch';
import type { FeatureState } from '../types/flagsmith';

interface FlagDetailPanelProps {
  featureState: FeatureState;
  onClose: () => void;
  onSave: (data: { enabled: boolean; feature_state_value: string | number | boolean | null }) => void;
  isSaving: boolean;
}

export default function FlagDetailPanel({ featureState, onClose, onSave, isSaving }: FlagDetailPanelProps) {
  const [enabled, setEnabled] = useState(featureState.enabled);
  const [value, setValue] = useState(
    featureState.feature_state_value !== null && featureState.feature_state_value !== undefined
      ? String(featureState.feature_state_value)
      : ''
  );

  useEffect(() => {
    setEnabled(featureState.enabled);
    setValue(
      featureState.feature_state_value !== null && featureState.feature_state_value !== undefined
        ? String(featureState.feature_state_value)
        : ''
    );
  }, [featureState]);

  const handleSave = () => {
    onSave({
      enabled,
      feature_state_value: value || null,
    });
  };

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 z-40 bg-black/50 backdrop-blur-sm"
        onClick={onClose}
      />

      {/* Panel */}
      <div className="fixed right-0 top-0 z-50 flex h-full w-full max-w-md flex-col border-l border-slate-700 bg-slate-900 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-700 px-6 py-4">
          <h2 className="text-lg font-semibold text-slate-100">Flag Details</h2>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-800 hover:text-slate-200"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-6 overflow-y-auto p-6">
          {/* Name */}
          <div>
            <label className="block text-sm font-medium text-slate-400">Name</label>
            <div className="mt-1 rounded-lg border border-slate-700 bg-slate-800/50 px-3 py-2 text-sm text-slate-300">
              {featureState.feature.name}
            </div>
          </div>

          {/* Description */}
          <div>
            <label className="block text-sm font-medium text-slate-400">Description</label>
            <div className="mt-1 rounded-lg border border-slate-700 bg-slate-800/50 px-3 py-2 text-sm text-slate-400">
              {featureState.feature.description || 'No description'}
            </div>
          </div>

          {/* Type */}
          <div>
            <label className="block text-sm font-medium text-slate-400">Type</label>
            <div className="mt-1 text-sm text-slate-300">{featureState.feature.type}</div>
          </div>

          {/* Enabled */}
          <div>
            <label className="block text-sm font-medium text-slate-400 mb-2">Enabled</label>
            <div className="flex items-center gap-3">
              <ToggleSwitch enabled={enabled} onChange={() => setEnabled(!enabled)} />
              <span className="text-sm text-slate-300">
                {enabled ? 'Enabled' : 'Disabled'}
              </span>
            </div>
          </div>

          {/* Value */}
          <div>
            <label htmlFor="flag-value" className="block text-sm font-medium text-slate-400">
              Value
            </label>
            <input
              id="flag-value"
              type="text"
              value={value}
              onChange={(e) => setValue(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-slate-100 outline-none transition-colors focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500"
              placeholder="Enter value..."
            />
          </div>

          {/* Timestamps */}
          <div className="space-y-2 border-t border-slate-700 pt-4">
            <div className="flex justify-between text-xs text-slate-500">
              <span>Created</span>
              <span>{new Date(featureState.created_at).toLocaleString()}</span>
            </div>
            <div className="flex justify-between text-xs text-slate-500">
              <span>Updated</span>
              <span>{new Date(featureState.updated_at).toLocaleString()}</span>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="border-t border-slate-700 px-6 py-4">
          <div className="flex gap-3">
            <button
              onClick={onClose}
              className="flex-1 rounded-lg border border-slate-600 px-4 py-2 text-sm font-medium text-slate-300 transition-colors hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              onClick={handleSave}
              disabled={isSaving}
              className="flex-1 rounded-lg bg-indigo-500 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-indigo-600 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isSaving ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </div>
      </div>
    </>
  );
}
