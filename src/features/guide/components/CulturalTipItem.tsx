import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Icon } from '@/design-system/primitives/Icon';
import { Text } from '@/design-system/primitives/Text';
import { colors, spacing } from '@/design-system/tokens';

interface CulturalTipItemProps {
  tip: string;
}

export function CulturalTipItem({ tip }: CulturalTipItemProps) {
  return (
    <View style={styles.row} accessible accessibilityLabel={`Conseil culturel : ${tip}`}>
      <Icon name="Globe" size={16} color={colors.blue} />
      <Text variant="body" style={styles.text}>{tip}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  text: { color: '#4B5563', flex: 1 },
});
