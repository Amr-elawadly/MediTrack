import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { ScreenTransitionView } from '../animations';
import { BRAND_COLORS } from '../constants/colors';
import { AppHeader } from '../components/common/AppHeader';
import { AppCard } from '../components/common/AppCard';
import { useAppTheme } from '../hooks/useAppTheme';
import { useTranslation } from '../hooks/useTranslation';

/**
 * About MediTrack Screen with offline privacy summary and medical disclaimer.
 */
export function AboutScreen() {
  const { colors, typography, spacing } = useAppTheme();
  const { rowStyle, textStyle, t } = useTranslation();

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <AppHeader title={t('about.title')} showBack />

      <ScreenTransitionView>
        <ScrollView
          contentContainerStyle={{
            padding: spacing.base,
            gap: spacing.base,
            paddingBottom: spacing.xxl,
          }}
        >
        {/* Brand Identity Card */}
        <AppCard style={styles.brandCard}>
          <View style={[styles.logoBox, { backgroundColor: BRAND_COLORS.navy }]}>
            <MaterialCommunityIcons name="pill" size={34} color={BRAND_COLORS.tealLight} />
          </View>
          <Text style={[typography.h2, { color: colors.textPrimary, marginTop: spacing.md }]}>
            {t('appName')}
          </Text>
          <Text style={[typography.bodySmall, { color: colors.secondary, fontWeight: '600', marginTop: 2 }]}>
            {t('about.tagline')}
          </Text>
          <Text
            style={[
              typography.bodySmall,
              styles.centeredText,
              { color: colors.textSecondary, marginTop: spacing.md },
            ]}
          >
            {t('about.description')}
          </Text>
          <Text style={[typography.caption, { color: colors.textMuted, marginTop: spacing.md }]}>
            {t('versionLabel', { version: '1.0.0' })}
          </Text>
        </AppCard>

        {/* Offline Privacy Card */}
        <AppCard>
          <View style={[styles.infoRow, rowStyle]}>
            <Ionicons name="shield-checkmark-outline" size={22} color={colors.secondary} />
            <View style={styles.infoText}>
              <Text style={[typography.subtitle, textStyle, { color: colors.textPrimary }]}>
                {t('about.offlineTitle')}
              </Text>
              <Text style={[typography.bodySmall, textStyle, { color: colors.textSecondary, marginTop: 4 }]}>
                {t('about.offlineBody')}
              </Text>
            </View>
          </View>
        </AppCard>

        {/* Medical Disclaimer Card */}
        <AppCard>
          <View style={[styles.infoRow, rowStyle]}>
            <Ionicons name="alert-circle-outline" size={22} color={colors.statusWarning} />
            <View style={styles.infoText}>
              <Text style={[typography.subtitle, textStyle, { color: colors.textPrimary }]}>
                {t('about.disclaimerTitle')}
              </Text>
              <Text style={[typography.bodySmall, textStyle, { color: colors.textSecondary, marginTop: 4 }]}>
                {t('about.disclaimerBody')}
              </Text>
            </View>
          </View>
        </AppCard>
      </ScrollView>
      </ScreenTransitionView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  brandCard: {
    alignItems: 'center',
  },
  logoBox: {
    width: 68,
    height: 68,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  centeredText: {
    textAlign: 'center',
  },
  infoRow: {
    alignItems: 'flex-start',
    gap: 12,
  },
  infoText: {
    flex: 1,
  },
});
