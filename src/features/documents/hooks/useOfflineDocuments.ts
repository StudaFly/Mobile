import { useCallback, useState, useSyncExternalStore } from 'react';
import { offlineStore } from '../services/offlineStore';
import type { UserDocument } from '../types/document.types';

/** The documents kept on this phone, and the switch "available offline" (US-22). */
export function useOfflineDocuments() {
  const entries = useSyncExternalStore(offlineStore.subscribe, offlineStore.getEntries, offlineStore.getEntries);
  const [saving, setSaving] = useState<ReadonlySet<string>>(new Set());

  const makeAvailable = useCallback(async (document: UserDocument) => {
    setSaving((s) => new Set(s).add(document.id));
    try {
      await offlineStore.save(document);
    } finally {
      setSaving((s) => {
        const next = new Set(s);
        next.delete(document.id);
        return next;
      });
    }
  }, []);

  const documents = Object.values(entries).map((e) => e.document);

  return {
    entries,
    documents,
    count: documents.length,
    totalBytes: documents.reduce((n, d) => n + d.sizeBytes, 0),
    isAvailable: (documentId: string) => documentId in entries,
    isSaving: (documentId: string) => saving.has(documentId),
    makeAvailable,
    remove: (documentId: string) => offlineStore.remove(documentId),
    removeAll: () => Object.keys(entries).forEach((id) => offlineStore.remove(id)),
  };
}
