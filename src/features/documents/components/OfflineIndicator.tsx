import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Icon } from '@/design-system/primitives/Icon';
import { Text } from '@/design-system/primitives/Text';
import { colors, radii } from '@/design-system/tokens';

interface OfflineIndicatorProps {
  /** compact: the icon only (document rows); otherwise icon + text. */
  compact?: boolean;
}

/** "Disponible hors-ligne": an encrypted copy of the document is on this phone. */
export function OfflineIndicator({ compact = false }: OfflineIndicatorProps) {
  return (
    <View
      style={[styles.badge, compact && styles.compact]}
      accessible
      accessibilityLabel="Disponible hors-ligne"
    >
      <Icon name="HardDriveDownload" size={compact ? 11 : 12} color={colors.blue} />
      {compact ? null : (
        <Text variant="caption" style={styles.text}>Hors-ligne</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: radii.full,
    backgroundColor: colors.infoLight,
  },
  compact: { paddingHorizontal: 4 },
  text: { color: colors.blue, fontSize: 11, lineHeight: 14 },
});
