import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Icon } from '@/design-system/primitives/Icon';
import { Text } from '@/design-system/primitives/Text';
import { colors, radii, spacing } from '@/design-system/tokens';

export const AI_BADGE_LABEL = 'Contenu généré par IA, vérifie les informations officielles';

export function AiBadge() {
  return (
    <View
      style={styles.badge}
      accessible
      accessibilityRole="text"
      accessibilityLabel={AI_BADGE_LABEL}
      testID="ai-badge"
    >
      <Icon name="Sparkles" size={11} color={colors.gold} />
      <Text variant="caption" style={styles.text}>IA</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 3,
    paddingHorizontal: spacing.xs,
    paddingVertical: 2,
    borderRadius: radii.full,
    backgroundColor: '#FFF7E6',
  },
  text: { color: colors.darkBlue, fontSize: 11, fontWeight: '700' },
});
