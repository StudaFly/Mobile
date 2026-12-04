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
import { useCheckedSteps } from '../hooks/useCheckedSteps';
import { useJourJ } from '../hooks/useJourJ';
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
  const { data: plan, mobility, isLoading, isError, error, refetch, isRefetching } = useJourJ();
  const { data: destination } = useActiveDestination();
  const { checked, toggle } = useCheckedSteps(mobility?.id);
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

  const done = plan.steps.filter((step) => checked.has(step.id)).length;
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

        {groupSteps(plan.steps, now).map((group) => (
          <View key={group.window} style={styles.group}>
            <Text variant="heading3" style={styles.groupTitle} accessibilityRole="header">
              {STEP_WINDOW_LABELS[group.window]}
            </Text>
            {group.steps.map((step) => (
              <DepartureStep
                key={step.id}
                step={step}
                checked={checked.has(step.id)}
                isPast={!departed && isPastStep(step.dueAt, now)}
                onToggle={toggle}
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
  group: { gap: spacing.sm },
  groupTitle: { color: colors.darkBlue },
});
