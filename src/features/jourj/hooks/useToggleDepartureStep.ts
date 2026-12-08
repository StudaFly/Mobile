import { useMutation, useQueryClient } from '@tanstack/react-query';
import { jourjService } from '../services/jourj.service';
import type { DeparturePlan } from '../types/jourj.types';
import { JOURJ_QUERY_KEY } from './useJourJ';

interface Toggle {
  stepId: string;
  checked: boolean;
}

export function useToggleDepartureStep(mobilityId: string | undefined) {
  const queryClient = useQueryClient();
  const planKey = [JOURJ_QUERY_KEY, mobilityId];

  return useMutation({
    mutationFn: ({ stepId, checked }: Toggle) => jourjService.setStepChecked(mobilityId!, stepId, checked),
    onMutate: async ({ stepId, checked }: Toggle) => {
      await queryClient.cancelQueries({ queryKey: planKey });
      const previous = queryClient.getQueryData<DeparturePlan>(planKey);
      queryClient.setQueryData<DeparturePlan>(planKey, (plan) =>
        plan && { ...plan, steps: plan.steps.map((step) => (step.id === stepId ? { ...step, checked } : step)) },
      );
      return { previous };
    },
    onError: (_err, _toggle, context) => {
      queryClient.setQueryData(planKey, context?.previous);
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: planKey }),
  });
}
