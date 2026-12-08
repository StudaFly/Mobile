export type DocumentCategory = 'identity' | 'visa_admin' | 'insurance' | 'university' | 'other';
export type DocumentStatus = 'valid' | 'expiring_soon' | 'expired' | 'no_expiry';

/** A student's document (metadata only: the content is fetched separately). */
export interface UserDocument {
  id: string;
  mobilityId: string;
  checklistTaskId: string | null;
  displayName: string;
  originalFilename: string;
  mimeType: string;
  sizeBytes: number;
  /** SHA-256 of the clear content: integrity and offline sync. */
  sha256: string;
  category: DocumentCategory;
  expiresAt: string | null;
  status: DocumentStatus;
  daysUntilExpiry: number | null;
  createdAt: string;
  updatedAt: string;
}

export interface DocumentUsage {
  usedBytes: number;
  quotaBytes: number;
  maxFileBytes: number;
  count: number;
}

/** A file picked on the device, ready to upload. */
export interface PickedFile {
  uri: string;
  name: string;
  mimeType: 'application/pdf' | 'image/jpeg' | 'image/png';
  size?: number;
}

export type UploadSource = 'camera' | 'scanner' | 'gallery' | 'files';

export interface UploadDocumentPayload {
  file: PickedFile;
  category: DocumentCategory;
  displayName: string;
  expiresAt?: string | null;
  checklistTaskId?: string | null;
}

export interface UpdateDocumentPayload {
  displayName?: string;
  category?: DocumentCategory;
  expiresAt?: string | null;
  checklistTaskId?: string | null;
}
