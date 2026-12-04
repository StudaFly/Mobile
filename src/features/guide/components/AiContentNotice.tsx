import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Icon } from '@/design-system/primitives/Icon';
import { Text } from '@/design-system/primitives/Text';
import { colors, spacing } from '@/design-system/tokens';
import type { GuideSource } from '../types/guide.types';

export const AI_CONTENT_NOTICE = "Contenu rédigé avec l'aide de l'IA, vérifie les informations officielles.";

export function AiContentNotice({ source }: { source?: GuideSource }) {
  if (!source || source === 'curated') return null;

  return (
    <View style={styles.row} accessible accessibilityLabel={AI_CONTENT_NOTICE}>
      <Icon name="Sparkles" size={14} color={colors.gold} />
      <Text variant="caption" style={styles.text}>{AI_CONTENT_NOTICE}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  text: { color: '#6B7280', flex: 1 },
});
