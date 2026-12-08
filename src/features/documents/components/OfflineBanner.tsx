import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Icon } from '@/design-system/primitives/Icon';
import { Text } from '@/design-system/primitives/Text';
import { colors, radii, spacing } from '@/design-system/tokens';

/** Shown in the documents space without network. */
export function OfflineBanner({ count, serverDown = false }: { count: number; serverDown?: boolean }) {
  const prefix = serverDown ? 'StudaFly est injoignable' : 'Hors connexion';
  return (
    <View style={styles.banner} accessibilityRole="alert">
      <Icon name="WifiOff" size={16} color={colors.gray800} />
      <Text variant="caption" style={styles.text}>
        {count > 0
          ? `${prefix} · ${count === 1 ? 'ton document hors-ligne reste accessible' : `tes ${count} documents hors-ligne restent accessibles`}.`
          : `${prefix} · aucun document disponible hors-ligne sur ce téléphone.`}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.md - 4,
    borderRadius: radii.md,
    backgroundColor: colors.gray100,
    marginBottom: spacing.md,
  },
  text: { flex: 1, color: colors.gray800 },
});
