import React from 'react';
import { StyleSheet, TouchableOpacity, View } from 'react-native';
import { Icon } from '@/design-system/primitives/Icon';
import { Text } from '@/design-system/primitives/Text';
import { colors, radii, shadows, spacing } from '@/design-system/tokens';
import type { UserDocument } from '../types/document.types';
import { formatFileSize, formatShortDate, isPdf, statusInfo } from '../utils/format';
import { OfflineIndicator } from './OfflineIndicator';

interface DocumentCardProps {
  document: UserDocument;
  onPress: (document: UserDocument) => void;
  /** An encrypted copy is on this phone. */
  availableOffline?: boolean;
  /** No network and no copy: shown dimmed. */
  unavailable?: boolean;
}

/** Mockup row: type thumbnail, name, "size · date", status circle (icon + text for screen readers). */
export function DocumentCard({ document, onPress, availableOffline = false, unavailable = false }: DocumentCardProps) {
  const status = statusInfo(document.status, document.daysUntilExpiry);
  const pdf = isPdf(document);
  const meta = [
    formatFileSize(document.sizeBytes),
    formatShortDate(document.createdAt),
    unavailable ? 'Non disponible hors-ligne' : status.hint,
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <TouchableOpacity
      style={[styles.card, unavailable && styles.dimmed]}
      onPress={() => onPress(document)}
      activeOpacity={0.7}
      accessibilityRole="button"
      accessibilityLabel={`${document.displayName}, ${pdf ? 'PDF' : 'image'}, ${meta}. ${status.label}${availableOffline ? '. Disponible hors-ligne' : ''}`}
    >
      <View style={[styles.thumb, { backgroundColor: pdf ? colors.dangerLight : colors.infoLight }]}>
        <Text style={styles.thumbEmoji}>{pdf ? '📄' : '🖼'}</Text>
      </View>
      <View style={styles.texts}>
        <View style={styles.nameRow}>
          <Text variant="bodyMedium" style={styles.name} numberOfLines={1}>
            {document.displayName}
          </Text>
          {availableOffline ? <OfflineIndicator compact /> : null}
        </View>
        <Text
          variant="caption"
          style={[styles.meta, status.hint && !unavailable ? { color: status.color } : null]}
          numberOfLines={1}
        >
          {meta}
        </Text>
      </View>
      <View style={[styles.status, { backgroundColor: status.bg }]}>
        <Icon name={status.icon} size={14} color={status.color} />
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md - 4,
    backgroundColor: colors.white,
    borderRadius: radii.md + 2,
    padding: spacing.md - 4,
    ...shadows.sm,
  },
  thumb: { width: 42, height: 42, borderRadius: radii.md - 2, alignItems: 'center', justifyContent: 'center' },
  thumbEmoji: { fontSize: 20 },
  texts: { flex: 1, minWidth: 0 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  name: { color: colors.darkBlue, fontSize: 14, lineHeight: 20, flexShrink: 1 },
  dimmed: { opacity: 0.5 },
  meta: { color: colors.gray400, marginTop: 2 },
  status: { width: 24, height: 24, borderRadius: radii.full, alignItems: 'center', justifyContent: 'center' },
});
