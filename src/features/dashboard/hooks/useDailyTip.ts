import { useQuery } from '@tanstack/react-query';
import { useMobilityStore } from '@/features/mobility';
import { dailyTipService } from '../services/dailyTip.service';

export const DAILY_TIP_QUERY_KEY = 'daily-tip';

export function useDailyTip() {
  const mobilityId = useMobilityStore((s) => s.activeMobilityId);
  return useQuery({
    queryKey: [DAILY_TIP_QUERY_KEY, mobilityId],
    queryFn: () => dailyTipService.getDailyTip(mobilityId!),
    enabled: !!mobilityId,
    staleTime: 1000 * 60 * 60,
  });
}
