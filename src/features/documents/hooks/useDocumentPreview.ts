import { useEffect, useState } from 'react';
import { File, Paths } from 'expo-file-system';
import { documentsService } from '../services/documents.service';
import { PREVIEW_PREFIX, offlineStore } from '../services/offlineStore';
import type { UserDocument } from '../types/document.types';

const EXTENSIONS: Record<string, string> = {
  'application/pdf': 'pdf',
  'image/jpeg': 'jpg',
  'image/png': 'png',
};

type PreviewState =
  | { status: 'loading'; uri: null }
  | { status: 'ready'; uri: string }
  | { status: 'error'; uri: null };

async function loadContent(document: Pick<UserDocument, 'id' | 'sha256'>): Promise<Uint8Array> {
  const entry = offlineStore.getEntries()[document.id];
  if (entry && entry.document.sha256 === document.sha256) {
    try {
      return await offlineStore.read(document.id);
    } catch {
      // Damaged copy (dropped by the store): fall back on the network.
    }
  }
  return new Uint8Array(await documentsService.content(document.id));
}

/**
 * The decrypted content in a temporary file of the cache (named after the id, never after
 * the document) for the viewers; deleted when the screen closes. Uses the offline copy when
 * there is one: instant, and works without network.
 */
export function useDocumentPreview(document: Pick<UserDocument, 'id' | 'mimeType' | 'sha256'> | undefined) {
  const [state, setState] = useState<PreviewState>({ status: 'loading', uri: null });
  const [attempt, setAttempt] = useState(0);
  const id = document?.id;
  const mimeType = document?.mimeType;
  const sha256 = document?.sha256;

  useEffect(() => {
    if (!id || !mimeType || !sha256) return undefined;
    let cancelled = false;
    const file = new File(Paths.cache, `${PREVIEW_PREFIX}${id}-${Date.now()}.${EXTENSIONS[mimeType] ?? 'bin'}`);
    setState({ status: 'loading', uri: null });

    loadContent({ id, sha256 })
      .then((content) => {
        if (cancelled) return;
        file.create({ overwrite: true });
        file.write(content);
        setState({ status: 'ready', uri: file.uri });
      })
      .catch(() => {
        if (!cancelled) setState({ status: 'error', uri: null });
      });

    return () => {
      cancelled = true;
      try {
        if (file.exists) file.delete();
      } catch {
        // Already gone: the cache can be cleared by the system at any time.
      }
    };
  }, [id, mimeType, sha256, attempt]);

  return { ...state, retry: () => setAttempt((n) => n + 1) };
}
