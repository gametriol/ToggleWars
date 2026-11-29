import { NavLink } from 'react-router-dom';
import { LayoutDashboard, Flag, GitCompareArrows, History, Search } from 'lucide-react';

const navItems = [
  { to: '/', icon: LayoutDashboard, label: 'Dashboard' },
  { to: '/flags', icon: Flag, label: 'Feature Flags' },
  { to: '/comparison', icon: GitCompareArrows, label: 'Comparison' },
  { to: '/audit', icon: History, label: 'Audit Log' },
];

export default function Sidebar() {
  return (
    <aside className="flex w-64 flex-col border-r border-slate-800 bg-slate-950">
      {/* Logo */}
      <div className="flex h-16 items-center gap-2.5 border-b border-slate-800 px-6">
        <Search className="h-6 w-6 text-indigo-400" />
        <span className="text-lg font-bold text-slate-100">FlagLens</span>
      </div>

      {/* Navigation */}
      <nav className="flex-1 space-y-1 p-3">
        {navItems.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.to === '/'}
            className={({ isActive }) =>
              `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                isActive
                  ? 'bg-indigo-500/15 text-indigo-400'
                  : 'text-slate-400 hover:bg-slate-800/60 hover:text-slate-200'
              }`
            }
          >
            <item.icon className="h-4.5 w-4.5" />
            {item.label}
          </NavLink>
        ))}
      </nav>

      {/* Footer */}
      <div className="border-t border-slate-800 px-4 py-3">
        <p className="text-xs text-slate-600">FlagLens v0.1.0</p>
        <p className="text-xs text-slate-600">Toggle Wars Hackathon</p>
      </div>
    </aside>
  );
}
