import { useQuery } from '@tanstack/react-query';
import { useAiAccess } from '@/features/auth';
import { useMobility } from '@/features/mobility';
import { tipsService } from '../services/tips.service';

export const TIPS_QUERY_KEY = 'tips';

export function useDestinationTips() {
  const aiAccess = useAiAccess();
  const { data: mobility } = useMobility();
  const destinationId = mobility?.destinationId;
  return useQuery({
    queryKey: [TIPS_QUERY_KEY, destinationId, aiAccess],
    queryFn: () => tipsService.getTips(destinationId!),
    enabled: !!destinationId,
    staleTime: 1000 * 60 * 60,
  });
}
