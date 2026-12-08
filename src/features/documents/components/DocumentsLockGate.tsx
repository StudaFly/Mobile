import React, { useEffect, useRef } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { Button } from '@/design-system/components/actions/Button';
import { Icon } from '@/design-system/primitives/Icon';
import { Text } from '@/design-system/primitives/Text';
import { colors, radii, spacing } from '@/design-system/tokens';
import { isLockActive, useDocumentsLock, watchAppState } from '../store/documentsLock.store';

interface DocumentsLockGateProps {
  children: React.ReactNode;
  onBack?: () => void;
}

/** Face ID / fingerprint (or the phone's code) before showing any document. */
export function DocumentsLockGate({ children, onBack }: DocumentsLockGateProps) {
  const { enabled, unlocked, capability, checkCapability, unlock } = useDocumentsLock();
  const prompted = useRef(false);
  const active = isLockActive({ enabled, capability });

  useEffect(() => {
    watchAppState();
    if (!capability) void checkCapability();
  }, [capability, checkCapability]);

  // Asks once on its own; then the button.
  useEffect(() => {
    if (active && !unlocked && !prompted.current) {
      prompted.current = true;
      void unlock();
    }
    if (unlocked) prompted.current = false;
  }, [active, unlocked, unlock]);

  if (enabled && !capability) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.blue} />
      </View>
    );
  }
  if (!active || unlocked) return <>{children}</>;

  return (
    <View style={styles.center}>
      <View style={styles.icon}>
        <Icon name="Lock" size={32} color={colors.darkBlue} />
      </View>
      <Text variant="heading3" style={styles.title} accessibilityRole="header">
        Tes documents sont verrouillés
      </Text>
      <Text variant="body" style={styles.text}>
        Ils restent protégés si quelqu'un d'autre utilise ton téléphone.
      </Text>
      <Button label={`Déverrouiller avec ${capability?.label ?? 'ton code'}`} onPress={() => void unlock()} fullWidth />
      {onBack ? <Button label="Retour" variant="ghost" onPress={onBack} fullWidth /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.xl, gap: spacing.md, backgroundColor: colors.bg },
  icon: {
    width: 72,
    height: 72,
    borderRadius: radii.full,
    backgroundColor: colors.bgB2B,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { color: colors.darkBlue, textAlign: 'center' },
  text: { color: colors.gray600, textAlign: 'center' },
});
