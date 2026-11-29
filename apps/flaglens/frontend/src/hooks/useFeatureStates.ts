import { useQuery } from '@tanstack/react-query';
import { getFeatureStates } from '../api/flagsmith';

export function useFeatureStates(envKey: string | null) {
  return useQuery({
    queryKey: ['featureStates', envKey],
    queryFn: () => getFeatureStates(envKey!),
    enabled: !!envKey,
    refetchInterval: 30000,
  });
}
