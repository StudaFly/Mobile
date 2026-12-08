import React from 'react';
import { Alert, StyleSheet, TouchableOpacity } from 'react-native';
import { Icon } from '@/design-system/primitives/Icon';
import { Text } from '@/design-system/primitives/Text';
import { colors, radii, spacing } from '@/design-system/tokens';
import { getApiErrorMessage } from '@/core/api/errors';
import { useAiAccess } from '@/features/auth';
import type { Task } from '../types/task.types';
import { canUpgradeToAi } from '../utils/aiUpgrade';
import { useAiChecklistUpgrade } from '../hooks/useAiChecklistUpgrade';

const TITLE = 'Passer à la checklist IA';

interface AiChecklistUpgradeButtonProps {
  mobilityId: string;
  tasks: Task[];
}

export function AiChecklistUpgradeButton({ mobilityId, tasks }: AiChecklistUpgradeButtonProps) {
  const aiAccess = useAiAccess();
  const upgrade = useAiChecklistUpgrade(mobilityId);

  if (!aiAccess || !canUpgradeToAi(tasks)) return null;

  const run = () =>
    upgrade.mutate(undefined, {
      onSuccess: (result) => {
        if (result.status === 'unavailable') {
          Alert.alert(TITLE, "La checklist IA n'est pas encore prête pour ta destination. Réessaie plus tard.");
        } else if (result.status === 'upgraded') {
          Alert.alert(TITLE, `Checklist IA en place : ${result.added} tâches adaptées à ta destination.`);
        }
      },
      onError: (error) =>
        Alert.alert(TITLE, getApiErrorMessage(error, 'Impossible de passer à la checklist IA.')),
    });

  const confirm = () =>
    Alert.alert(
      TITLE,
      'Les tâches génériques pas encore faites seront remplacées par une checklist adaptée à ta destination. Tes tâches cochées et tes tâches perso sont conservées.',
      [
        { text: 'Annuler', style: 'cancel' },
        { text: 'Remplacer', onPress: run },
      ],
    );

  return (
    <TouchableOpacity
      style={styles.button}
      onPress={confirm}
      disabled={upgrade.isPending}
      accessibilityRole="button"
      accessibilityLabel={TITLE}
      accessibilityState={{ busy: upgrade.isPending }}
    >
      <Icon name="Sparkles" size={14} color={colors.gold} />
      <Text variant="caption" style={styles.text}>{TITLE}</Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: spacing.xs,
    minHeight: 44,
    paddingHorizontal: spacing.md,
    marginTop: spacing.sm,
    borderRadius: radii.full,
    borderWidth: 1,
    borderColor: '#F3D9A4',
    backgroundColor: '#FFF7E6',
  },
  text: { color: colors.darkBlue, fontWeight: '700' },
});
