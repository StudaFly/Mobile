import React from 'react';
import { Alert, StyleSheet, TouchableOpacity, View } from 'react-native';
import { Text } from '@/design-system/primitives/Text';
import { colors, radii, spacing } from '@/design-system/tokens';
import { getApiErrorMessage } from '@/core/api/errors';
import { CONTENT_LOCALES, CONTENT_LOCALE_LABELS, useContentLanguage } from '../hooks/useContentLanguage';

export function ContentLanguagePicker() {
  const { current, change } = useContentLanguage();

  return (
    <View style={styles.container}>
      <Text variant="bodyMedium" style={styles.title}>Langue du contenu</Text>
      <Text variant="caption" style={styles.subtitle}>
        Guide, conseils, Jour J et tâches de tes prochaines mobilités. Les tâches déjà créées gardent leur langue.
      </Text>
      <View style={styles.options} accessibilityRole="radiogroup" accessibilityLabel="Langue du contenu">
        {CONTENT_LOCALES.map((locale) => {
          const selected = current === locale;
          return (
            <TouchableOpacity
              key={locale}
              style={[styles.option, selected && styles.optionSelected]}
              disabled={change.isPending}
              onPress={() => {
                if (selected) return;
                change.mutate(locale, { onError: (err) => Alert.alert('Erreur', getApiErrorMessage(err)) });
              }}
              accessibilityRole="radio"
              accessibilityState={{ checked: selected, disabled: change.isPending }}
              accessibilityLabel={CONTENT_LOCALE_LABELS[locale]}
            >
              <Text variant="label" style={[styles.optionText, selected && styles.optionTextSelected]}>
                {CONTENT_LOCALE_LABELS[locale]}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { paddingHorizontal: spacing.md, paddingVertical: spacing.md, gap: spacing.xs },
  title: { color: colors.darkBlue },
  subtitle: { color: colors.textMuted },
  options: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.sm },
  option: {
    flex: 1,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.md,
    borderWidth: 2,
    borderColor: '#E5E7EB',
    backgroundColor: colors.white,
  },
  optionSelected: { borderColor: colors.gold, backgroundColor: '#FDF6E7' },
  optionText: { color: '#374151' },
  optionTextSelected: { color: colors.darkBlue },
});
