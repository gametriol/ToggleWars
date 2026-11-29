import { useQuery } from '@tanstack/react-query';
import { getEnvironments } from '../api/flagsmith';

export function useEnvironments() {
  return useQuery({
    queryKey: ['environments'],
    queryFn: getEnvironments,
  });
}
