import React, { useState } from 'react';
import { Alert, Image, ScrollView, StyleSheet, Switch, TouchableOpacity, View } from 'react-native';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import Pdf from 'react-native-pdf';
import { Button } from '@/design-system/components/actions/Button';
import { ProgressBar } from '@/design-system/components/data-display/ProgressBar';
import { Checkbox } from '@/design-system/components/forms/Checkbox';
import { TextInput } from '@/design-system/components/forms/TextInput';
import { Header } from '@/design-system/components/layout/Header';
import { ScreenWrapper } from '@/design-system/components/layout/ScreenWrapper';
import { Icon } from '@/design-system/primitives/Icon';
import { Text } from '@/design-system/primitives/Text';
import { colors, radii, spacing } from '@/design-system/tokens';
import { useIsOnline } from '@/core/network/network';
import { useMobilityStore } from '@/features/mobility';
import type { B2CStackParamList } from '@/navigation/types';
import { DOCUMENT_CATEGORY_META } from '../categoryMeta';
import { CategoryChips } from '../components/CategoryChips';
import { ExpiryField } from '../components/ExpiryField';
import { useDocumentMutations } from '../hooks/useDocumentMutations';
import { useDocumentUsage } from '../hooks/useDocuments';
import type { DocumentCategory } from '../types/document.types';
import { documentErrorMessage } from '../utils/errors';
import { formatFileSize, stripExtension } from '../utils/format';

const DEFAULT_MAX_FILE_BYTES = 15 * 1024 * 1024;
const NAME_MAX_LENGTH = 120;

type Route = RouteProp<B2CStackParamList, 'UploadDocument'>;

export function UploadDocumentScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<B2CStackParamList>>();
  const { params } = useRoute<Route>();
  const { file, taskId, taskTitle } = params;
  const mobilityId = useMobilityStore((s) => s.activeMobilityId);
  const { data: usage } = useDocumentUsage();
  const { upload, uploadProgress } = useDocumentMutations();

  const [name, setName] = useState(stripExtension(file.name).slice(0, NAME_MAX_LENGTH));
  const [category, setCategory] = useState<DocumentCategory>(params.category ?? 'other');
  const [expiresAt, setExpiresAt] = useState<string | null>(null);
  const [completeTask, setCompleteTask] = useState(true);
  // Travel documents (passport, visa, insurance) are kept offline by default, until changed by hand.
  const [keepOffline, setKeepOffline] = useState<boolean | null>(null);
  const keep = keepOffline ?? DOCUMENT_CATEGORY_META[category].suggestsExpiry;
  const isOnline = useIsOnline();

  const maxBytes = usage?.maxFileBytes ?? DEFAULT_MAX_FILE_BYTES;
  const size = file.size ?? 0;
  const sizeError =
    size > maxBytes
      ? `Ce fichier fait ${formatFileSize(size)} : la limite est de ${formatFileSize(maxBytes)}.`
      : usage && usage.usedBytes + size > usage.quotaBytes
        ? 'Ton espace de stockage est plein. Supprime un document pour en ajouter un autre.'
        : null;
  const trimmed = name.trim();
  const canSubmit = !!mobilityId && isOnline && trimmed.length > 0 && !sizeError && !upload.isPending;

  const submit = () => {
    if (!canSubmit || !mobilityId) return;
    upload.mutate(
      {
        mobilityId,
        file,
        displayName: trimmed,
        category,
        expiresAt,
        checklistTaskId: taskId ?? null,
        completeTask: !!taskId && completeTask,
        keepOffline: keep,
      },
      {
        onSuccess: (document) => navigation.replace('DocumentDetail', { documentId: document.id, justAdded: true }),
        onError: (error) => Alert.alert("Le document n'a pas été ajouté", documentErrorMessage(error)),
      },
    );
  };

  return (
    <ScreenWrapper>
      <Header title="Nouveau document" onBack={upload.isPending ? undefined : () => navigation.goBack()} />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={styles.preview}>
          {file.mimeType === 'application/pdf' ? (
            <Pdf source={{ uri: file.uri }} style={styles.fill} singlePage trustAllCerts={false} />
          ) : (
            <Image source={{ uri: file.uri }} style={styles.fill} resizeMode="contain" accessibilityLabel="Aperçu du document" />
          )}
        </View>
        <Text variant="caption" style={[styles.fileInfo, sizeError ? styles.error : null]}>
          {sizeError ?? `${file.mimeType === 'application/pdf' ? 'PDF' : 'Image'} · ${formatFileSize(size)}`}
        </Text>

        <TextInput
          label="Nom du document"
          value={name}
          onChangeText={setName}
          maxLength={NAME_MAX_LENGTH}
          placeholder="Ex. Passeport"
          returnKeyType="done"
        />

        <View style={styles.block}>
          <Text variant="label" style={styles.label}>Catégorie</Text>
          <CategoryChips value={category} onChange={setCategory} />
        </View>

        <View style={styles.block}>
          <ExpiryField value={expiresAt} onChange={setExpiresAt} />
          {DOCUMENT_CATEGORY_META[category].suggestsExpiry && expiresAt === null ? (
            <Text variant="caption" style={styles.suggest}>
              Conseillé : ce type de document a souvent une date de validité.
            </Text>
          ) : null}
        </View>

        {taskId ? (
          <View style={styles.task}>
            <View style={styles.taskRow}>
              <Icon name="ListChecks" size={16} color={colors.blue} />
              <Text variant="caption" style={styles.taskText} numberOfLines={2}>
                Lié à la tâche « {taskTitle ?? 'Checklist'} »
              </Text>
            </View>
            <TouchableOpacity
              style={styles.taskRow}
              onPress={() => setCompleteTask((v) => !v)}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: completeTask }}
            >
              <Checkbox checked={completeTask} onPress={() => setCompleteTask((v) => !v)} size={20} />
              <Text variant="body" style={styles.taskCheck}>Marquer la tâche comme faite</Text>
            </TouchableOpacity>
          </View>
        ) : null}

        <View style={styles.offline}>
          <View style={styles.offlineTexts}>
            <Text variant="bodyMedium" style={styles.offlineLabel}>Disponible hors-ligne</Text>
            <Text variant="caption" style={styles.privacyText}>
              Une copie chiffrée sur ce téléphone, même sans réseau à la frontière.
            </Text>
          </View>
          <Switch
            value={keep}
            onValueChange={setKeepOffline}
            accessibilityLabel="Disponible hors-ligne"
            trackColor={{ true: colors.blue, false: colors.gray200 }}
          />
        </View>

        <View style={styles.privacy}>
          <Icon name="Lock" size={14} color={colors.gray600} />
          <Text variant="caption" style={styles.privacyText}>
            Chiffré dès réception. Ni ton école ni l'équipe StudaFly n'y ont accès.
          </Text>
        </View>

        {upload.isPending ? (
          <View style={styles.progress} accessibilityLabel={`Envoi : ${Math.round(uploadProgress * 100)} %`}>
            <ProgressBar progress={uploadProgress * 100} />
            <Text variant="caption" style={styles.progressText}>
              Envoi sécurisé… {Math.round(uploadProgress * 100)} %
            </Text>
          </View>
        ) : null}

        {!isOnline ? (
          <Text variant="caption" style={styles.error}>Hors connexion : reconnecte-toi pour enregistrer ce document.</Text>
        ) : null}

        <Button label="Enregistrer le document" onPress={submit} disabled={!canSubmit} isLoading={upload.isPending} fullWidth />
      </ScrollView>
    </ScreenWrapper>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.lg - 4, gap: spacing.md, paddingBottom: spacing.xxl },
  preview: { height: 260, borderRadius: radii.lg, overflow: 'hidden', backgroundColor: colors.gray100 },
  fill: { flex: 1, backgroundColor: colors.gray100 },
  fileInfo: { color: colors.gray600, textAlign: 'center', marginTop: -spacing.sm },
  error: { color: colors.danger },
  block: { gap: spacing.sm },
  label: { color: colors.gray800 },
  suggest: { color: colors.warning },
  task: { gap: spacing.sm, padding: spacing.md - 4, borderRadius: radii.md, backgroundColor: colors.infoLight },
  taskRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  taskText: { flex: 1, color: colors.darkBlue },
  taskCheck: { color: colors.darkBlue },
  privacy: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  offline: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  offlineTexts: { flex: 1 },
  offlineLabel: { color: colors.darkBlue },
  privacyText: { flex: 1, color: colors.gray600 },
  progress: { gap: spacing.xs },
  progressText: { color: colors.gray600, textAlign: 'center' },
});
