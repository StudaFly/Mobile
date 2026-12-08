import { onClearSession } from '@/features/auth';
import { offlineStore } from './services/offlineStore';
import { resetDocumentsLock } from './store/documentsLock.store';

let done = false;

/**
 * Once at startup: deletes decrypted previews left by a crash, and makes sure the end of a
 * session on this phone (logout, expiry, deleted account) wipes the offline copies and
 * locks the space again.
 */
export function setupDocumentsSecurity(): void {
  if (done) return;
  done = true;
  offlineStore.purgePreviews();
  onClearSession(() => {
    offlineStore.wipe();
    resetDocumentsLock();
  });
}
