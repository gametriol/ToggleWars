import { History, User } from 'lucide-react';
import type { AuditLog as AuditLogType } from '../types/flagsmith';

interface AuditLogProps {
  logs: AuditLogType[];
}

export default function AuditLog({ logs }: AuditLogProps) {
  if (logs.length === 0) {
    return (
      <div className="rounded-lg border border-slate-700 bg-slate-800 p-8 text-center">
        <History className="mx-auto mb-3 h-12 w-12 text-slate-600" />
        <p className="text-slate-400">No audit log entries yet.</p>
      </div>
    );
  }

  return (
    <div className="space-y-1">
      {logs.map((log, index) => (
        <div
          key={log.id}
          className="group relative flex gap-4 rounded-lg border border-slate-700/50 bg-slate-800/50 p-4 transition-colors hover:bg-slate-800"
        >
          {/* Timeline dot */}
          <div className="flex flex-col items-center">
            <div className="mt-1 h-3 w-3 rounded-full bg-indigo-500 ring-4 ring-slate-900" />
            {index < logs.length - 1 && (
              <div className="mt-1 w-px flex-1 bg-slate-700" />
            )}
          </div>

          {/* Content */}
          <div className="flex-1 min-w-0">
            <p className="text-sm text-slate-200">{log.log}</p>

            <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-slate-500">
              <span>{new Date(log.created_date).toLocaleString()}</span>

              {log.author && (
                <span className="flex items-center gap-1">
                  <User className="h-3 w-3" />
                  {log.author.first_name
                    ? `${log.author.first_name} ${log.author.last_name}`
                    : log.author.email}
                </span>
              )}

              {log.environment && (
                <span className="rounded bg-slate-700 px-1.5 py-0.5">
                  {log.environment.name}
                </span>
              )}

              {log.related_object_type && (
                <span className="text-slate-600">
                  {log.related_object_type}
                </span>
              )}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
