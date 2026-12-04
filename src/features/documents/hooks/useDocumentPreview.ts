import { useEffect, useState } from 'react';
import { File, Paths } from 'expo-file-system';
import { documentsService } from '../services/documents.service';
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

/**
 * Downloads the decrypted content into a temporary file of the cache (named after the id,
 * never after the document) for the viewers, and deletes it when the screen closes.
 */
export function useDocumentPreview(document: Pick<UserDocument, 'id' | 'mimeType' | 'sha256'> | undefined) {
  const [state, setState] = useState<PreviewState>({ status: 'loading', uri: null });
  const [attempt, setAttempt] = useState(0);
  const id = document?.id;
  const mimeType = document?.mimeType;
  const version = document?.sha256;

  useEffect(() => {
    if (!id || !mimeType) return undefined;
    let cancelled = false;
    const file = new File(Paths.cache, `preview-${id}-${Date.now()}.${EXTENSIONS[mimeType] ?? 'bin'}`);
    setState({ status: 'loading', uri: null });

    documentsService
      .content(id)
      .then((buffer) => {
        if (cancelled) return;
        file.create({ overwrite: true });
        file.write(new Uint8Array(buffer));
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
  }, [id, mimeType, version, attempt]);

  return { ...state, retry: () => setAttempt((n) => n + 1) };
}
