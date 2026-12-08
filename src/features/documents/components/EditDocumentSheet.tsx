import React, { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button } from '@/design-system/components/actions/Button';
import { TextInput } from '@/design-system/components/forms/TextInput';
import { BottomSheet } from '@/design-system/components/overlays/BottomSheet';
import { Text } from '@/design-system/primitives/Text';
import { colors, spacing } from '@/design-system/tokens';
import type { DocumentCategory, UpdateDocumentPayload, UserDocument } from '../types/document.types';
import { CategoryChips } from './CategoryChips';
import { ExpiryField } from './ExpiryField';

interface EditDocumentSheetProps {
  document: UserDocument;
  visible: boolean;
  isSaving: boolean;
  onClose: () => void;
  onSave: (payload: UpdateDocumentPayload) => void;
}

export function EditDocumentSheet({ document, visible, isSaving, onClose, onSave }: EditDocumentSheetProps) {
  const [name, setName] = useState(document.displayName);
  const [category, setCategory] = useState<DocumentCategory>(document.category);
  const [expiresAt, setExpiresAt] = useState<string | null>(document.expiresAt);

  // Opening the sheet starts from the saved values.
  useEffect(() => {
    if (!visible) return;
    setName(document.displayName);
    setCategory(document.category);
    setExpiresAt(document.expiresAt);
  }, [visible, document]);

  const trimmed = name.trim();

  /** Only what changed is sent. */
  const save = () => {
    const payload: UpdateDocumentPayload = {};
    if (trimmed !== document.displayName) payload.displayName = trimmed;
    if (category !== document.category) payload.category = category;
    if (expiresAt !== document.expiresAt) payload.expiresAt = expiresAt;
    if (Object.keys(payload).length === 0) onClose();
    else onSave(payload);
  };

  return (
    <BottomSheet visible={visible} onClose={onClose} title="Modifier le document">
      <View style={styles.form}>
        <TextInput label="Nom du document" value={name} onChangeText={setName} maxLength={120} />
        <View style={styles.block}>
          <Text variant="label" style={styles.label}>Catégorie</Text>
          <CategoryChips value={category} onChange={setCategory} />
        </View>
        <ExpiryField value={expiresAt} onChange={setExpiresAt} />
        <Button label="Enregistrer" onPress={save} disabled={!trimmed || isSaving} isLoading={isSaving} fullWidth />
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  form: { gap: spacing.md },
  block: { gap: spacing.sm },
  label: { color: colors.gray800 },
});
