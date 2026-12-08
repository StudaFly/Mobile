import React, { useState } from 'react';
import { ActivityIndicator, Image, StyleSheet, View } from 'react-native';
import Pdf from 'react-native-pdf';
import { Button } from '@/design-system/components/actions/Button';
import { Text } from '@/design-system/primitives/Text';
import { colors, radii, spacing } from '@/design-system/tokens';

interface DocumentPreviewProps {
  uri: string | null;
  mimeType: string;
  status: 'loading' | 'ready' | 'error';
  onRetry?: () => void;
  height?: number;
  /** Replaces the generic error text (e.g. offline without a copy). */
  errorMessage?: string;
}

/** In-app viewer: the file never leaves the app (no external viewer, no share sheet). */
export function DocumentPreview({ uri, mimeType, status, onRetry, height = 360, errorMessage }: DocumentPreviewProps) {
  const [renderFailed, setRenderFailed] = useState(false);
  const failed = status === 'error' || renderFailed;

  return (
    <View style={[styles.frame, { height }]}>
      {failed ? (
        <View style={styles.center}>
          <Text variant="body" style={styles.error}>{errorMessage ?? "Impossible d'afficher le document."}</Text>
          {onRetry && !errorMessage ? (
            <Button
              label="Réessayer"
              variant="secondary"
              onPress={() => {
                setRenderFailed(false);
                onRetry();
              }}
            />
          ) : null}
        </View>
      ) : status === 'loading' || !uri ? (
        <View style={styles.center}>
          <ActivityIndicator color={colors.blue} accessibilityLabel="Chargement du document" />
        </View>
      ) : mimeType === 'application/pdf' ? (
        <Pdf source={{ uri }} style={styles.fill} onError={() => setRenderFailed(true)} trustAllCerts={false} />
      ) : (
        <Image
          source={{ uri }}
          style={styles.fill}
          resizeMode="contain"
          onError={() => setRenderFailed(true)}
          accessibilityIgnoresInvertColors
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { borderRadius: radii.lg, overflow: 'hidden', backgroundColor: colors.gray100 },
  fill: { flex: 1, backgroundColor: colors.gray100 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.md, padding: spacing.lg },
  error: { color: colors.gray600, textAlign: 'center' },
});
