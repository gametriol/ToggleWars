import { useQuery } from '@tanstack/react-query';
import { getAuditLogs } from '../api/flagsmith';

export function useAuditLogs(projectId: number | null) {
  return useQuery({
    queryKey: ['auditLogs', projectId],
    queryFn: () => getAuditLogs(projectId!),
    enabled: !!projectId,
  });
}
