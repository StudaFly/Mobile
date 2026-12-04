import { useQuery } from '@tanstack/react-query';
import { useMobility } from '@/features/mobility';
import { jourjService } from '../services/jourj.service';

export const JOURJ_QUERY_KEY = 'departure-plan';

export function useJourJ() {
  const { data: mobility, isLoading: isMobilityLoading } = useMobility();
  const mobilityId = mobility?.id;
  const query = useQuery({
    queryKey: [JOURJ_QUERY_KEY, mobilityId],
    queryFn: () => jourjService.getDeparturePlan(mobilityId!),
    enabled: !!mobilityId,
    staleTime: 1000 * 60 * 60,
  });
  return { ...query, mobility, isLoading: isMobilityLoading || query.isLoading };
}
