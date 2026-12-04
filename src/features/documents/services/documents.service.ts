import apiClient from '@/core/api/client';
import { ENDPOINTS } from '@/core/api/endpoints';
import type { ApiResponse, PaginatedResponse } from '@/core/api/types/api.types';
import type {
  DocumentUsage,
  UpdateDocumentPayload,
  UploadDocumentPayload,
  UserDocument,
} from '../types/document.types';

/** Largest page the API accepts: a student's whole space fits in one or two pages. */
const PAGE_SIZE = 200;
const UPLOAD_TIMEOUT_MS = 120_000;

/** React Native's FormData accepts a file descriptor instead of a Blob. */
interface NativeFormFile {
  uri: string;
  name: string;
  type: string;
}

export const documentsService = {
  /** Every document of the mobility (metadata only). */
  async list(mobilityId: string): Promise<UserDocument[]> {
    const documents: UserDocument[] = [];
    for (let page = 1; ; page += 1) {
      const { data } = await apiClient.get<PaginatedResponse<UserDocument>>(
        ENDPOINTS.MOBILITY_DOCUMENTS(mobilityId),
        { params: { page, perPage: PAGE_SIZE } },
      );
      documents.push(...data.data);
      if (documents.length >= data.total || data.data.length === 0) return documents;
    }
  },

  async get(documentId: string): Promise<UserDocument> {
    const { data } = await apiClient.get<ApiResponse<UserDocument>>(ENDPOINTS.DOCUMENT_BY_ID(documentId));
    return data.data;
  },

  async usage(): Promise<DocumentUsage> {
    const { data } = await apiClient.get<ApiResponse<DocumentUsage>>(ENDPOINTS.DOCUMENTS_USAGE);
    return data.data;
  },

  async upload(
    mobilityId: string,
    payload: UploadDocumentPayload,
    onProgress?: (progress: number) => void,
  ): Promise<UserDocument> {
    const form = new FormData();
    const file: NativeFormFile = { uri: payload.file.uri, name: payload.file.name, type: payload.file.mimeType };
    form.append('file', file as unknown as Blob);
    form.append('category', payload.category);
    form.append('displayName', payload.displayName);
    // Optional fields are omitted, never sent empty (the API validates the date).
    if (payload.expiresAt) form.append('expiresAt', payload.expiresAt);
    if (payload.checklistTaskId) form.append('checklistTaskId', payload.checklistTaskId);

    const { data } = await apiClient.post<ApiResponse<UserDocument>>(
      ENDPOINTS.MOBILITY_DOCUMENTS(mobilityId),
      form,
      {
        headers: { 'Content-Type': 'multipart/form-data' },
        timeout: UPLOAD_TIMEOUT_MS,
        onUploadProgress: (event) => {
          if (onProgress && event.total) onProgress(Math.min(1, event.loaded / event.total));
        },
      },
    );
    return data.data;
  },

  async update(documentId: string, payload: UpdateDocumentPayload): Promise<UserDocument> {
    const { data } = await apiClient.patch<ApiResponse<UserDocument>>(ENDPOINTS.DOCUMENT_BY_ID(documentId), payload);
    return data.data;
  },

  async remove(documentId: string): Promise<void> {
    await apiClient.delete(ENDPOINTS.DOCUMENT_BY_ID(documentId));
  },

  /** The decrypted content (served with Cache-Control: no-store). */
  async content(documentId: string): Promise<ArrayBuffer> {
    const { data } = await apiClient.get<ArrayBuffer>(ENDPOINTS.DOCUMENT_CONTENT(documentId), {
      responseType: 'arraybuffer',
      timeout: UPLOAD_TIMEOUT_MS,
    });
    return data;
  },

  /** "Done by adding this document": marks the task as completed (idempotent, unlike the
   * /complete toggle). Lives here so documents never depends on the checklist feature. */
  async completeTask(taskId: string): Promise<void> {
    await apiClient.patch(ENDPOINTS.TASK_BY_ID(taskId), { isCompleted: true });
  },
};
