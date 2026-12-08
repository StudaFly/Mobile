import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Icon } from '@/design-system/primitives/Icon';
import { Text } from '@/design-system/primitives/Text';
import { colors, radii, spacing } from '@/design-system/tokens';
import { AiBadge } from '@/features/guide/components/AiBadge';
import { PremiumAiHint } from '@/features/guide/components/PremiumAiHint';

interface DailyTipCardProps {
  tip: string | null | undefined;
  locked?: boolean;
}

export function DailyTipCard({ tip, locked = false }: DailyTipCardProps) {
  if (!tip) return locked ? <PremiumAiHint kind="daily_tip" /> : null;

  return (
    <View style={styles.card} accessible accessibilityLabel={`Conseil du jour, généré par IA : ${tip}`}>
      <Icon name="Lightbulb" size={22} color={colors.gold} />
      <View style={styles.body}>
        <View style={styles.titleRow}>
          <Text variant="bodyMedium" style={styles.title} accessibilityRole="header">Conseil du jour</Text>
          <AiBadge />
        </View>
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
  titleRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: spacing.xs },
  title: { color: colors.darkBlue, fontWeight: '700' },
  text: { color: '#4B5563' },
});
