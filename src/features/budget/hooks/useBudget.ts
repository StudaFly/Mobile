import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useMobility } from '@/features/mobility';
import { budgetService } from '../services/budget.service';
import type { BudgetLifestyle } from '../types/budget.types';

export const BUDGET_QUERY_KEY = 'budget';

export function useBudget(lifestyle: BudgetLifestyle = 'standard') {
  const { data: mobility, isLoading: isMobilityLoading } = useMobility();
  const destinationId = mobility?.destinationId;
  const query = useQuery({
    queryKey: [BUDGET_QUERY_KEY, destinationId, lifestyle],
    queryFn: () => budgetService.getBudget(destinationId!, lifestyle),
    enabled: !!destinationId,
    placeholderData: keepPreviousData,
  });
  return { ...query, mobility, isLoading: isMobilityLoading || query.isLoading };
}
