import { useEffect, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useIsOnline } from '@/core/network/network';
import { useMobilityStore } from '@/features/mobility';
import { documentsService } from '../services/documents.service';
import { offlineStore } from '../services/offlineStore';
import type { UserDocument } from '../types/document.types';
import { groupByCategory } from '../utils/format';
import { useOfflineDocuments } from './useOfflineDocuments';

export const DOCUMENTS_QUERY_KEY = 'documents';
export const DOCUMENT_USAGE_QUERY_KEY = ['documents', 'usage'] as const;

/**
 * The documents of the active mobility, grouped by category and filtered by a local search.
 * Without network (and nothing loaded yet), the copies kept on the phone are shown instead.
 */
export function useDocuments(query = '') {
  const mobilityId = useMobilityStore((s) => s.activeMobilityId);
  const isOnline = useIsOnline();
  const offline = useOfflineDocuments();
  const result = useQuery({
    queryKey: [DOCUMENTS_QUERY_KEY, 'list', mobilityId],
    queryFn: () => documentsService.list(mobilityId!),
    enabled: !!mobilityId,
  });

  const offlineDocuments = useMemo(
    () => offline.documents.filter((d) => d.mobilityId === mobilityId),
    [offline.documents, mobilityId],
  );
  // Offline: the copies (even none). Server unreachable: the copies if any, else the error.
  const showingOfflineCopies =
    !result.data && (!isOnline || (result.isError && offlineDocuments.length > 0));
  const documents: UserDocument[] = useMemo(
    () => (showingOfflineCopies ? offlineDocuments : (result.data ?? [])),
    [showingOfflineCopies, offlineDocuments, result.data],
  );
  const sections = useMemo(() => groupByCategory(documents, query), [documents, query]);

  // Each fresh list from the server refreshes the copies kept on the phone.
  const { data, dataUpdatedAt } = result;
  useEffect(() => {
    if (data && mobilityId) void offlineStore.sync(mobilityId, data).catch(() => undefined);
  }, [data, dataUpdatedAt, mobilityId]);

  return {
    ...result,
    isLoading: result.isLoading && !showingOfflineCopies,
    isError: result.isError && !showingOfflineCopies,
    mobilityId,
    documents,
    sections,
    isOnline,
    showingOfflineCopies,
  };
}

/** A document; offline, its copy kept on the phone. */
export function useDocument(documentId: string) {
  const offline = useOfflineDocuments();
  const isOnline = useIsOnline();
  const result = useQuery({
    queryKey: [DOCUMENTS_QUERY_KEY, 'detail', documentId],
    queryFn: () => documentsService.get(documentId),
  });
  const local = offline.entries[documentId]?.document;
  const fallback = !result.data && !!local && (!isOnline || result.isError || result.fetchStatus === 'paused');

  return {
    ...result,
    data: result.data ?? (fallback ? local : undefined),
    isLoading: result.isLoading && !fallback,
    isError: result.isError && !fallback,
  };
}

export function useDocumentUsage() {
  return useQuery({ queryKey: DOCUMENT_USAGE_QUERY_KEY, queryFn: () => documentsService.usage() });
}
