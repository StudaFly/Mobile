import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Icon } from '@/design-system/primitives/Icon';
import { Text } from '@/design-system/primitives/Text';
import { colors, spacing } from '@/design-system/tokens';
import type { DeparturePlanSource } from '@/features/jourj/types/jourj.types';
import type { GuideSource } from '../types/guide.types';

export const AI_CONTENT_NOTICE = "Contenu rédigé avec l'aide de l'IA, vérifie les informations officielles.";

export function AiContentNotice({ source }: { source?: GuideSource | DeparturePlanSource }) {
  if (!source || source === 'curated' || source === 'template') return null;

  return (
    <View style={styles.row} accessible accessibilityLabel={AI_CONTENT_NOTICE}>
      <Icon name="Sparkles" size={14} color={colors.gold} />
      <Text variant="caption" style={styles.text}>{AI_CONTENT_NOTICE}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  text: { color: colors.textMuted, flex: 1 },
});
