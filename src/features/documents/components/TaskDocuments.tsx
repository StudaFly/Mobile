import React from 'react';
import { StyleSheet, TouchableOpacity, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { B2CStackParamList } from '@/navigation/types';
import { Icon } from '@/design-system/primitives/Icon';
import { Text } from '@/design-system/primitives/Text';
import { colors, radii, spacing } from '@/design-system/tokens';
import { useAddDocument } from '../hooks/useAddDocument';
import { useDocuments } from '../hooks/useDocuments';
import type { DocumentCategory } from '../types/document.types';
import { SourceSheet } from './SourceSheet';

interface TaskDocumentsProps {
  task: { id: string; title: string; documentCategory?: DocumentCategory | null };
}

/** In an expanded checklist task: its documents, and "add the document" for a scan task (US-25). */
export function TaskDocuments({ task }: TaskDocumentsProps) {
  const navigation = useNavigation<NativeStackNavigationProp<B2CStackParamList>>();
  const { documents } = useDocuments();
  const linked = documents.filter((d) => d.checklistTaskId === task.id);
  const add = useAddDocument({
    category: task.documentCategory ?? undefined,
    taskId: task.id,
    taskTitle: task.title,
  });

  if (!task.documentCategory && linked.length === 0) return null;

  return (
    <View style={styles.container}>
      {linked.map((document) => (
        <TouchableOpacity
          key={document.id}
          style={styles.linked}
          onPress={() => navigation.navigate('DocumentDetail', { documentId: document.id })}
          accessibilityRole="button"
          accessibilityLabel={`Ouvrir le document ${document.displayName}`}
        >
          <Icon name="Paperclip" size={14} color={colors.blue} />
          <Text variant="caption" style={styles.linkedText} numberOfLines={1}>
            {document.displayName}
          </Text>
          <Icon name="ChevronRight" size={14} color={colors.gray400} />
        </TouchableOpacity>
      ))}
      {task.documentCategory ? (
        <TouchableOpacity
          style={styles.add}
          onPress={add.open}
          disabled={add.isPicking}
          accessibilityRole="button"
          accessibilityLabel={linked.length ? 'Ajouter un autre document' : 'Ajouter le document'}
        >
          <Icon name="Plus" size={14} color={colors.white} />
          <Text variant="label" style={styles.addText}>
            {linked.length ? 'Ajouter un autre document' : 'Ajouter le document'}
          </Text>
        </TouchableOpacity>
      ) : null}
      <SourceSheet visible={add.sheetVisible} onClose={add.close} onSelect={add.select} onDismiss={add.onSheetDismissed} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing.sm, marginTop: spacing.sm },
  linked: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 6,
    paddingHorizontal: spacing.sm + 2,
    borderRadius: radii.sm,
    backgroundColor: colors.infoLight,
  },
  linkedText: { flex: 1, color: colors.darkBlue },
  add: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    paddingVertical: 6,
    paddingHorizontal: spacing.md - 4,
    borderRadius: radii.full,
    backgroundColor: colors.darkBlue,
  },
  addText: { color: colors.white },
});
