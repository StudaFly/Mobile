import { useMutation, useQueryClient } from '@tanstack/react-query';
import { PROGRESS_QUERY_KEY } from '@/features/mobility';
import { checklistService } from '../services/checklist.service';
import { CHECKLIST_QUERY_KEY } from './useChecklist';

const TIMELINE_QUERY_KEY = 'timeline';

export function useAiChecklistUpgrade(mobilityId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => checklistService.upgradeToAi(mobilityId),
    onSuccess: (result) => {
      if (result.status === 'unavailable') return;
      [CHECKLIST_QUERY_KEY, TIMELINE_QUERY_KEY, PROGRESS_QUERY_KEY].forEach((key) =>
        queryClient.invalidateQueries({ queryKey: [key, mobilityId] }),
      );
    },
  });
}
