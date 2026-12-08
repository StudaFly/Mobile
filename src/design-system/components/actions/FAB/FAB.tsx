import React from 'react';
import { StyleSheet } from 'react-native';
import { TouchableScale } from '@/design-system/primitives/TouchableScale';
import { Icon } from '@/design-system/primitives/Icon';
import { colors, shadows, radii } from '@/design-system/tokens';

interface FABProps {
  onPress: () => void;
  iconName?: string;
  /** gold: default call to action; primary: dark blue (Documents). */
  variant?: 'gold' | 'primary';
  accessibilityLabel?: string;
  disabled?: boolean;
}

export function FAB({
  onPress,
  iconName = 'Plus',
  variant = 'gold',
  accessibilityLabel = 'Ajouter',
  disabled = false,
}: FABProps) {
  return (
    <TouchableScale
      style={[styles.container, variant === 'primary' && styles.primary, disabled && styles.disabled]}
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled }}
    >
      {/* Dark blue on gold, white on dark blue: both above 4.5:1. */}
      <Icon
        name={iconName}
        size={24}
        color={variant === 'primary' ? colors.white : colors.darkBlue}
      />
    </TouchableScale>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    bottom: 24,
    right: 24,
    width: 56,
    height: 56,
    borderRadius: radii.full,
    backgroundColor: colors.gold,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadows.lg,
  },
  primary: { width: 54, height: 54, backgroundColor: colors.darkBlue },
  disabled: { opacity: 0.5 },
});
