import React from 'react';
import { StyleSheet, TouchableOpacity, View } from 'react-native';
import { Text } from '@/design-system/primitives/Text';
import { colors, radii, spacing } from '@/design-system/tokens';
import { DOCUMENT_CATEGORIES, DOCUMENT_CATEGORY_META } from '../categoryMeta';
import type { DocumentCategory } from '../types/document.types';

interface CategoryChipsProps {
  value: DocumentCategory;
  onChange: (category: DocumentCategory) => void;
}

export function CategoryChips({ value, onChange }: CategoryChipsProps) {
  return (
    <View style={styles.row} accessibilityRole="radiogroup">
      {DOCUMENT_CATEGORIES.map((category) => {
        const meta = DOCUMENT_CATEGORY_META[category];
        const selected = category === value;
        return (
          <TouchableOpacity
            key={category}
            style={[styles.chip, selected && { backgroundColor: meta.color, borderColor: meta.color }]}
            onPress={() => onChange(category)}
            accessibilityRole="radio"
            accessibilityState={{ checked: selected }}
            accessibilityLabel={meta.label}
          >
            <Text variant="label" style={selected ? styles.textSelected : styles.text}>
              {meta.emoji} {meta.label}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  chip: {
    borderRadius: radii.full,
    borderWidth: 1,
    borderColor: colors.gray200,
    backgroundColor: colors.white,
    paddingHorizontal: spacing.md - 4,
    paddingVertical: 6,
  },
  text: { color: colors.gray800 },
  textSelected: { color: colors.white },
});
