import React from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { ScreenWrapper } from '@/design-system/components/layout/ScreenWrapper';
import { EmptyState } from '@/design-system/components/feedback/EmptyState';
import { Skeleton } from '@/design-system/components/feedback/Skeleton';
import { IconButton } from '@/design-system/components/actions/IconButton';
import { Text } from '@/design-system/primitives/Text';
import { colors, radii, spacing } from '@/design-system/tokens';
import { getApiErrorMessage } from '@/core/api/errors';
import { useActiveDestination } from '@/features/mobility';
import type { B2CNavigationProp } from '@/navigation/types';
import { AiContentNotice } from '@/features/guide/components/AiContentNotice';
import { DepartureStep } from '../components/DepartureStep';
import { useJourJ } from '../hooks/useJourJ';
import { useToggleDepartureStep } from '../hooks/useToggleDepartureStep';
import { useNow } from '../hooks/useNow';
import { Icon } from '@/design-system/primitives/Icon';
import {
  PREVIEW_UNTIL_DAYS,
  STEP_WINDOW_LABELS,
  daysUntilDeparture,
  groupSteps,
  hasDeparted,
  isPastStep,
} from '../utils/stepWindows';

export function JourJScreen() {
  const navigation = useNavigation<B2CNavigationProp>();
  const { data: plan, mobility, premium, isLoading, isError, error, refetch, isRefetching } = useJourJ();
  const { data: destination } = useActiveDestination();
  const toggle = useToggleDepartureStep(mobility?.id);
  const now = useNow();

  const header = (
    <View style={styles.header}>
      <IconButton
        iconName="ArrowLeft"
        color={colors.white}
        onPress={() => navigation.goBack()}
        accessibilityLabel="Retour"
        accessibilityRole="button"
      />
      <View style={styles.headerText}>
        <Text variant="caption" style={styles.headerCaption}>Mode Jour J</Text>
        <Text variant="heading2" style={styles.headerTitle} accessibilityRole="header">
          {destination?.city ?? 'Jour J'}
        </Text>
        <Text variant="caption" style={styles.headerCaption}>Tes dernières 48 h avant le départ</Text>
      </View>
      <View style={styles.headerSpacer} />
    </View>
  );

  if (!isLoading && !mobility) {
    return (
      <ScreenWrapper style={styles.screen}>
        {header}
        <EmptyState
          title="Aucune mobilité configurée"
          message="Configure ta mobilité et ta date de départ pour préparer ton Jour J."
          ctaLabel="Créer ma mobilité"
          onCta={() => navigation.navigate('CreateMobility')}
        />
      </ScreenWrapper>
    );
  }

  if (!premium) {
    return (
      <ScreenWrapper style={styles.screen}>
        {header}
        <View style={styles.list}>
          <View style={styles.locked}>
            <Icon name="Lock" size={24} color={colors.gold} />
            <Text variant="heading3" style={styles.lockedTitle} accessibilityRole="header">
              Le Mode Jour J fait partie de Premium
            </Text>
            <Text variant="body" style={styles.lockedText}>
              Un plan heure par heure pour tes 48 dernières heures avant le départ, adapté à ta destination.
            </Text>
            <View style={styles.lockedBadge}>
              <Text variant="caption" style={styles.lockedBadgeText}>Disponible avec Premium</Text>
            </View>
          </View>
        </View>
      </ScreenWrapper>
    );
  }

  if (isLoading) {
    return (
      <ScreenWrapper style={styles.screen}>
        {header}
        <View style={styles.list}>
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} style={styles.skeletonItem} />
          ))}
        </View>
      </ScreenWrapper>
    );
  }

  if (isError || !plan) {
    return (
      <ScreenWrapper style={styles.screen}>
        {header}
        <EmptyState
          title="Plan indisponible"
          message={getApiErrorMessage(error, 'Impossible de charger ton plan de départ.')}
          ctaLabel="Réessayer"
          onCta={() => void refetch()}
        />
      </ScreenWrapper>
    );
  }

  const done = plan.steps.filter((step) => step.checked).length;
  const percent = plan.steps.length ? Math.round((done / plan.steps.length) * 100) : 0;
  const daysLeft = daysUntilDeparture(plan.departureAt, now);
  const departed = hasDeparted(plan.departureAt, now);

  return (
    <ScreenWrapper style={styles.screen}>
      {header}
      <ScrollView
        contentContainerStyle={styles.list}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={refetch} />}
      >
        {daysLeft > PREVIEW_UNTIL_DAYS ? (
          <View style={styles.preview} accessible accessibilityRole="summary">
            <Icon name="CalendarClock" size={20} color="#92400E" />
            <View style={styles.previewText}>
              <Text variant="bodyMedium" style={styles.previewTitle}>
                Ton plan Jour J, à suivre dans les 2 derniers jours
              </Text>
              <Text variant="caption" style={styles.previewCaption}>
                Départ dans {daysLeft} jours : tu peux déjà le parcourir.
              </Text>
            </View>
          </View>
        ) : null}
        <View
          style={styles.progressCard}
          accessible
          accessibilityRole="progressbar"
          accessibilityLabel="Avancement du Jour J"
          accessibilityValue={{ min: 0, max: 100, now: percent }}
        >
          <Text variant="bodyMedium" style={styles.progressText}>
            {done} sur {plan.steps.length} étapes faites
          </Text>
          <View style={styles.progressTrack}>
            <View style={[styles.progressFill, { width: `${percent}%` }]} />
          </View>
        </View>
        <AiContentNotice source={plan.source} />
        {toggle.isError ? (
          <Text variant="caption" style={styles.toggleError} accessibilityRole="alert">
            {getApiErrorMessage(toggle.error, "Impossible d'enregistrer cette étape. Réessaie.")}
          </Text>
        ) : null}

        {groupSteps(plan.steps, now).map((group) => (
          <View key={group.window} style={styles.group}>
            <Text variant="heading3" style={styles.groupTitle} accessibilityRole="header">
              {STEP_WINDOW_LABELS[group.window]}
            </Text>
            {group.steps.map((step) => (
              <DepartureStep
                key={step.id}
                step={step}
                checked={step.checked}
                isPast={!departed && isPastStep(step.dueAt, now)}
                onToggle={() => toggle.mutate({ stepId: step.id, checked: !step.checked })}
              />
            ))}
          </View>
        ))}
      </ScrollView>
    </ScreenWrapper>
  );
}

const styles = StyleSheet.create({
  screen: { backgroundColor: colors.bg },
  toggleError: { color: '#B91C1C' },
  header: {
    backgroundColor: colors.darkBlue,
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.md,
  },
  headerText: { flex: 1, alignItems: 'center', gap: 2 },
  headerCaption: { color: 'rgba(255,255,255,0.7)' },
  headerTitle: { color: colors.white },
  headerSpacer: { width: 40 },
  list: { padding: spacing.md, gap: spacing.md, paddingBottom: spacing.xxl },
  skeletonItem: { height: 88, borderRadius: radii.md },
  progressCard: { backgroundColor: colors.white, borderRadius: radii.lg, padding: spacing.md, gap: spacing.sm },
  progressText: { color: colors.darkBlue },
  progressTrack: { height: 8, borderRadius: radii.full, backgroundColor: '#E5E7EB', overflow: 'hidden' },
  progressFill: { height: '100%', borderRadius: radii.full, backgroundColor: colors.goldLight },
  preview: {
    flexDirection: 'row',
    gap: spacing.sm,
    backgroundColor: '#FFFBEB',
    borderColor: '#FDE68A',
    borderWidth: 1,
    borderRadius: radii.lg,
    padding: spacing.md,
  },
  previewText: { flex: 1, gap: 2 },
  previewTitle: { color: colors.darkBlue },
  previewCaption: { color: '#374151' },
  locked: {
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.white,
    borderRadius: radii.lg,
    padding: spacing.lg,
  },
  lockedTitle: { color: colors.darkBlue, textAlign: 'center' },
  lockedText: { color: '#4B5563', textAlign: 'center' },
  lockedBadge: {
    marginTop: spacing.xs,
    backgroundColor: '#FFFBEB',
    borderColor: '#FDE68A',
    borderWidth: 1,
    borderRadius: radii.full,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
  },
  lockedBadgeText: { color: '#92400E', fontWeight: '600' },
  group: { gap: spacing.sm },
  groupTitle: { color: colors.darkBlue },
});
