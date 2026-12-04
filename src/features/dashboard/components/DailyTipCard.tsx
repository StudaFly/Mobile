import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Icon } from '@/design-system/primitives/Icon';
import { Text } from '@/design-system/primitives/Text';
import { colors, radii, spacing } from '@/design-system/tokens';

interface DailyTipCardProps {
  tip: string | null | undefined;
}

export function DailyTipCard({ tip }: DailyTipCardProps) {
  if (!tip) return null;

  return (
    <View style={styles.card} accessible accessibilityLabel={`Conseil du jour : ${tip}`}>
      <Icon name="Lightbulb" size={22} color={colors.gold} />
      <View style={styles.body}>
        <Text variant="bodyMedium" style={styles.title} accessibilityRole="header">Conseil du jour</Text>
        <Text variant="body" style={styles.text}>{tip}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    gap: spacing.sm,
    backgroundColor: '#FFFBEB',
    borderColor: '#FDE68A',
    borderWidth: 1,
    borderRadius: radii.lg,
    padding: spacing.md,
  },
  body: { flex: 1, gap: 2 },
  title: { color: colors.darkBlue, fontWeight: '700' },
  text: { color: '#4B5563' },
});
