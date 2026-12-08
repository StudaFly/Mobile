import React from 'react';
import { StyleSheet, TouchableOpacity, View } from 'react-native';
import { useReference } from '@/core/reference';
import { Icon } from '@/design-system/primitives/Icon';
import { Text } from '@/design-system/primitives/Text';
import { colors, radii, shadows, spacing } from '@/design-system/tokens';
import type { DeparturePlanStep } from '../types/jourj.types';
import { formatStepTime } from '../utils/stepWindows';

interface DepartureStepProps {
  step: DeparturePlanStep;
  checked: boolean;
  isPast: boolean;
  onToggle: () => void;
}

export function DepartureStep({ step, checked, isPast, onToggle }: DepartureStepProps) {
  const { categoryLabel } = useReference();
  const time = formatStepTime(step.dueAt);
  const overdue = isPast && !checked;

  return (
    <TouchableOpacity
      style={[styles.card, overdue && styles.cardOverdue, checked && styles.cardDone]}
      onPress={onToggle}
      activeOpacity={0.7}
      accessibilityRole="checkbox"
      accessibilityState={{ checked }}
      accessibilityLabel={`${step.title}, ${time}${overdue ? ', échéance passée' : ''}`}
      accessibilityHint={step.description}
    >
      <View style={[styles.box, checked ? styles.boxChecked : styles.boxUnchecked]}>
        {checked ? <Icon name="Check" size={16} color={colors.white} /> : null}
      </View>
      <View style={styles.content}>
        <View style={styles.meta}>
          <Text variant="caption" style={styles.time}>{time}</Text>
          <Text variant="caption" style={styles.category}>{categoryLabel(step.category)}</Text>
          {overdue ? <Text variant="caption" style={styles.overdue}>Échéance passée</Text> : null}
        </View>
        <Text variant="bodyMedium" style={[styles.title, checked && styles.titleDone]}>{step.title}</Text>
        <Text variant="caption" style={styles.description}>{step.description}</Text>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    gap: spacing.sm,
    minHeight: 44,
    padding: spacing.md,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    backgroundColor: colors.white,
    ...shadows.sm,
  },
  cardOverdue: { borderColor: '#FDE68A', backgroundColor: '#FFFBEB' },
  cardDone: { opacity: 0.6 },
  box: {
    width: 26,
    height: 26,
    borderRadius: 9,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  boxChecked: { backgroundColor: colors.success, borderColor: colors.success },
  boxUnchecked: { borderColor: colors.controlBorder },
  content: { flex: 1, gap: 4 },
  meta: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.xs },
  time: { color: colors.blue, fontWeight: '700' },
  category: { color: colors.textMuted },
  overdue: { color: '#92400E', fontWeight: '700' },
  title: { color: '#1F2937' },
  titleDone: { textDecorationLine: 'line-through', color: colors.textMuted },
  description: { color: colors.textMuted, lineHeight: 18 },
});
