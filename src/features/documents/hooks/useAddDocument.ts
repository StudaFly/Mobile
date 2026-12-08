import { useEffect, useRef, useState } from 'react';
import { Alert, Linking, Platform } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { B2CStackParamList } from '@/navigation/types';
import { PermissionDeniedError, UnsupportedFormatError, pickDocument } from '../services/documentSources';
import type { DocumentCategory, UploadSource } from '../types/document.types';

export interface AddDocumentContext {
  category?: DocumentCategory;
  taskId?: string;
  taskTitle?: string;
}

const PERMISSION_TEXT: Record<UploadSource, string> = {
  camera: "StudaFly n'a pas accès à l'appareil photo.",
  scanner: "StudaFly n'a pas accès à l'appareil photo.",
  gallery: "StudaFly n'a pas accès à tes photos.",
  files: "StudaFly n'a pas accès à tes fichiers.",
};

/** iOS fallback if the sheet's onDismiss never comes: longer than its closing animation. */
const SHEET_CLOSE_FALLBACK_MS = 700;

/**
 * The "+" flow: source sheet → picker → upload screen (category / task prefilled).
 *
 * iOS: the scanner, the camera and the pickers are presented above the top screen. Opened while
 * the sheet (a Modal) is still closing, they are presented on it, then dismissed with it a moment
 * later without any callback: the promise never settles and the "+" stays disabled. So the
 * source only opens once the sheet is fully closed.
 */
export function useAddDocument(context: AddDocumentContext = {}) {
  const navigation = useNavigation<NativeStackNavigationProp<B2CStackParamList>>();
  const [sheetVisible, setSheetVisible] = useState(false);
  const [isPicking, setIsPicking] = useState(false);
  const pendingSource = useRef<UploadSource | null>(null);
  const fallbackTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => {
    if (fallbackTimer.current) clearTimeout(fallbackTimer.current);
  }, []);

  const pick = async (source: UploadSource) => {
    try {
      const file = await pickDocument(source);
      if (file) navigation.navigate('UploadDocument', { file, ...context });
    } catch (error) {
      if (error instanceof PermissionDeniedError) {
        Alert.alert('Accès refusé', `${PERMISSION_TEXT[source]} Tu peux l'autoriser dans les réglages.`, [
          { text: 'Annuler', style: 'cancel' },
          { text: 'Ouvrir les réglages', onPress: () => void Linking.openSettings() },
        ]);
      } else if (error instanceof UnsupportedFormatError) {
        Alert.alert('Format non pris en charge', 'Choisis un PDF, une photo JPEG ou PNG.');
      } else {
        Alert.alert('Oups', "Impossible d'ouvrir ce fichier. Réessaie.");
      }
    } finally {
      setIsPicking(false);
    }
  };

  /** Opens the chosen source once, when the sheet is gone (onDismiss or fallback). */
  const startPendingPick = () => {
    if (fallbackTimer.current) clearTimeout(fallbackTimer.current);
    fallbackTimer.current = null;
    const source = pendingSource.current;
    pendingSource.current = null;
    if (source) void pick(source);
  };

  const select = (source: UploadSource) => {
    setIsPicking(true);
    setSheetVisible(false);
    pendingSource.current = source;
    if (Platform.OS === 'ios') {
      fallbackTimer.current = setTimeout(startPendingPick, SHEET_CLOSE_FALLBACK_MS);
    } else {
      // Android opens the pickers in their own activity: no need to wait.
      startPendingPick();
    }
  };

  return {
    sheetVisible,
    isPicking,
    open: () => setSheetVisible(true),
    close: () => setSheetVisible(false),
    select,
    onSheetDismissed: startPendingPick,
  };
}
