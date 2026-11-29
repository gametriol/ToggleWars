import { useHealth } from '../hooks/useHealth';

export default function ConnectionStatus() {
  const { data, isError } = useHealth();

  const isConnected = !!data && !isError;

  return (
    <div className="flex items-center gap-2 text-sm">
      <span
        className={`inline-block h-2.5 w-2.5 rounded-full ${
          isConnected ? 'bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.5)]' : 'bg-red-400 shadow-[0_0_6px_rgba(248,113,113,0.5)]'
        }`}
      />
      <span className={isConnected ? 'text-slate-300' : 'text-red-400'}>
        {isConnected ? 'Connected' : 'Disconnected'}
      </span>
    </div>
  );
}
