import { useLocation } from 'react-router-dom';
import ConnectionStatus from './ConnectionStatus';

const pageTitles: Record<string, string> = {
  '/': 'Dashboard',
  '/flags': 'Feature Flags',
  '/comparison': 'Environment Comparison',
  '/audit': 'Audit Log',
};

export default function Header() {
  const location = useLocation();
  const title = pageTitles[location.pathname] || 'FlagLens';

  return (
    <header className="flex h-16 items-center justify-between border-b border-slate-800 bg-slate-900 px-6">
      <h1 className="text-lg font-semibold text-slate-100">{title}</h1>
      <ConnectionStatus />
    </header>
  );
}
