import React from 'react';
import { StyleSheet, TouchableOpacity, View } from 'react-native';
import { Text } from '@/design-system/primitives/Text';
import { colors, radii, spacing } from '@/design-system/tokens';
import type { BudgetLifestyle } from '../types/budget.types';

export const LIFESTYLE_OPTIONS: { value: BudgetLifestyle; label: string }[] = [
  { value: 'economy', label: 'Économique' },
  { value: 'standard', label: 'Standard' },
  { value: 'comfort', label: 'Confort' },
];

interface LifestyleSliderProps {
  value: BudgetLifestyle;
  onChange: (lifestyle: BudgetLifestyle) => void;
}

export function LifestyleSlider({ value, onChange }: LifestyleSliderProps) {
  return (
    <View style={styles.track} accessibilityRole="radiogroup" accessibilityLabel="Style de vie">
      {LIFESTYLE_OPTIONS.map((option) => {
        const selected = option.value === value;
        return (
          <TouchableOpacity
            key={option.value}
            style={[styles.option, selected && styles.selected]}
            onPress={() => onChange(option.value)}
            accessibilityRole="radio"
            accessibilityLabel={`Style de vie ${option.label}`}
            accessibilityState={{ checked: selected, selected }}
          >
            <Text variant="bodyMedium" style={[styles.label, selected && styles.selectedLabel]}>
              {option.label}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    flexDirection: 'row',
    backgroundColor: colors.white,
    borderRadius: radii.lg,
    padding: spacing.xs,
    gap: spacing.xs,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  option: {
    flex: 1,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.md,
  },
  selected: { backgroundColor: colors.darkBlue },
  label: { color: colors.darkBlue },
  selectedLabel: { color: colors.white, fontWeight: '700' },
});
