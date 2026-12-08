import React, { useState } from 'react';
import { Platform, StyleSheet, Switch, TouchableOpacity, View } from 'react-native';
import DateTimePicker, { DateTimePickerChangeEvent } from '@react-native-community/datetimepicker';
import { Icon } from '@/design-system/primitives/Icon';
import { Text } from '@/design-system/primitives/Text';
import { colors, radii, spacing } from '@/design-system/tokens';
import { formatLongDate, toISODate } from '../utils/format';

interface ExpiryFieldProps {
  /** YYYY-MM-DD, null when the document does not expire. */
  value: string | null;
  onChange: (value: string | null) => void;
}

function inOneYear(): string {
  const date = new Date();
  date.setFullYear(date.getFullYear() + 1);
  return toISODate(date);
}

/** "Has an expiry date" switch + date: reminders are sent 90, 30 and 7 days before. */
export function ExpiryField({ value, onChange }: ExpiryFieldProps) {
  const [picking, setPicking] = useState(false);
  const enabled = value !== null;

  const toggle = (on: boolean) => {
    onChange(on ? inOneYear() : null);
    if (on) setPicking(true);
  };

  const handleChange = (_event: DateTimePickerChangeEvent, selected: Date) => {
    if (Platform.OS === 'android') setPicking(false);
    onChange(toISODate(selected));
  };

  return (
    <View>
      <View style={styles.row}>
        <View style={styles.texts}>
          <Text variant="bodyMedium" style={styles.label}>Date d'expiration</Text>
          <Text variant="caption" style={styles.hint}>On te prévient 90, 30 et 7 jours avant.</Text>
        </View>
        <Switch
          value={enabled}
          onValueChange={toggle}
          accessibilityLabel="Le document a une date d'expiration"
          trackColor={{ true: colors.blue, false: colors.gray200 }}
        />
      </View>
      {enabled && value ? (
        <TouchableOpacity
          style={styles.date}
          onPress={() => setPicking((v) => !v)}
          accessibilityRole="button"
          accessibilityLabel={`Expire le ${formatLongDate(value)}. Modifier la date`}
        >
          <Icon name="Calendar" size={16} color={colors.blue} />
          <Text variant="bodyMedium" style={styles.dateText}>{formatLongDate(value)}</Text>
        </TouchableOpacity>
      ) : null}
      {enabled && value && picking ? (
        <>
          <DateTimePicker
            value={new Date(`${value}T00:00:00`)}
            mode="date"
            display={Platform.OS === 'ios' ? 'spinner' : 'default'}
            onValueChange={handleChange}
            onDismiss={() => setPicking(false)}
            locale="fr-FR"
          />
          {Platform.OS === 'ios' ? (
            <TouchableOpacity style={styles.confirm} onPress={() => setPicking(false)} accessibilityRole="button">
              <Text variant="label" style={styles.confirmText}>Valider la date</Text>
            </TouchableOpacity>
          ) : null}
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  texts: { flex: 1 },
  label: { color: colors.darkBlue },
  hint: { color: colors.gray600 },
  date: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: spacing.sm + 4,
    padding: spacing.md - 4,
    borderRadius: radii.md,
    backgroundColor: colors.infoLight,
  },
  dateText: { color: colors.darkBlue },
  confirm: { alignSelf: 'flex-end', paddingVertical: spacing.sm },
  confirmText: { color: colors.blue },
});
