import { useQuery } from '@tanstack/react-query';
import { useAiAccess } from '@/features/auth';
import { useMobility } from '@/features/mobility';
import { jourjService } from '../services/jourj.service';

export const JOURJ_QUERY_KEY = 'departure-plan';

export function useJourJ() {
  const premium = useAiAccess();
  const { data: mobility, isLoading: isMobilityLoading } = useMobility();
  const mobilityId = mobility?.id;
  const query = useQuery({
    queryKey: [JOURJ_QUERY_KEY, mobilityId],
    queryFn: () => jourjService.getDeparturePlan(mobilityId!),
    enabled: !!mobilityId && premium,
    staleTime: 1000 * 60 * 60,
    refetchOnWindowFocus: 'always',
  });
  return { ...query, mobility, premium, isLoading: isMobilityLoading || query.isLoading };
}
