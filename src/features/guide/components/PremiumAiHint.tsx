import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Icon } from '@/design-system/primitives/Icon';
import { Text } from '@/design-system/primitives/Text';
import { colors, spacing } from '@/design-system/tokens';

export type PremiumAiHintKind = 'guide' | 'budget' | 'daily_tip';

export const PREMIUM_AI_HINTS: Record<PremiumAiHintKind, string> = {
  guide: 'Plus de contenu IA sur cette destination avec Premium.',
  budget: 'Conseils IA pour économiser disponibles avec Premium.',
  daily_tip: "Un conseil du jour généré par IA t'attend avec Premium.",
};

export function PremiumAiHint({ kind }: { kind: PremiumAiHintKind }) {
  return (
    <View style={styles.row} accessible accessibilityLabel={PREMIUM_AI_HINTS[kind]}>
      <Icon name="Sparkles" size={12} color={colors.gold} />
      <Text variant="caption" style={styles.text}>{PREMIUM_AI_HINTS[kind]}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  text: { color: colors.textMuted, flex: 1, fontSize: 12 },
});
