import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useMobilityStore } from '@/features/mobility';
import { documentsService } from '../services/documents.service';
import { groupByCategory } from '../utils/format';

export const DOCUMENTS_QUERY_KEY = 'documents';
export const DOCUMENT_USAGE_QUERY_KEY = ['documents', 'usage'] as const;

/** The documents of the active mobility, grouped by category and filtered by a local search. */
export function useDocuments(query = '') {
  const mobilityId = useMobilityStore((s) => s.activeMobilityId);
  const result = useQuery({
    queryKey: [DOCUMENTS_QUERY_KEY, 'list', mobilityId],
    queryFn: () => documentsService.list(mobilityId!),
    enabled: !!mobilityId,
  });
  const documents = useMemo(() => result.data ?? [], [result.data]);
  const sections = useMemo(() => groupByCategory(documents, query), [documents, query]);

  return { ...result, mobilityId, documents, sections };
}

export function useDocument(documentId: string) {
  return useQuery({
    queryKey: [DOCUMENTS_QUERY_KEY, 'detail', documentId],
    queryFn: () => documentsService.get(documentId),
  });
}

export function useDocumentUsage() {
  return useQuery({ queryKey: DOCUMENT_USAGE_QUERY_KEY, queryFn: () => documentsService.usage() });
}
