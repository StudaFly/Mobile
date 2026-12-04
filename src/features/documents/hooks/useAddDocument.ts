import { useState } from 'react';
import { Alert, Linking } from 'react-native';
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

/** The "+" flow: source sheet → picker → upload screen (category / task prefilled). */
export function useAddDocument(context: AddDocumentContext = {}) {
  const navigation = useNavigation<NativeStackNavigationProp<B2CStackParamList>>();
  const [sheetVisible, setSheetVisible] = useState(false);
  const [isPicking, setIsPicking] = useState(false);

  const select = async (source: UploadSource) => {
    setSheetVisible(false);
    setIsPicking(true);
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

  return {
    sheetVisible,
    isPicking,
    open: () => setSheetVisible(true),
    close: () => setSheetVisible(false),
    select: (source: UploadSource) => void select(source),
  };
}
