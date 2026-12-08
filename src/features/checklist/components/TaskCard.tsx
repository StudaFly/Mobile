import React, { useState } from 'react';
import { Linking, Pressable, StyleSheet, TouchableOpacity, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import { Checkbox } from '@/design-system/components/forms/Checkbox';
import { Icon } from '@/design-system/primitives/Icon';
import { Text } from '@/design-system/primitives/Text';
import { colors, radii, shadows, spacing } from '@/design-system/tokens';
import { Task, TaskCategory } from '../types/task.types';
import { useReference } from '@/core/reference';
import { AiBadge } from '@/features/guide/components/AiBadge';
import { TaskDocuments } from '@/features/documents';


const DELETE_BUTTON_WIDTH = 88;
const SNAP_THRESHOLD = DELETE_BUTTON_WIDTH / 2;

const CATEGORY_ICONS: Record<TaskCategory, string> = {
  admin: 'FileText',
  finance: 'CreditCard',
  health: 'Heart',
  housing: 'Home',
  practical: 'Smartphone',
};

const CATEGORY_COLORS: Record<TaskCategory, string> = {
  admin: colors.blue,
  finance: colors.goldDark,
  health: colors.danger,
  housing: colors.success,
  practical: colors.warning,
};

const PRIORITY_STYLE: Record<number, { color: string; bg: string } | undefined> = {
  1: { color: colors.danger, bg: '#FEF2F2' },
  2: { color: colors.warning, bg: '#FFFBEB' },
};

interface TaskCardProps {
  task: Task;
  onComplete: (id: string) => void;
  onDelete: (id: string) => void;
}

export function TaskCard({ task, onComplete, onDelete }: TaskCardProps) {
  const translateX = useSharedValue(0);
  const [isOpen, setIsOpen] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);

  const links = task.links ?? [];
  const hasDetails = !!(task.description || task.deadline || links.length || task.documentCategory);

  const categoryColor = CATEGORY_COLORS[task.category];
  const iconName = CATEGORY_ICONS[task.category];
  const { priorityLabel } = useReference();
  const priorityStyle = PRIORITY_STYLE[task.priority];
  const priorityInfo = priorityStyle ? { ...priorityStyle, label: priorityLabel(task.priority) } : undefined;

  const close = () => {
    translateX.value = withSpring(0, { damping: 20, stiffness: 200 });
    setIsOpen(false);
  };

  const open = () => {
    translateX.value = withSpring(-DELETE_BUTTON_WIDTH, { damping: 20, stiffness: 200 });
    setIsOpen(true);
  };

  const gesture = Gesture.Pan()
    .activeOffsetX([-12, 12])
    .failOffsetY([-10, 10])
    .onUpdate((e) => {
      const base = isOpen ? -DELETE_BUTTON_WIDTH : 0;
      const next = base + e.translationX;
      // Only allow sliding left (negative) or recovering
      translateX.value = Math.min(0, next);
    })
    .onEnd((e) => {
      const currentlyOpen = isOpen;
      const translation = e.translationX;

      if (currentlyOpen) {
        // Swipe right enough → close
        if (translation > SNAP_THRESHOLD) {
          runOnJS(close)();
        } else {
          runOnJS(open)();
        }
      } else {
        // Swipe left enough → open
        if (translation < -SNAP_THRESHOLD) {
          runOnJS(open)();
        } else {
          runOnJS(close)();
        }
      }
    });

  const cardStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: translateX.value }],
  }));

  return (
    <View style={styles.wrapper}>
      {/* Delete button — only rendered when card is open */}
      {isOpen && (
        <View style={styles.deleteButtonContainer}>
          <TouchableOpacity
            style={styles.deleteButton}
            onPress={() => onDelete(task.id)}
            activeOpacity={0.8}
          >
            <Icon name="Trash2" size={20} color={colors.white} />
            <Text variant="label" style={styles.deleteButtonText}>Supprimer</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Tap-to-close overlay when card is open */}
      {isOpen && (
        <Pressable style={StyleSheet.absoluteFill} onPress={close} />
      )}

      <GestureDetector gesture={gesture}>
        <Animated.View style={[styles.card, task.isCompleted && styles.cardDone, cardStyle]}>
          {/* Main row */}
          <View style={styles.mainRow}>
            <Checkbox
              checked={task.isCompleted}
              onPress={() => {
                if (isOpen) {
                  close();
                  return;
                }
                onComplete(task.id);
              }}
              size={26}
            />

            <TouchableOpacity
              style={styles.contentTouchable}
              onPress={() => setIsExpanded((v) => !v)}
              activeOpacity={0.7}
            >
              <View style={[styles.iconWrapper, { backgroundColor: `${categoryColor}18` }]}>
                <Icon name={iconName} size={18} color={categoryColor} />
              </View>

              <View style={styles.content}>
                <Text
                  variant="bodyMedium"
                  style={[styles.title, task.isCompleted && styles.titleDone]}
                  numberOfLines={isExpanded ? undefined : 2}
                >
                  {task.title}
                </Text>
                <View style={styles.meta}>
                  {task.deadline && !task.isCompleted && (
                    <View style={styles.deadline}>
                      <Icon name="Clock" size={12} color="#9CA3AF" />
                      <Text variant="caption" style={styles.deadlineText}>
                        {formatDeadline(task.deadline)}
                      </Text>
                    </View>
                  )}
                  {task.isCompleted && (
                    <Text variant="caption" style={styles.completedText}>✓ Terminé</Text>
                  )}
                  {!task.isCompleted && priorityInfo && (
                    <View style={[styles.priorityBadge, { backgroundColor: priorityInfo.bg }]}>
                      <Text variant="caption" style={[styles.priorityText, { color: priorityInfo.color }]}>
                        {priorityInfo.label}
                      </Text>
                    </View>
                  )}
                  {task.source === 'ai' && <AiBadge />}
                </View>
              </View>

              <Icon
                name={isExpanded ? 'ChevronUp' : 'ChevronDown'}
                size={18}
                color="#9CA3AF"
              />
            </TouchableOpacity>
          </View>

          {/* Expanded details */}
          {isExpanded && hasDetails && (
            <View style={styles.details}>
              {task.description && (
                <Text variant="caption" style={styles.detailDescription}>
                  {task.description}
                </Text>
              )}
              {task.deadline && (
                <View style={styles.detailDeadlineRow}>
                  <Icon name="Calendar" size={13} color={categoryColor} />
                  <Text variant="caption" style={[styles.detailDeadlineText, { color: categoryColor }]}>
                    Échéance : {formatFullDate(task.deadline)}
                  </Text>
                </View>
              )}
              {links.length > 0 && (
                <View style={styles.sources}>
                  <Text variant="caption" style={styles.sourcesTitle} accessibilityRole="header">
                    Sources officielles
                  </Text>
                  {links.map((link) => (
                    <TouchableOpacity
                      key={link.url}
                      style={styles.sourceLink}
                      onPress={() => void Linking.openURL(link.url)}
                      accessibilityRole="link"
                      accessibilityLabel={`${link.label}, ouvre le navigateur`}
                    >
                      <Text variant="caption" style={styles.sourceLabel}>{link.label}</Text>
                      <Icon name="ExternalLink" size={13} color={colors.blue} />
                    </TouchableOpacity>
                  ))}
                </View>
              )}
              <TaskDocuments task={task} />
            </View>
          )}
        </Animated.View>
      </GestureDetector>
    </View>
  );
}

function formatFullDate(dateString: string): string {
  const date = new Date(dateString);
  const d = String(date.getDate()).padStart(2, '0');
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const y = date.getFullYear();
  return `${d}/${m}/${y}`;
}

function formatDeadline(dateString: string): string {
  const date = new Date(dateString);
  const now = new Date();
  const diffDays = Math.ceil((date.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
  if (diffDays < 0) return 'En retard';
  if (diffDays === 0) return "Aujourd'hui";
  if (diffDays === 1) return 'Demain';
  return `Dans ${diffDays}j`;
}

const styles = StyleSheet.create({
  wrapper: {
    position: 'relative',
    marginBottom: spacing.sm,
  },
  deleteButtonContainer: {
    position: 'absolute',
    right: 0,
    top: 0,
    bottom: 0,
    width: DELETE_BUTTON_WIDTH,
    borderRadius: radii.md,
    overflow: 'hidden',
  },
  deleteButton: {
    flex: 1,
    backgroundColor: colors.danger,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    borderRadius: radii.md,
  },
  deleteButtonText: {
    color: colors.white,
    fontSize: 12,
  },
  card: {
    flexDirection: 'column',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    backgroundColor: colors.white,
    ...shadows.sm,
  },
  mainRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  chevronBtn: {
    padding: 2,
  },
  contentTouchable: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  details: {
    marginTop: spacing.sm,
    paddingTop: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: '#F3F4F6',
    gap: spacing.xs,
  },
  detailDescription: {
    color: colors.textMuted,
    lineHeight: 18,
  },
  sources: { marginTop: spacing.xs, gap: 2 },
  sourcesTitle: { color: '#4B5563', fontWeight: '600' },
  sourceLink: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44 },
  sourceLabel: { color: colors.blue, flexShrink: 1, textDecorationLine: 'underline' },
  detailDeadlineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  detailDeadlineText: {
    fontSize: 12,
  },
  cardDone: {
    opacity: 0.55,
  },
  iconWrapper: {
    width: 36,
    height: 36,
    borderRadius: radii.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    flex: 1,
    gap: 4,
  },
  title: {
    color: '#1F2937',
  },
  titleDone: {
    textDecorationLine: 'line-through',
    color: colors.textMuted,
  },
  meta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  deadline: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  deadlineText: {
    color: colors.textMuted,
  },
  completedText: {
    color: colors.success,
  },
  priorityBadge: {
    paddingHorizontal: spacing.xs,
    paddingVertical: 2,
    borderRadius: radii.full,
  },
  priorityText: {
    fontSize: 11,
    fontWeight: '700',
  },
});
