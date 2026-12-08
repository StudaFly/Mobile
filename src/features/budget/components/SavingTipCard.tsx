import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from '@/design-system/primitives/Text';
import { colors, radii, spacing } from '@/design-system/tokens';
import { AiBadge } from '@/features/guide/components/AiBadge';

interface SavingTipCardProps {
  tips: string[];
}

export function SavingTipCard({ tips }: SavingTipCardProps) {
  if (tips.length === 0) return null;

  return (
    <View style={styles.card} accessibilityLabel="Conseils pour économiser">
      <View style={styles.titleRow}>
        <Text variant="bodyMedium" style={styles.title} accessibilityRole="header">💰 Conseils pour économiser</Text>
        <AiBadge />
      </View>
      {tips.map((tip) => (
        <View key={tip} style={styles.row}>
          <Text variant="body" style={styles.bullet}>•</Text>
          <Text variant="body" style={styles.text}>{tip}</Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#FFFBEB',
    borderColor: '#FDE68A',
    borderWidth: 1,
    borderRadius: radii.lg,
    padding: spacing.md,
    gap: spacing.sm,
  },
  titleRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: spacing.xs },
  title: { color: colors.darkBlue, fontWeight: '700' },
  row: { flexDirection: 'row', gap: spacing.sm },
  bullet: { color: colors.gold },
  text: { color: '#4B5563', flex: 1 },
});
