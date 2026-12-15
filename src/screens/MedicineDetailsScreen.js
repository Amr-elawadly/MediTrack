import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Animated from 'react-native-reanimated';
import { ScreenTransitionView, screenSectionIn, useMotion } from '../animations';
import { AppHeader } from '../components/common/AppHeader';
import { AppButton } from '../components/common/AppButton';
import { AppCard } from '../components/common/AppCard';
import { MedicineAvatar } from '../components/common/MedicineAvatar';
import { StatusBadge } from '../components/common/StatusBadge';
import { ConfirmDialog } from '../components/common/ConfirmDialog';
import { EmptyState } from '../components/common/EmptyState';
import { DoseTimelineCard } from '../components/schedule/DoseTimelineCard';
import { useAppTheme } from '../hooks/useAppTheme';
import { useMedicines } from '../hooks/useMedicines';
import { useNow } from '../hooks/useNow';
import { useTranslation } from '../hooks/useTranslation';
import { formatDisplayDate, formatTime12h, toDateKey } from '../utils/dateUtils';
import { getDosesForDate } from '../utils/doseReconciler';

/**
 * Medicine Details Screen: full regimen summary, schedule chips, today's doses, Edit & Delete.
 */
export function MedicineDetailsScreen({ navigation, route }) {
  const { colors, typography, spacing, radius } = useAppTheme();
  const { language, isRTL, rowStyle, textStyle, t } = useTranslation();
  const {
    getMedicineById,
    deleteMedicine,
    doseRecords,
    markDoseTaken,
    openReminderModal,
  } = useMedicines();

  const [confirmDelete, setConfirmDelete] = useState(false);
  const { reduceMotion } = useMotion();
  const now = useNow();

  const medicineId = route?.params?.medicineId;
  const medicine = medicineId ? getMedicineById(medicineId) : null;

  if (!medicine) {
    return (
      <View style={[styles.container, { backgroundColor: colors.background }]}>
        <AppHeader title={t('medicineDetails.title')} showBack />
        <ScreenTransitionView>
          <View style={[styles.centerWrap, { padding: spacing.base }]}>
            <EmptyState
              icon="document-text-outline"
              title={t('medicineDetails.notFound')}
            />
          </View>
        </ScreenTransitionView>
      </View>
    );
  }

  const todayKey = toDateKey(now);
  const isCompleted = Boolean(medicine.endDate && medicine.endDate < todayKey);
  const todayDoses = getDosesForDate([medicine], doseRecords, todayKey, now);
  const frequencyText =
    medicine.dosesPerDay === 1
      ? t('medicines.onceDaily')
      : t('medicines.timesDaily', { count: medicine.dosesPerDay });

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <AppHeader
        title={t('medicineDetails.title')}
        showBack
        rightActions={[
          {
            icon: 'create-outline',
            accessibilityLabel: t('common.edit'),
            onPress: () => navigation.navigate('AddMedicine', { medicineId: medicine.id }),
          },
        ]}
      />

      <ScreenTransitionView>
        <ScrollView
          contentContainerStyle={{
            padding: spacing.base,
            gap: spacing.base,
            paddingBottom: spacing.xxl,
          }}
          showsVerticalScrollIndicator={false}
        >
        {/* Top Overview Card */}
        <AppCard entering={reduceMotion ? undefined : screenSectionIn(0)}>
          <View style={[styles.heroRow, rowStyle]}>
            <MedicineAvatar
              imageUri={medicine.imageUri}
              size={56}
              borderRadius={radius.lg}
              iconSize={30}
            />
            <View style={styles.heroText}>
              <Text style={[typography.h2, textStyle, { color: colors.textPrimary }]}>
                {medicine.name}
              </Text>
              <Text style={[typography.subtitle, textStyle, { color: colors.secondary, marginTop: 2 }]}>
                {medicine.dosage}
              </Text>
            </View>
            <StatusBadge
              status={isCompleted ? 'pending' : 'active'}
              label={isCompleted ? t('status.completed') : t('status.active')}
            />
          </View>

          <View style={[styles.metaGrid, { borderTopColor: colors.border, marginTop: spacing.base, paddingTop: spacing.base }]}>
            <DetailRow
              icon="restaurant-outline"
              label={t('medicineDetails.instructionsLabel')}
              value={t(`instructions.${medicine.instructions || 'none'}`)}
              colors={colors}
              typography={typography}
              rowStyle={rowStyle}
              textStyle={textStyle}
            />
            <DetailRow
              icon="repeat-outline"
              label={t('medicineDetails.frequencyLabel')}
              value={frequencyText}
              colors={colors}
              typography={typography}
              rowStyle={rowStyle}
              textStyle={textStyle}
            />
            <DetailRow
              icon="calendar-outline"
              label={t('medicineDetails.treatmentPeriod')}
              value={`${formatDisplayDate(medicine.startDate, language, { includeWeekday: false })} ${isRTL ? '←' : '→'} ${formatDisplayDate(medicine.endDate, language, { includeWeekday: false })}`}
              colors={colors}
              typography={typography}
              rowStyle={rowStyle}
              textStyle={textStyle}
            />
          </View>
        </AppCard>

        {/* Full Daily Schedule Times */}
        <AppCard entering={reduceMotion ? undefined : screenSectionIn(1)}>
          <Text style={[typography.subtitle, textStyle, { color: colors.textPrimary, marginBottom: spacing.md }]}>
            {t('medicineDetails.fullSchedule')}
          </Text>
          <View style={[styles.chipsRow, rowStyle]}>
            {(medicine.times || []).map((time24, idx) => (
              <View
                key={`${time24}-${idx}`}
                style={[
                  styles.timeChip,
                  rowStyle,
                  { backgroundColor: colors.secondarySoft, borderRadius: radius.md },
                ]}
              >
                <Ionicons name="alarm-outline" size={16} color={colors.primary} />
                <Text style={[typography.bodyMedium, { color: colors.textPrimary, fontWeight: '700' }]}>
                  {formatTime12h(time24, language)}
                </Text>
              </View>
            ))}
          </View>
        </AppCard>

        {/* Today's / Upcoming Doses */}
        <Animated.View
          entering={reduceMotion ? undefined : screenSectionIn(2)}
          style={{ gap: spacing.sm }}
        >
          <Text style={[typography.subtitle, textStyle, { color: colors.textPrimary }]}>
            {t('medicineDetails.upcomingDoses')}
          </Text>

          {todayDoses.length === 0 ? (
            <AppCard>
              <Text style={[typography.bodySmall, textStyle, { color: colors.textSecondary }]}>
                {t('medicineDetails.noUpcomingToday')}
              </Text>
            </AppCard>
          ) : (
            todayDoses.map((dose) => (
              <DoseTimelineCard
                key={dose.id}
                dose={dose}
                onPress={dose.canInteract ? () => openReminderModal(dose) : undefined}
                onMarkTaken={dose.canInteract ? () => markDoseTaken(dose) : undefined}
              />
            ))
          )}
        </Animated.View>

        {/* Action Buttons */}
        <View style={[styles.actionsRow, rowStyle]}>
          <AppButton
            title={t('medicineDetails.editMedicine')}
            variant="outline"
            icon="create-outline"
            onPress={() => navigation.navigate('AddMedicine', { medicineId: medicine.id })}
            style={styles.flexOne}
          />
          <AppButton
            title={t('medicineDetails.deleteMedicine')}
            variant="danger"
            icon="trash-outline"
            onPress={() => setConfirmDelete(true)}
            style={styles.flexOne}
          />
        </View>
        </ScrollView>
      </ScreenTransitionView>

      <ConfirmDialog
        visible={confirmDelete}
        title={t('medicines.deleteTitle')}
        message={t('medicines.deleteMessage', { name: medicine.name })}
        confirmLabel={t('common.delete')}
        destructive
        onCancel={() => setConfirmDelete(false)}
        onConfirm={() => {
          setConfirmDelete(false);
          deleteMedicine(medicine.id);
          navigation.goBack();
        }}
      />
    </View>
  );
}

function DetailRow({ icon, label, value, colors, typography, rowStyle, textStyle }) {
  return (
    <View style={[styles.detailRow, rowStyle]}>
      <Ionicons name={icon} size={18} color={colors.secondary} />
      <Text style={[typography.bodySmall, textStyle, { color: colors.textSecondary, flex: 1 }]}>
        {label}
      </Text>
      <Text style={[typography.bodySmall, { color: colors.textPrimary, fontWeight: '700' }]}>
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  centerWrap: {
    flex: 1,
    justifyContent: 'center',
  },
  heroRow: {
    alignItems: 'center',
    gap: 12,
  },
  heroText: {
    flex: 1,
  },
  metaGrid: {
    borderTopWidth: 1,
    gap: 12,
  },
  detailRow: {
    alignItems: 'center',
    gap: 8,
  },
  chipsRow: {
    flexWrap: 'wrap',
    gap: 8,
  },
  timeChip: {
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  actionsRow: {
    gap: 10,
    marginTop: 4,
  },
  flexOne: {
    flex: 1,
  },
});
