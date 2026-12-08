import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from '@/design-system/primitives/Text';
import { colors, radii, spacing } from '@/design-system/tokens';
import { DOCUMENT_CATEGORY_META } from '../categoryMeta';
import type { UserDocument } from '../types/document.types';
import type { DocumentSection } from '../utils/format';
import { DocumentCard } from './DocumentCard';

interface CategorySectionProps {
  section: DocumentSection;
  onOpen: (document: UserDocument) => void;
  isAvailableOffline?: (documentId: string) => boolean;
  isOnline?: boolean;
}

export function CategorySection({ section, onOpen, isAvailableOffline = () => false, isOnline = true }: CategorySectionProps) {
  const meta = DOCUMENT_CATEGORY_META[section.category];
  const count = section.documents.length;

  return (
    <View style={styles.section}>
      <View style={styles.header}>
        <Text style={styles.emoji}>{meta.emoji}</Text>
        <Text variant="label" style={styles.title} accessibilityRole="header">
          {meta.label}
        </Text>
        <View style={[styles.count, { backgroundColor: `${meta.color}1A` }]}>
          <Text variant="caption" style={[styles.countText, { color: meta.color }]}>
            {count}
          </Text>
        </View>
      </View>
      {count === 0 ? (
        <View style={styles.empty}>
          <Text variant="caption" style={styles.emptyText}>
            Aucun document · Appuie sur + pour ajouter
          </Text>
        </View>
      ) : (
        <View style={styles.list}>
          {section.documents.map((document) => (
            <DocumentCard
              key={document.id}
              document={document}
              onPress={onOpen}
              availableOffline={isAvailableOffline(document.id)}
              unavailable={!isOnline && !isAvailableOffline(document.id)}
            />
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { marginBottom: spacing.lg - 4 },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: spacing.sm + 2 },
  emoji: { fontSize: 16 },
  title: { color: colors.darkBlue, fontSize: 14, fontWeight: '700', flex: 1 },
  count: { minWidth: 22, paddingHorizontal: 6, borderRadius: radii.full, alignItems: 'center' },
  countText: { fontWeight: '700' },
  list: { gap: spacing.sm },
  empty: {
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: colors.gray200,
    borderRadius: radii.md,
    paddingVertical: spacing.md,
    alignItems: 'center',
  },
  emptyText: { color: colors.gray400 },
});
