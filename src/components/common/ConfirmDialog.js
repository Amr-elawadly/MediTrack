import React from 'react';
import { Modal, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Animated from 'react-native-reanimated';
import { DURATION, popIn, useMotion } from '../../animations';
import { useAppTheme } from '../../hooks/useAppTheme';
import { useTranslation } from '../../hooks/useTranslation';
import { AppButton } from './AppButton';

/**
 * Clean centered confirmation dialog for destructive or key user actions.
 */
export function ConfirmDialog({
  visible,
  title,
  message,
  confirmLabel,
  cancelLabel,
  destructive = false,
  onConfirm,
  onCancel,
}) {
  const { colors, typography, spacing, radius } = useAppTheme();
  const { rowStyle, t } = useTranslation();
  const { reduceMotion } = useMotion();

  if (!visible) return null;

  return (
    <Modal transparent animationType="fade" visible={visible} onRequestClose={onCancel}>
      <View style={styles.backdrop}>
        <Animated.View
          entering={reduceMotion ? undefined : popIn(0, DURATION.fast)}
          style={[
            styles.dialog,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
              borderRadius: radius.xl,
              padding: spacing.lg,
            },
          ]}
        >
          <View
            style={[
              styles.iconCircle,
              {
                backgroundColor: destructive ? colors.statusMissedBg : colors.secondarySoft,
              },
            ]}
          >
            <Ionicons
              name={destructive ? 'trash-outline' : 'help-circle-outline'}
              size={28}
              color={destructive ? colors.statusMissed : colors.secondary}
            />
          </View>

          <Text style={[typography.h3, styles.centeredText, { color: colors.textPrimary, marginTop: spacing.md }]}>
            {title}
          </Text>
          <Text style={[typography.bodySmall, styles.centeredText, { color: colors.textSecondary, marginTop: spacing.sm }]}>
            {message}
          </Text>

          <View style={[styles.actions, rowStyle, { marginTop: spacing.lg }]}>
            <AppButton
              title={cancelLabel || t('common.cancel')}
              variant="outline"
              onPress={onCancel}
              style={{ flex: 1 }}
            />
            <AppButton
              title={confirmLabel || t('common.confirm')}
              variant={destructive ? 'danger' : 'primary'}
              onPress={onConfirm}
              style={{ flex: 1 }}
            />
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(11, 45, 91, 0.52)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  dialog: {
    width: '100%',
    maxWidth: 360,
    borderWidth: 1,
    alignItems: 'center',
  },
  iconCircle: {
    width: 58,
    height: 58,
    borderRadius: 29,
    alignItems: 'center',
    justifyContent: 'center',
  },
  centeredText: {
    textAlign: 'center',
  },
  actions: {
    width: '100%',
    gap: 10,
  },
});
