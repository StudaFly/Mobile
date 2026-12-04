import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { PROGRESS_QUERY_KEY } from '@/features/mobility';
import { documentsService } from '../services/documents.service';
import { offlineStore } from '../services/offlineStore';
import type { UpdateDocumentPayload, UploadDocumentPayload, UserDocument } from '../types/document.types';
import { DOCUMENTS_QUERY_KEY } from './useDocuments';

/** Owned by the checklist feature: invalidated by key only, never imported (no cycle). */
const CHECKLIST_QUERY_KEY = 'checklist';

interface UploadVariables extends UploadDocumentPayload {
  mobilityId: string;
  /** The linked task is marked as done once the document is stored. */
  completeTask?: boolean;
  /** Also keep an encrypted copy on the phone (downloaded back: the server cleans images). */
  keepOffline?: boolean;
}

export function useDocumentMutations() {
  const queryClient = useQueryClient();
  const [uploadProgress, setUploadProgress] = useState(0);

  const refreshDocuments = () => queryClient.invalidateQueries({ queryKey: [DOCUMENTS_QUERY_KEY] });
  const refreshTasks = () => {
    void queryClient.invalidateQueries({ queryKey: [CHECKLIST_QUERY_KEY] });
    void queryClient.invalidateQueries({ queryKey: [PROGRESS_QUERY_KEY] });
  };

  const upload = useMutation({
    mutationFn: async ({ mobilityId, completeTask, keepOffline, ...payload }: UploadVariables) => {
      setUploadProgress(0);
      const document = await documentsService.upload(mobilityId, payload, setUploadProgress);
      // The document is stored even if the task update fails: the error is not raised.
      if (completeTask && payload.checklistTaskId) {
        await documentsService.completeTask(payload.checklistTaskId).catch(() => undefined);
      }
      // Same: the switch on the document screen shows it was not kept, and can retry.
      if (keepOffline) await offlineStore.save(document).catch(() => undefined);
      return document;
    },
    onSuccess: (_document, variables) => {
      void refreshDocuments();
      if (variables.checklistTaskId) refreshTasks();
    },
  });

  const update = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: UpdateDocumentPayload }) =>
      documentsService.update(id, payload),
    onSuccess: (document: UserDocument) => {
      offlineStore.updateMetadata(document);
      queryClient.setQueryData([DOCUMENTS_QUERY_KEY, 'detail', document.id], document);
      void refreshDocuments();
    },
  });

  const remove = useMutation({
    mutationFn: (document: UserDocument) => documentsService.remove(document.id),
    onSuccess: (_void, document) => {
      offlineStore.remove(document.id);
      queryClient.removeQueries({ queryKey: [DOCUMENTS_QUERY_KEY, 'detail', document.id] });
      void refreshDocuments();
      if (document.checklistTaskId) refreshTasks();
    },
  });

  return { upload, update, remove, uploadProgress };
}
