import React, { useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { FAB } from '@/design-system/components/actions/FAB';
import { EmptyState } from '@/design-system/components/feedback/EmptyState';
import { Skeleton } from '@/design-system/components/feedback/Skeleton';
import { SearchBar } from '@/design-system/components/forms/SearchBar';
import { ScreenWrapper } from '@/design-system/components/layout/ScreenWrapper';
import { Icon } from '@/design-system/primitives/Icon';
import { Text } from '@/design-system/primitives/Text';
import { colors, spacing } from '@/design-system/tokens';
import type { B2CStackParamList } from '@/navigation/types';
import { CategorySection } from '../components/CategorySection';
import { DocumentsLockGate } from '../components/DocumentsLockGate';
import { DocumentsSettingsSheet } from '../components/DocumentsSettingsSheet';
import { OfflineBanner } from '../components/OfflineBanner';
import { SourceSheet } from '../components/SourceSheet';
import { useAddDocument } from '../hooks/useAddDocument';
import { useDocuments, useDocumentUsage } from '../hooks/useDocuments';
import { useOfflineDocuments } from '../hooks/useOfflineDocuments';
import type { UserDocument } from '../types/document.types';
import { formatFileSize } from '../utils/format';

export function DocumentsScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<B2CStackParamList>>();
  const [query, setQuery] = useState('');
  const [settingsVisible, setSettingsVisible] = useState(false);
  const { sections, documents, mobilityId, isLoading, isError, refetch, isRefetching, isOnline, showingOfflineCopies } =
    useDocuments(query);
  const offline = useOfflineDocuments();
  const { data: usage } = useDocumentUsage();
  const add = useAddDocument();
  const searching = query.trim().length > 0;

  const open = (document: UserDocument) => navigation.navigate('DocumentDetail', { documentId: document.id });

  const renderContent = () => {
    if (!mobilityId) {
      return (
        <EmptyState
          title="Aucune mobilité configurée"
          message="Crée ta mobilité pour ranger tes documents de voyage au même endroit."
          ctaLabel="Créer ma mobilité"
          onCta={() => navigation.navigate('CreateMobility')}
        />
      );
    }
    if (isLoading) {
      return (
        <View style={styles.skeletons} accessibilityLabel="Chargement des documents">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} height={66} borderRadius={14} />
          ))}
        </View>
      );
    }
    if (isError) {
      return (
        <EmptyState
          title="Impossible de charger tes documents"
          message="Vérifie ta connexion puis réessaie."
          ctaLabel="Réessayer"
          onCta={() => void refetch()}
        />
      );
    }
    if (searching && sections.length === 0) {
      return <EmptyState title="Aucun résultat" message={`Aucun document ne correspond à « ${query.trim()} ».`} />;
    }
    return sections.map((section) => (
      <CategorySection
        key={section.category}
        section={section}
        onOpen={open}
        isAvailableOffline={offline.isAvailable}
        isOnline={isOnline}
      />
    ));
  };

  const back = navigation.canGoBack() ? () => navigation.goBack() : undefined;

  return (
    <ScreenWrapper style={styles.screen}>
      <DocumentsLockGate onBack={back}>
        <View style={styles.header}>
          <View style={styles.titleRow}>
            {back ? (
              <TouchableOpacity onPress={back} accessibilityRole="button" accessibilityLabel="Retour" hitSlop={8}>
                <Icon name="ChevronLeft" size={24} color={colors.darkBlue} />
              </TouchableOpacity>
            ) : null}
            <View style={styles.titles}>
              <Text style={styles.title} accessibilityRole="header">Documents</Text>
              <Text variant="caption" style={styles.subtitle}>Stockage sécurisé · Accès hors-ligne</Text>
            </View>
            <TouchableOpacity
              onPress={() => setSettingsVisible(true)}
              accessibilityRole="button"
              accessibilityLabel="Sécurité des documents"
              hitSlop={8}
            >
              <Icon name="ShieldCheck" size={22} color={colors.darkBlue} />
            </TouchableOpacity>
          </View>
          {mobilityId && documents.length > 0 ? (
            <SearchBar value={query} onChangeText={setQuery} placeholder="Rechercher un document..." />
          ) : null}
        </View>

        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          refreshControl={
            mobilityId ? <RefreshControl refreshing={isRefetching} onRefresh={() => void refetch()} /> : undefined
          }
        >
          {mobilityId && (!isOnline || showingOfflineCopies) ? (
            <OfflineBanner count={offline.count} serverDown={isOnline} />
          ) : null}
          {renderContent()}
          {usage && isOnline && mobilityId && !isLoading && !isError ? (
            <View style={styles.usage}>
              <Icon name="Lock" size={12} color={colors.gray400} />
              <Text variant="caption" style={styles.usageText}>
                Chiffré · {formatFileSize(usage.usedBytes)} utilisés sur {formatFileSize(usage.quotaBytes)}
              </Text>
            </View>
          ) : null}
        </ScrollView>

        {mobilityId ? (
          <FAB
            variant="primary"
            onPress={add.open}
            disabled={add.isPicking || !isOnline}
            accessibilityLabel={isOnline ? 'Ajouter un document' : 'Ajouter un document (connexion requise)'}
          />
        ) : null}
        <SourceSheet visible={add.sheetVisible} onClose={add.close} onSelect={add.select} onDismiss={add.onSheetDismissed} />
        <DocumentsSettingsSheet visible={settingsVisible} onClose={() => setSettingsVisible(false)} />
      </DocumentsLockGate>
    </ScreenWrapper>
  );
}

const styles = StyleSheet.create({
  screen: { backgroundColor: colors.bg },
  header: {
    backgroundColor: colors.white,
    paddingHorizontal: spacing.lg - 4,
    paddingTop: spacing.sm,
    paddingBottom: spacing.md - 2,
    gap: spacing.md - 2,
    borderBottomWidth: 1,
    borderBottomColor: colors.gray100,
  },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  titles: { flex: 1 },
  title: { fontSize: 22, lineHeight: 28, fontWeight: '800', color: colors.darkBlue },
  subtitle: { color: colors.gray400 },
  content: { padding: spacing.lg - 4, paddingBottom: 110, flexGrow: 1 },
  skeletons: { gap: spacing.sm },
  usage: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, marginTop: spacing.sm },
  usageText: { color: colors.gray400 },
});
