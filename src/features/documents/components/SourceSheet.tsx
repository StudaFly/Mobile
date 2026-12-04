import React from 'react';
import { StyleSheet, TouchableOpacity, View } from 'react-native';
import { BottomSheet } from '@/design-system/components/overlays/BottomSheet';
import { Icon } from '@/design-system/primitives/Icon';
import { Text } from '@/design-system/primitives/Text';
import { colors, radii, spacing } from '@/design-system/tokens';
import type { UploadSource } from '../types/document.types';

const SOURCES: { id: UploadSource; icon: string; label: string; hint: string }[] = [
  { id: 'scanner', icon: 'ScanLine', label: 'Scanner un document', hint: 'Recadrage automatique, idéal pour un passeport' },
  { id: 'camera', icon: 'Camera', label: 'Prendre une photo', hint: 'Avec l’appareil photo' },
  { id: 'gallery', icon: 'Image', label: 'Choisir dans la galerie', hint: 'Une photo déjà prise' },
  { id: 'files', icon: 'FolderOpen', label: 'Importer un fichier', hint: 'PDF, JPEG ou PNG' },
];

interface SourceSheetProps {
  visible: boolean;
  onClose: () => void;
  onSelect: (source: UploadSource) => void;
  /** The sheet is fully closed (iOS): see useAddDocument. */
  onDismiss?: () => void;
}

export function SourceSheet({ visible, onClose, onSelect, onDismiss }: SourceSheetProps) {
  return (
    <BottomSheet visible={visible} onClose={onClose} onDismiss={onDismiss} title="Ajouter un document">
      <View style={styles.list}>
        {SOURCES.map((source) => (
          <TouchableOpacity
            key={source.id}
            style={styles.row}
            onPress={() => onSelect(source.id)}
            accessibilityRole="button"
            accessibilityLabel={source.label}
            accessibilityHint={source.hint}
          >
            <View style={styles.icon}>
              <Icon name={source.icon} size={20} color={colors.darkBlue} />
            </View>
            <View style={styles.texts}>
              <Text variant="bodyMedium" style={styles.label}>{source.label}</Text>
              <Text variant="caption" style={styles.hint}>{source.hint}</Text>
            </View>
            <Icon name="ChevronRight" size={18} color={colors.gray400} />
          </TouchableOpacity>
        ))}
      </View>
      <View style={styles.secure}>
        <Icon name="Lock" size={12} color={colors.gray600} />
        <Text variant="caption" style={styles.secureText}>
          Chiffré et visible par toi seul·e, jamais par ton école.
        </Text>
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  list: { gap: spacing.xs },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md - 4, paddingVertical: spacing.sm + 2 },
  icon: {
    width: 40,
    height: 40,
    borderRadius: radii.md - 2,
    backgroundColor: colors.bgB2B,
    alignItems: 'center',
    justifyContent: 'center',
  },
  texts: { flex: 1 },
  label: { color: colors.darkBlue },
  hint: { color: colors.gray600 },
  secure: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: spacing.md },
  secureText: { color: colors.gray600, flex: 1 },
});
