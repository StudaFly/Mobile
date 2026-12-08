import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native';
import DateTimePicker, { DateTimePickerChangeEvent } from '@react-native-community/datetimepicker';
import { Icon } from '@/design-system/primitives/Icon';
import { Text } from '@/design-system/primitives/Text';
import { TextInput } from '@/design-system/components/forms/TextInput';
import { Button } from '@/design-system/components/actions/Button';
import { colors, radii, shadows, spacing } from '@/design-system/tokens';
import { TaskCategory, TaskPriority } from '../types/task.types';
import { CreateTaskPayload } from '../services/checklist.service';
import { useReference } from '@/core/reference';
import { CATEGORY_META } from '../categoryMeta';

function formatDate(date: Date): string {
  const d = String(date.getDate()).padStart(2, '0');
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const y = date.getFullYear();
  return `${d}/${m}/${y}`;
}

function toISODate(date: Date): string {
  return date.toISOString().slice(0, 10);
}


// Visual style only: labels come from GET /reference.
const PRIORITY_STYLE: Record<TaskPriority, { color: string; bg: string }> = {
  1: { color: colors.danger, bg: '#FEF2F2' },
  2: { color: colors.warning, bg: '#FFFBEB' },
  3: { color: colors.textMuted, bg: '#F3F4F6' },
};

interface AddTaskModalProps {
  visible: boolean;
  onClose: () => void;
  onSubmit: (payload: CreateTaskPayload) => void;
  isLoading?: boolean;
}

export function AddTaskModal({ visible, onClose, onSubmit, isLoading = false }: AddTaskModalProps) {
  const { taskCategories, taskPriorities } = useReference();
  const CATEGORIES = taskCategories.map((c) => {
    const meta = CATEGORY_META[c.key as TaskCategory];
    return { id: c.key as TaskCategory, label: c.label, icon: meta.iconName, color: meta.color };
  });
  const PRIORITIES = taskPriorities.map((p) => ({
    value: p.value as TaskPriority,
    label: p.label,
    ...PRIORITY_STYLE[p.value as TaskPriority],
  }));
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<TaskCategory>('admin');
  const [priority, setPriority] = useState<TaskPriority>(2);
  const [deadlineDate, setDeadlineDate] = useState<Date | null>(null);
  const [showDatePicker, setShowDatePicker] = useState(false);

  const canSubmit = title.trim().length > 0 && !isLoading;

  const handleDateChange = (_event: DateTimePickerChangeEvent, selected: Date) => {
    if (Platform.OS === 'android') setShowDatePicker(false);
    setDeadlineDate(selected);
  };

  const handleDateDismiss = () => setShowDatePicker(false);

  const handleSubmit = () => {
    if (!canSubmit) return;
    onSubmit({
      title: title.trim(),
      description: description.trim() || undefined,
      category,
      priority,
      deadline: deadlineDate ? toISODate(deadlineDate) : undefined,
    });
    resetForm();
  };

  const handleClose = () => {
    resetForm();
    onClose();
  };

  const resetForm = () => {
    setTitle('');
    setDescription('');
    setCategory('admin');
    setPriority(2);
    setDeadlineDate(null);
    setShowDatePicker(false);
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={handleClose}
      statusBarTranslucent
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.overlay}
      >
        <Pressable style={styles.backdrop} onPress={handleClose} />

        <View style={styles.sheet}>
          {/* Handle */}
          <View style={styles.handle} />

          {/* Header */}
          <View style={styles.header}>
            <Text variant="heading3" style={styles.headerTitle}>Nouvelle tâche</Text>
            <TouchableOpacity onPress={handleClose} style={styles.closeBtn} activeOpacity={0.7}>
              <Icon name="X" size={20} color="#6B7280" />
            </TouchableOpacity>
          </View>

          <ScrollView
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.content}
          >
            {/* Title */}
            <View style={styles.field}>
              <Text variant="label" style={styles.fieldLabel}>TITRE *</Text>
              <TextInput
                placeholder="Ex: Demander mon visa..."
                value={title}
                onChangeText={setTitle}
                autoFocus
              />
            </View>

            {/* Description */}
            <View style={styles.field}>
              <Text variant="label" style={styles.fieldLabel}>DESCRIPTION (optionnel)</Text>
              <TextInput
                placeholder="Détails supplémentaires..."
                value={description}
                onChangeText={setDescription}
                multiline
              />
            </View>

            {/* Category */}
            <View style={styles.field}>
              <Text variant="label" style={styles.fieldLabel}>CATÉGORIE</Text>
              <View style={styles.categoryGrid}>
                {CATEGORIES.map((cat) => {
                  const isSelected = category === cat.id;
                  return (
                    <TouchableOpacity
                      key={cat.id}
                      onPress={() => setCategory(cat.id)}
                      activeOpacity={0.7}
                      style={[
                        styles.categoryChip,
                        isSelected && { backgroundColor: `${cat.color}15`, borderColor: cat.color },
                      ]}
                    >
                      <Icon name={cat.icon} size={14} color={isSelected ? cat.color : colors.textMuted} />
                      <Text
                        variant="label"
                        style={[styles.categoryChipLabel, isSelected && { color: cat.color }]}
                      >
                        {cat.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>

            {/* Priority */}
            <View style={styles.field}>
              <Text variant="label" style={styles.fieldLabel}>PRIORITÉ</Text>
              <View style={styles.priorityRow}>
                {PRIORITIES.map((p) => {
                  const isSelected = priority === p.value;
                  return (
                    <TouchableOpacity
                      key={p.value}
                      onPress={() => setPriority(p.value)}
                      activeOpacity={0.7}
                      style={[
                        styles.priorityChip,
                        isSelected && { backgroundColor: p.bg, borderColor: p.color },
                      ]}
                    >
                      <Text
                        variant="label"
                        style={[styles.priorityChipLabel, isSelected && { color: p.color }]}
                      >
                        {p.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>

            {/* Deadline */}
            <View style={styles.field}>
              <Text variant="label" style={styles.fieldLabel}>DATE LIMITE (optionnel)</Text>
              <TouchableOpacity
                onPress={() => setShowDatePicker(true)}
                activeOpacity={0.7}
                style={styles.dateField}
              >
                <Icon name="Calendar" size={16} color={deadlineDate ? colors.darkBlue : colors.textMuted} />
                <Text
                  variant="body"
                  style={[styles.dateFieldText, !deadlineDate && styles.dateFieldPlaceholder]}
                >
                  {deadlineDate ? formatDate(deadlineDate) : 'jj/mm/aaaa'}
                </Text>
                {deadlineDate && (
                  <TouchableOpacity
                    onPress={() => setDeadlineDate(null)}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  >
                    <Icon name="X" size={16} color="#9CA3AF" />
                  </TouchableOpacity>
                )}
              </TouchableOpacity>
              {showDatePicker && (
                <DateTimePicker
                  value={deadlineDate ?? new Date()}
                  mode="date"
                  display={Platform.OS === 'ios' ? 'spinner' : 'default'}
                  minimumDate={new Date()}
                  onValueChange={handleDateChange}
                  onDismiss={handleDateDismiss}
                />
              )}
              {showDatePicker && Platform.OS === 'ios' && (
                <TouchableOpacity
                  style={styles.dateConfirmBtn}
                  onPress={() => setShowDatePicker(false)}
                >
                  <Text style={styles.dateConfirmText}>Valider</Text>
                </TouchableOpacity>
              )}
            </View>

            {/* Submit */}
            <View style={styles.submitWrapper}>
              <Button
                label="Ajouter la tâche"
                onPress={handleSubmit}
                disabled={!canSubmit}
                isLoading={isLoading}
                fullWidth
              />
            </View>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  backdrop: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(0,0,0,0.4)',
  },
  sheet: {
    backgroundColor: colors.white,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingBottom: spacing.xl,
    maxHeight: '90%',
    ...shadows.lg,
  },
  handle: {
    width: 40,
    height: 4,
    borderRadius: radii.full,
    backgroundColor: '#E5E7EB',
    alignSelf: 'center',
    marginTop: spacing.sm,
    marginBottom: spacing.xs,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  headerTitle: {
    color: colors.darkBlue,
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: radii.full,
    backgroundColor: '#F3F4F6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    padding: spacing.lg,
    gap: spacing.lg,
  },
  field: {
    gap: spacing.sm,
  },
  fieldLabel: {
    color: colors.textMuted,
    letterSpacing: 0.5,
  },
  categoryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  categoryChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.sm,
    paddingVertical: 8,
    borderRadius: radii.full,
    borderWidth: 1.5,
    borderColor: '#E5E7EB',
    backgroundColor: '#F9FAFB',
  },
  categoryChipLabel: {
    color: colors.textMuted,
  },
  priorityRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  priorityChip: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: spacing.sm,
    borderRadius: radii.md,
    borderWidth: 1.5,
    borderColor: '#E5E7EB',
    backgroundColor: '#F9FAFB',
  },
  priorityChipLabel: {
    color: colors.textMuted,
  },
  submitWrapper: {
    marginTop: spacing.xs,
  },
  dateField: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    borderWidth: 1,
    borderColor: colors.controlBorder,
    borderRadius: radii.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 4,
    backgroundColor: '#F9FAFB',
    minHeight: 52,
  },
  dateFieldText: {
    flex: 1,
    color: colors.darkBlue,
    fontSize: 16,
    fontFamily: 'DMSans_400Regular',
  },
  dateFieldPlaceholder: {
    color: colors.textMuted,
  },
  dateConfirmBtn: {
    alignSelf: 'flex-end',
    marginTop: spacing.xs,
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.md,
    backgroundColor: colors.gold,
    borderRadius: radii.md,
  },
  dateConfirmText: {
    color: colors.darkBlue,
    fontWeight: '600',
  },
});
