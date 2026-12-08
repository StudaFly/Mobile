import React from 'react';
import { Alert, StyleSheet, Switch, TouchableOpacity, View } from 'react-native';
import { BottomSheet } from '@/design-system/components/overlays/BottomSheet';
import { Icon } from '@/design-system/primitives/Icon';
import { Text } from '@/design-system/primitives/Text';
import { colors, radii, spacing } from '@/design-system/tokens';
import { useOfflineDocuments } from '../hooks/useOfflineDocuments';
import { useDocumentsLock } from '../store/documentsLock.store';
import { formatFileSize } from '../utils/format';

interface DocumentsSettingsSheetProps {
  visible: boolean;
  onClose: () => void;
}

/** Security of the documents space: lock, copies kept on this phone. */
export function DocumentsSettingsSheet({ visible, onClose }: DocumentsSettingsSheetProps) {
  const { enabled, capability, setEnabled } = useDocumentsLock();
  const offline = useOfflineDocuments();
  const label = capability?.label || 'Face ID';

  const confirmRemoveAll = () =>
    Alert.alert(
      'Retirer les copies hors-ligne ?',
      'Tes documents restent dans ton espace StudaFly, mais ne seront plus consultables sans connexion sur ce téléphone.',
      [
        { text: 'Annuler', style: 'cancel' },
        { text: 'Retirer', style: 'destructive', onPress: offline.removeAll },
      ],
    );

  return (
    <BottomSheet visible={visible} onClose={onClose} title="Sécurité">
      <View style={styles.list}>
        <View style={styles.row}>
          <View style={styles.icon}>
            <Icon name="Lock" size={18} color={colors.darkBlue} />
          </View>
          <View style={styles.texts}>
            <Text variant="bodyMedium" style={styles.label}>Verrouiller mes documents</Text>
            <Text variant="caption" style={styles.hint}>
              {capability?.available
                ? `Avec ${label}, à chaque ouverture de l'espace.`
                : 'Configure un code ou la biométrie sur ton téléphone pour activer le verrou.'}
            </Text>
          </View>
          <Switch
            value={enabled && !!capability?.available}
            disabled={!capability?.available}
            onValueChange={(value) => void setEnabled(value)}
            accessibilityLabel="Verrouiller mes documents"
            trackColor={{ true: colors.blue, false: colors.gray200 }}
          />
        </View>

        <View style={styles.row}>
          <View style={styles.icon}>
            <Icon name="HardDriveDownload" size={18} color={colors.darkBlue} />
          </View>
          <View style={styles.texts}>
            <Text variant="bodyMedium" style={styles.label}>Sur ce téléphone</Text>
            <Text variant="caption" style={styles.hint}>
              {offline.count === 0
                ? 'Aucun document hors-ligne. Active-le depuis un document.'
                : `${offline.count} document${offline.count > 1 ? 's' : ''} · ${formatFileSize(offline.totalBytes)}, chiffrés sur l'appareil.`}
            </Text>
          </View>
        </View>

        {offline.count > 0 ? (
          <TouchableOpacity onPress={confirmRemoveAll} accessibilityRole="button" style={styles.danger}>
            <Text variant="label" style={styles.dangerText}>Retirer toutes les copies de ce téléphone</Text>
          </TouchableOpacity>
        ) : null}

        <Text variant="caption" style={styles.footer}>
          Les copies hors-ligne sont effacées automatiquement à la déconnexion.
        </Text>
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  list: { gap: spacing.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md - 4 },
  icon: {
    width: 36,
    height: 36,
    borderRadius: radii.md - 2,
    backgroundColor: colors.bgB2B,
    alignItems: 'center',
    justifyContent: 'center',
  },
  texts: { flex: 1 },
  label: { color: colors.darkBlue },
  hint: { color: colors.gray600 },
  danger: { paddingVertical: spacing.sm },
  dangerText: { color: colors.danger },
  footer: { color: colors.gray400 },
});
