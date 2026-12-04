import React, { useState } from 'react';
import { Alert, ScrollView, StyleSheet, Switch, View } from 'react-native';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Button } from '@/design-system/components/actions/Button';
import { EmptyState } from '@/design-system/components/feedback/EmptyState';
import { Skeleton } from '@/design-system/components/feedback/Skeleton';
import { Header } from '@/design-system/components/layout/Header';
import { ScreenWrapper } from '@/design-system/components/layout/ScreenWrapper';
import { Icon } from '@/design-system/primitives/Icon';
import { Text } from '@/design-system/primitives/Text';
import { colors, radii, shadows, spacing } from '@/design-system/tokens';
import { useIsOnline } from '@/core/network/network';
import type { B2CStackParamList } from '@/navigation/types';
import { DOCUMENT_CATEGORY_META } from '../categoryMeta';
import { DocumentPreview } from '../components/DocumentPreview';
import { DocumentsLockGate } from '../components/DocumentsLockGate';
import { EditDocumentSheet } from '../components/EditDocumentSheet';
import { useDocumentMutations } from '../hooks/useDocumentMutations';
import { useDocumentPreview } from '../hooks/useDocumentPreview';
import { useDocument } from '../hooks/useDocuments';
import { useOfflineDocuments } from '../hooks/useOfflineDocuments';
import { NotEnoughSpaceError } from '../services/offlineStore';
import type { UpdateDocumentPayload } from '../types/document.types';
import { documentErrorMessage } from '../utils/errors';
import { formatFileSize, formatLongDate, formatShortDate, statusInfo } from '../utils/format';

type Route = RouteProp<B2CStackParamList, 'DocumentDetail'>;

function InfoRow({ label, value, color }: { label: string; value: string; color?: string }) {
  return (
    <View style={styles.infoRow} accessible accessibilityLabel={`${label} : ${value}`}>
      <Text variant="caption" style={styles.infoLabel}>{label}</Text>
      <Text variant="bodyMedium" style={[styles.infoValue, color ? { color } : null]}>{value}</Text>
    </View>
  );
}

export function DocumentDetailScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<B2CStackParamList>>();
  return (
    <ScreenWrapper>
      <DocumentsLockGate onBack={() => navigation.goBack()}>
        <DocumentDetail />
      </DocumentsLockGate>
    </ScreenWrapper>
  );
}

function DocumentDetail() {
  const navigation = useNavigation<NativeStackNavigationProp<B2CStackParamList>>();
  const { params } = useRoute<Route>();
  const { data: document, isLoading, isError, refetch } = useDocument(params.documentId);
  const preview = useDocumentPreview(document);
  const { update, remove } = useDocumentMutations();
  const [editing, setEditing] = useState(false);
  const isOnline = useIsOnline();
  const offline = useOfflineDocuments();

  const back = () => navigation.goBack();

  if (isLoading) {
    return (
      <>
        <Header title="Document" onBack={back} />
        <View style={styles.content}>
          <Skeleton height={360} borderRadius={radii.lg} />
          <Skeleton height={120} borderRadius={radii.lg} />
        </View>
      </>
    );
  }

  if (isError || !document) {
    return (
      <>
        <Header title="Document" onBack={back} />
        <EmptyState
          title="Document introuvable"
          message={isOnline ? 'Il a peut-être été supprimé, ou la connexion a échoué.' : "Hors connexion, et ce document n'est pas disponible hors-ligne."}
          ctaLabel="Réessayer"
          onCta={() => void refetch()}
        />
      </>
    );
  }

  const status = statusInfo(document.status, document.daysUntilExpiry);
  const availableOffline = offline.isAvailable(document.id);
  const savingOffline = offline.isSaving(document.id);

  const toggleOffline = (keep: boolean) => {
    if (!keep) {
      offline.remove(document.id);
      return;
    }
    offline.makeAvailable(document).catch((error) =>
      Alert.alert(
        "Le document n'a pas été enregistré sur ce téléphone",
        error instanceof NotEnoughSpaceError
          ? "Il n'y a plus assez d'espace sur ton téléphone."
          : 'Vérifie ta connexion puis réessaie.',
      ),
    );
  };
  const category = DOCUMENT_CATEGORY_META[document.category];

  const save = (payload: UpdateDocumentPayload) =>
    update.mutate(
      { id: document.id, payload },
      {
        onSuccess: () => setEditing(false),
        onError: (error) => Alert.alert("Les modifications n'ont pas été enregistrées", documentErrorMessage(error)),
      },
    );

  const confirmDelete = () =>
    Alert.alert(
      'Supprimer le document ?',
      `« ${document.displayName} » sera définitivement supprimé. Cette action est irréversible.`,
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Supprimer',
          style: 'destructive',
          onPress: () =>
            remove.mutate(document, {
              onSuccess: back,
              onError: (error) => Alert.alert("Le document n'a pas été supprimé", documentErrorMessage(error)),
            }),
        },
      ],
    );

  return (
    <>
      <Header title={document.displayName} onBack={back} />
      <ScrollView contentContainerStyle={styles.content}>
        {params.justAdded ? (
          <View style={styles.success} accessibilityLiveRegion="polite">
            <Icon name="CircleCheck" size={16} color={colors.success} />
            <Text variant="label" style={styles.successText}>Document ajouté et chiffré</Text>
          </View>
        ) : null}

        <DocumentPreview
          uri={preview.uri}
          mimeType={document.mimeType}
          status={preview.status}
          onRetry={preview.retry}
          errorMessage={!isOnline && !availableOffline ? "Hors connexion : ce document n'est pas disponible hors-ligne." : undefined}
        />

        <View style={styles.card}>
          <View style={styles.offlineRow}>
            <View style={styles.offlineTexts}>
              <Text variant="bodyMedium" style={styles.offlineLabel}>Disponible hors-ligne</Text>
              <Text variant="caption" style={styles.infoLabel}>
                {savingOffline
                  ? 'Enregistrement chiffré sur ce téléphone…'
                  : 'Copie chiffrée sur ce téléphone, consultable sans connexion.'}
              </Text>
            </View>
            <Switch
              value={availableOffline || savingOffline}
              onValueChange={toggleOffline}
              disabled={savingOffline || (!isOnline && !availableOffline)}
              accessibilityLabel="Disponible hors-ligne"
              trackColor={{ true: colors.blue, false: colors.gray200 }}
            />
          </View>
        </View>

        <View style={styles.card}>
          <InfoRow label="Catégorie" value={`${category.emoji} ${category.label}`} />
          <InfoRow
            label="Validité"
            value={document.expiresAt ? `${status.label} · ${formatLongDate(document.expiresAt)}` : status.label}
            color={document.expiresAt ? status.color : undefined}
          />
          <InfoRow label="Taille" value={formatFileSize(document.sizeBytes)} />
          <InfoRow label="Ajouté le" value={formatShortDate(document.createdAt)} />
          {document.checklistTaskId ? <InfoRow label="Checklist" value="Lié à une tâche" /> : null}
        </View>

        {document.status === 'expired' || document.status === 'expiring_soon' ? (
          <View style={[styles.alert, { backgroundColor: status.bg }]}>
            <Icon name={status.icon} size={16} color={status.color} />
            <Text variant="caption" style={styles.alertText}>
              Pense à le renouveler, puis ajoute la nouvelle version ou mets à jour sa date d'expiration.
            </Text>
          </View>
        ) : null}

        <View style={styles.actions}>
          <Button label="Modifier" variant="secondary" onPress={() => setEditing(true)} disabled={!isOnline} fullWidth />
          <Button
            label="Supprimer"
            variant="danger"
            onPress={confirmDelete}
            isLoading={remove.isPending}
            disabled={!isOnline}
            fullWidth
          />
          {!isOnline ? (
            <Text variant="caption" style={styles.offlineHint}>Connexion requise pour modifier ou supprimer.</Text>
          ) : null}
        </View>
      </ScrollView>

      <EditDocumentSheet
        document={document}
        visible={editing}
        isSaving={update.isPending}
        onClose={() => setEditing(false)}
        onSave={save}
      />
    </>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.lg - 4, gap: spacing.md, paddingBottom: spacing.xxl },
  success: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.md - 4,
    borderRadius: radii.md,
    backgroundColor: colors.successLight,
  },
  successText: { color: colors.success },
  card: { backgroundColor: colors.white, borderRadius: radii.lg, padding: spacing.md, gap: spacing.md - 4, ...shadows.sm },
  infoRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.md },
  infoLabel: { color: colors.gray600 },
  infoValue: { color: colors.darkBlue, flexShrink: 1, textAlign: 'right', fontSize: 14 },
  alert: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, padding: spacing.md - 4, borderRadius: radii.md },
  alertText: { flex: 1, color: colors.gray800 },
  actions: { gap: spacing.sm },
  offlineRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  offlineTexts: { flex: 1 },
  offlineLabel: { color: colors.darkBlue, fontSize: 14 },
  offlineHint: { color: colors.gray600, textAlign: 'center' },
});
