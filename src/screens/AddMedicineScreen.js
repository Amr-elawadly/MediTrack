import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import {
  AnimatedFormInput,
  AnimatedPressable,
  DURATION,
  PRESS_SCALE,
  ScreenTransitionView,
  popIn,
  smoothLayout,
  softFadeIn,
  useMotion,
} from '../animations';
import { AppHeader } from '../components/common/AppHeader';
import { AppButton } from '../components/common/AppButton';
import { AppCard } from '../components/common/AppCard';
import { DateTimeField } from '../components/common/DateTimeField';
import { MedicineAvatar } from '../components/common/MedicineAvatar';
import { DosageUnitSelector } from '../components/medicines/DosageUnitSelector';
import { SchedulePreviewCard } from '../components/medicines/SchedulePreviewCard';
import { useAppTheme } from '../hooks/useAppTheme';
import { useMedicines } from '../hooks/useMedicines';
import { useNow } from '../hooks/useNow';
import { useTranslation } from '../hooks/useTranslation';
import {
  captureMedicinePhoto,
  persistMedicineImage,
  pickMedicinePhotoFromGallery,
} from '../services/imageService';
import { isNativeOcrAvailable, scanMedicineFromImage } from '../services/ocrService';
import {
  addDays,
  combineDateAndTime,
  daysBetween,
  formatTime12h,
  parseDateKey,
  toDateKey,
  toTime24,
} from '../utils/dateUtils';
import {
  calculateEndDateFromDuration,
  generateEqualIntervalSchedule,
} from '../utils/scheduleCalculator';

const INSTRUCTION_KEYS = ['after_food', 'before_food', 'with_food', 'none'];

function getDefaultFirstDoseTime(baseDate = new Date()) {
  const d = new Date(baseDate.getTime() + 10 * 60 * 1000);
  const roundedMins = Math.ceil(d.getMinutes() / 5) * 5;
  if (roundedMins >= 60) {
    d.setHours(d.getHours() + 1, 0, 0, 0);
  } else {
    d.setMinutes(roundedMins, 0, 0);
  }
  return toTime24(d.getHours(), d.getMinutes());
}

/**
 * Add / Edit Medicine Screen with automatic equal 24-hour dose interval calculation,
 * treatment duration / end-date selection, live schedule review, and medical safety notice.
 */
export function AddMedicineScreen({ navigation, route }) {
  const { colors, typography, spacing, radius } = useAppTheme();
  const { language, rowStyle, textStyle, t } = useTranslation();
  const { getMedicineById, addMedicine, updateMedicine } = useMedicines();

  const medicineId = route?.params?.medicineId;
  const existingMed = medicineId ? getMedicineById(medicineId) : null;
  const isEditing = Boolean(existingMed);

  const now = useNow();
  const todayKey = toDateKey(now);

  const [name, setName] = useState(existingMed?.name || '');
  const [imageUri, setImageUri] = useState(existingMed?.imageUri || null);
  const [dosageAmount, setDosageAmount] = useState(existingMed?.dosageAmount || '');
  const [dosageUnit, setDosageUnit] = useState(existingMed?.dosageUnit || 'mg');
  const [instructions, setInstructions] = useState(existingMed?.instructions || 'after_food');
  const [dosesPerDay, setDosesPerDay] = useState(existingMed?.dosesPerDay || 3);
  const [firstDoseTime, setFirstDoseTime] = useState(
    () => existingMed?.firstDoseTime || getDefaultFirstDoseTime(new Date())
  );
  const [startDate, setStartDate] = useState(existingMed?.startDate || todayKey);
  const [durationMode, setDurationMode] = useState('duration');
  const [durationDays, setDurationDays] = useState(
    existingMed ? Math.max(1, daysBetween(existingMed.startDate, existingMed.endDate)) : 7
  );
  const [endDate, setEndDate] = useState(
    existingMed?.endDate || calculateEndDateFromDuration(todayKey, 7)
  );
  const [errorMessage, setErrorMessage] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [saveSucceeded, setSaveSucceeded] = useState(false);
  const [isScanning, setIsScanning] = useState(false);
  const [ocrCandidates, setOcrCandidates] = useState([]);
  const [ocrDetectedDosage, setOcrDetectedDosage] = useState(null);
  const [ocrNotice, setOcrNotice] = useState('');
  const nativeOcrReady = isNativeOcrAvailable();
  const { reduceMotion } = useMotion();
  const saveTimerRef = useRef(null);
  const errorShake = useSharedValue(0);

  useEffect(() => {
    return () => {
      if (saveTimerRef.current) {
        clearTimeout(saveTimerRef.current);
      }
    };
  }, []);

  const triggerErrorShake = () => {
    if (reduceMotion) return;
    errorShake.set(
      withSequence(
        withTiming(-7, { duration: 50 }),
        withTiming(7, { duration: 50 }),
        withTiming(-4, { duration: 45 }),
        withTiming(0, { duration: 45 })
      )
    );
  };

  const errorAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: errorShake.value }],
  }));

  const firstDosePassedToday =
    !isEditing &&
    startDate === todayKey &&
    combineDateAndTime(todayKey, firstDoseTime).getTime() <= now.getTime();

  const effectiveStartDate = firstDosePassedToday ? addDays(todayKey, 1) : startDate;

  const effectiveEndDate = useMemo(() => {
    if (durationMode === 'duration') {
      return calculateEndDateFromDuration(effectiveStartDate, durationDays);
    }
    return endDate < effectiveStartDate ? effectiveStartDate : endDate;
  }, [durationMode, effectiveStartDate, durationDays, endDate]);

  const schedule = useMemo(
    () => generateEqualIntervalSchedule(firstDoseTime, dosesPerDay),
    [firstDoseTime, dosesPerDay]
  );

  const handleDosesStep = (delta) => {
    setDosesPerDay((prev) => Math.max(1, Math.min(6, prev + delta)));
  };

  const handleDurationStep = (delta) => {
    setDurationDays((prev) => Math.max(1, Math.min(365, prev + delta)));
  };

  const handleStartDateChange = (newStart) => {
    setStartDate(newStart);
    if (durationMode === 'date' && endDate < newStart) {
      setEndDate(newStart);
    }
  };

  const runPhotoScan = async (uri, { forceFillName = false } = {}) => {
    setOcrNotice('');
    if (!isNativeOcrAvailable()) {
      setOcrCandidates([]);
      setOcrDetectedDosage(null);
      setOcrNotice(t('addMedicine.scanApkOnlyHint'));
      return;
    }

    setIsScanning(true);
    try {
      const res = await scanMedicineFromImage(uri);
      if (res.status === 'ok') {
        setOcrCandidates(res.candidateNames || []);
        setOcrDetectedDosage(res.detectedDosage || null);
        if (res.suggestedName && (forceFillName || !name.trim())) {
          setName(res.suggestedName);
        }
        if (res.detectedDosage && !dosageAmount.trim()) {
          setDosageAmount(res.detectedDosage.amount);
          setDosageUnit(res.detectedDosage.unit);
        }
      } else {
        setOcrCandidates([]);
        setOcrDetectedDosage(null);
        setOcrNotice(t('addMedicine.scanNoText'));
      }
    } finally {
      setIsScanning(false);
    }
  };

  const handleTakePhoto = async () => {
    const res = await captureMedicinePhoto();
    if (res.status === 'denied') {
      Alert.alert(t('addMedicine.permissionTitle'), t('addMedicine.cameraPermissionDenied'));
    } else if (res.status === 'ok') {
      setImageUri(res.uri);
      await runPhotoScan(res.uri);
    }
  };

  const handleChoosePhoto = async () => {
    const res = await pickMedicinePhotoFromGallery();
    if (res.status === 'denied') {
      Alert.alert(t('addMedicine.permissionTitle'), t('addMedicine.galleryPermissionDenied'));
    } else if (res.status === 'ok') {
      setImageUri(res.uri);
      await runPhotoScan(res.uri);
    }
  };

  const handleRemovePhoto = () => {
    setImageUri(null);
    setOcrCandidates([]);
    setOcrDetectedDosage(null);
    setOcrNotice('');
  };

  const handleSave = async () => {
    if (isSaving || saveSucceeded) return;
    const trimmedName = name.trim();
    const trimmedAmount = dosageAmount.trim();

    if (!trimmedName) {
      setErrorMessage(t('addMedicine.nameRequired'));
      triggerErrorShake();
      return;
    }
    if (!trimmedAmount || Number.isNaN(Number(trimmedAmount)) || Number(trimmedAmount) <= 0) {
      setErrorMessage(t('addMedicine.dosageRequired'));
      triggerErrorShake();
      return;
    }
    if (effectiveEndDate < effectiveStartDate) {
      setErrorMessage(t('addMedicine.invalidEndDate'));
      triggerErrorShake();
      return;
    }

    setErrorMessage('');
    setIsSaving(true);
    try {
      const formattedDosage = `${trimmedAmount} ${t(`units.${dosageUnit}`)}`;
      const persistedImageUri = imageUri ? await persistMedicineImage(imageUri) : null;

      const payload = {
        name: trimmedName,
        dosageAmount: trimmedAmount,
        dosageUnit,
        dosage: formattedDosage,
        instructions,
        dosesPerDay,
        firstDoseTime,
        times: schedule.times,
        startDate: effectiveStartDate,
        endDate: effectiveEndDate,
        imageUri: persistedImageUri,
      };

      if (isEditing) {
        updateMedicine(existingMed.id, payload);
      } else {
        addMedicine(payload);
      }

      if (reduceMotion) {
        navigation.goBack();
      } else {
        setSaveSucceeded(true);
        saveTimerRef.current = setTimeout(() => {
          navigation.goBack();
        }, 520);
      }
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <AppHeader
        title={isEditing ? t('addMedicine.editTitle') : t('addMedicine.title')}
        showBack
      />

      <ScreenTransitionView>
        <KeyboardAvoidingView
          style={styles.flexOne}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
        <ScrollView
          contentContainerStyle={{
            padding: spacing.base,
            gap: spacing.base,
            paddingBottom: spacing.xxxl,
          }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Medicine Details Card */}
          <AppCard style={{ gap: spacing.base }}>
            {/* Optional Medicine Photo */}
            <View>
              <Text style={[typography.bodySmall, textStyle, styles.fieldLabel, { color: colors.textSecondary }]}>
                {t('addMedicine.medicinePhoto')}
              </Text>
              <View style={[styles.photoPickerRow, rowStyle]}>
                <MedicineAvatar
                  imageUri={imageUri}
                  size={72}
                  borderRadius={radius.lg}
                  iconSize={32}
                />
                <View style={styles.photoPickerControls}>
                  <View style={[styles.photoActionsRow, rowStyle]}>
                    <AnimatedPressable
                      onPress={handleTakePhoto}
                      scaleTo={PRESS_SCALE.chip}
                      activeOpacity={0.85}
                      style={[
                        styles.photoBtn,
                        rowStyle,
                        {
                          backgroundColor: colors.secondarySoft,
                          borderColor: colors.secondary,
                          borderRadius: radius.md,
                        },
                      ]}
                    >
                      <Ionicons name="camera-outline" size={16} color={colors.secondary} />
                      <Text style={[typography.caption, { color: colors.primary, fontWeight: '700' }]}>
                        {t('addMedicine.takePhoto')}
                      </Text>
                    </AnimatedPressable>

                    <AnimatedPressable
                      onPress={handleChoosePhoto}
                      scaleTo={PRESS_SCALE.chip}
                      activeOpacity={0.85}
                      style={[
                        styles.photoBtn,
                        rowStyle,
                        {
                          backgroundColor: colors.surfaceSecondary,
                          borderColor: colors.border,
                          borderRadius: radius.md,
                        },
                      ]}
                    >
                      <Ionicons name="images-outline" size={16} color={colors.primary} />
                      <Text style={[typography.caption, { color: colors.textPrimary, fontWeight: '700' }]}>
                        {t('addMedicine.choosePhoto')}
                      </Text>
                    </AnimatedPressable>

                    {imageUri && nativeOcrReady ? (
                      <AnimatedPressable
                        onPress={() => runPhotoScan(imageUri, { forceFillName: !name.trim() })}
                        disabled={isScanning}
                        scaleTo={PRESS_SCALE.chip}
                        activeOpacity={0.85}
                        disabledOpacity={0.6}
                        style={[
                          styles.photoBtn,
                          rowStyle,
                          {
                            backgroundColor: colors.secondarySoft,
                            borderColor: colors.secondary,
                            borderRadius: radius.md,
                          },
                        ]}
                      >
                        <Ionicons name="scan-outline" size={15} color={colors.secondary} />
                        <Text style={[typography.caption, { color: colors.primary, fontWeight: '700' }]}>
                          {t('addMedicine.scanPhotoBtn')}
                        </Text>
                      </AnimatedPressable>
                    ) : null}

                    {imageUri ? (
                      <AnimatedPressable
                        onPress={handleRemovePhoto}
                        scaleTo={PRESS_SCALE.chip}
                        activeOpacity={0.85}
                        style={[
                          styles.photoBtn,
                          rowStyle,
                          {
                            backgroundColor: colors.statusMissedBg,
                            borderColor: colors.statusMissed,
                            borderRadius: radius.md,
                          },
                        ]}
                      >
                        <Ionicons name="trash-outline" size={15} color={colors.statusMissed} />
                        <Text style={[typography.caption, { color: colors.statusMissed, fontWeight: '700' }]}>
                          {t('addMedicine.removePhoto')}
                        </Text>
                      </AnimatedPressable>
                    ) : null}
                  </View>
                  <Text style={[typography.caption, textStyle, { color: colors.textMuted, marginTop: 6 }]}>
                    {t('addMedicine.medicinePhotoHint')}
                  </Text>
                </View>
              </View>

              {isScanning ? (
                <View
                  style={[
                    styles.ocrStatusRow,
                    rowStyle,
                    { backgroundColor: colors.secondarySoft, borderRadius: radius.md, marginTop: spacing.sm },
                  ]}
                >
                  <ActivityIndicator size="small" color={colors.secondary} />
                  <Text style={[typography.caption, textStyle, { color: colors.primary, fontWeight: '600', flex: 1 }]}>
                    {t('addMedicine.scanningPhoto')}
                  </Text>
                </View>
              ) : ocrCandidates.length > 0 || ocrDetectedDosage ? (
                <View
                  style={[
                    styles.ocrResultsBox,
                    {
                      backgroundColor: colors.surfaceSecondary,
                      borderColor: colors.border,
                      borderRadius: radius.md,
                      marginTop: spacing.sm,
                    },
                  ]}
                >
                  {ocrCandidates.length > 0 ? (
                    <Text style={[typography.caption, textStyle, { color: colors.textSecondary, fontWeight: '600', marginBottom: 6 }]}>
                      {t('addMedicine.detectedNamesLabel')}
                    </Text>
                  ) : null}
                  <View style={[styles.chipsWrap, rowStyle]}>
                    {ocrCandidates.map((candidate) => {
                      const active = name.trim().toLowerCase() === candidate.toLowerCase();
                      return (
                        <AnimatedPressable
                          key={candidate}
                          onPress={() => setName(candidate)}
                          scaleTo={PRESS_SCALE.chip}
                          activeOpacity={0.85}
                          style={[
                            styles.chip,
                            {
                              backgroundColor: active ? colors.primaryButton : colors.surface,
                              borderColor: active ? colors.primaryButton : colors.border,
                              borderRadius: radius.pill,
                            },
                          ]}
                        >
                          <Text
                            style={[
                              typography.caption,
                              {
                                color: active ? '#FFFFFF' : colors.textPrimary,
                                fontWeight: active ? '700' : '600',
                              },
                            ]}
                          >
                            {candidate}
                          </Text>
                        </AnimatedPressable>
                      );
                    })}
                    {ocrDetectedDosage ? (
                      <AnimatedPressable
                        onPress={() => {
                          setDosageAmount(ocrDetectedDosage.amount);
                          setDosageUnit(ocrDetectedDosage.unit);
                        }}
                        scaleTo={PRESS_SCALE.chip}
                        activeOpacity={0.85}
                        style={[
                          styles.chip,
                          rowStyle,
                          {
                            backgroundColor: colors.secondarySoft,
                            borderColor: colors.secondary,
                            borderRadius: radius.pill,
                            gap: 4,
                          },
                        ]}
                      >
                        <Ionicons name="sparkles-outline" size={13} color={colors.secondary} />
                        <Text style={[typography.caption, { color: colors.primary, fontWeight: '700' }]}>
                          {t('addMedicine.detectedDosageChip', {
                            dosage: `${ocrDetectedDosage.amount} ${t(`units.${ocrDetectedDosage.unit}`)}`,
                          })}
                        </Text>
                      </AnimatedPressable>
                    ) : null}
                  </View>
                </View>
              ) : ocrNotice ? (
                <View
                  style={[
                    styles.ocrStatusRow,
                    rowStyle,
                    { backgroundColor: colors.surfaceSecondary, borderRadius: radius.md, marginTop: spacing.sm },
                  ]}
                >
                  <Ionicons name="information-circle-outline" size={16} color={colors.textSecondary} />
                  <Text style={[typography.caption, textStyle, { color: colors.textSecondary, flex: 1 }]}>
                    {ocrNotice}
                  </Text>
                </View>
              ) : null}
            </View>

            {/* Medicine Name */}
            <View>
              <Text style={[typography.bodySmall, textStyle, styles.fieldLabel, { color: colors.textSecondary }]}>
                {`${t('addMedicine.medicineName')} *`}
              </Text>
              <AnimatedFormInput
                value={name}
                onChangeText={setName}
                placeholder={t('addMedicine.medicineNamePlaceholder')}
                placeholderTextColor={colors.textMuted}
                backgroundColor={colors.surfaceSecondary}
                borderColor={colors.border}
                activeBorderColor={colors.secondary}
                borderRadius={radius.md}
                inputStyle={[
                  styles.textInput,
                  typography.body,
                  textStyle,
                  { color: colors.textPrimary },
                ]}
              />
            </View>

            {/* Dosage Amount */}
            <View>
              <Text style={[typography.bodySmall, textStyle, styles.fieldLabel, { color: colors.textSecondary }]}>
                {`${t('addMedicine.dosage')} *`}
              </Text>
              <AnimatedFormInput
                value={dosageAmount}
                onChangeText={setDosageAmount}
                placeholder={t('addMedicine.dosagePlaceholder')}
                placeholderTextColor={colors.textMuted}
                keyboardType="decimal-pad"
                backgroundColor={colors.surfaceSecondary}
                borderColor={colors.border}
                activeBorderColor={colors.secondary}
                borderRadius={radius.md}
                inputStyle={[
                  styles.textInput,
                  typography.body,
                  textStyle,
                  { color: colors.textPrimary },
                ]}
              />
            </View>

            {/* Dosage Unit Icons */}
            <View>
              <Text style={[typography.bodySmall, textStyle, styles.fieldLabel, { color: colors.textSecondary }]}>
                {t('addMedicine.dosageUnit')}
              </Text>
              <DosageUnitSelector value={dosageUnit} onChange={setDosageUnit} />
            </View>

            {/* Food Instructions */}
            <View>
              <Text style={[typography.bodySmall, textStyle, styles.fieldLabel, { color: colors.textSecondary }]}>
                {t('addMedicine.instructions')}
              </Text>
              <View style={[styles.chipsWrap, rowStyle]}>
                {INSTRUCTION_KEYS.map((instKey) => {
                  const active = instructions === instKey;
                  return (
                    <AnimatedPressable
                      key={instKey}
                      onPress={() => setInstructions(instKey)}
                      scaleTo={PRESS_SCALE.chip}
                      activeOpacity={0.85}
                      style={[
                        styles.chip,
                        {
                          backgroundColor: active ? colors.secondary : colors.surfaceSecondary,
                          borderColor: active ? colors.secondary : colors.border,
                          borderRadius: radius.pill,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          typography.caption,
                          {
                            color: active ? '#FFFFFF' : colors.textPrimary,
                            fontWeight: active ? '700' : '500',
                          },
                        ]}
                      >
                        {t(`instructions.${instKey}`)}
                      </Text>
                    </AnimatedPressable>
                  );
                })}
              </View>
            </View>
          </AppCard>

          {/* Scheduling & Duration Card */}
          <AppCard layout={reduceMotion ? undefined : smoothLayout()} style={{ gap: spacing.base }}>
            {/* Doses Per Day Stepper */}
            <View>
              <Text style={[typography.bodySmall, textStyle, styles.fieldLabel, { color: colors.textSecondary }]}>
                {t('addMedicine.dosesPerDay')}
              </Text>
              <View
                style={[
                  styles.stepperRow,
                  rowStyle,
                  {
                    backgroundColor: colors.surfaceSecondary,
                    borderColor: colors.border,
                    borderRadius: radius.md,
                  },
                ]}
              >
                <AnimatedPressable
                  onPress={() => handleDosesStep(-1)}
                  scaleTo={PRESS_SCALE.chip}
                  style={[styles.stepBtn, { backgroundColor: colors.surface, borderRadius: radius.sm }]}
                  accessibilityLabel="Decrease doses per day"
                >
                  <Ionicons name="remove" size={20} color={colors.primary} />
                </AnimatedPressable>

                <Text style={[typography.h2, { color: colors.textPrimary }]}>{dosesPerDay}</Text>

                <AnimatedPressable
                  onPress={() => handleDosesStep(1)}
                  scaleTo={PRESS_SCALE.chip}
                  style={[styles.stepBtn, { backgroundColor: colors.surface, borderRadius: radius.sm }]}
                  accessibilityLabel="Increase doses per day"
                >
                  <Ionicons name="add" size={20} color={colors.primary} />
                </AnimatedPressable>
              </View>
            </View>

            {/* First Dose Time & Start Date */}
            <View style={[styles.twoColRow, rowStyle]}>
              <DateTimeField
                label={t('addMedicine.firstDoseTime')}
                mode="time"
                value={firstDoseTime}
                onChange={setFirstDoseTime}
                style={styles.flexOne}
              />
              <DateTimeField
                label={t('addMedicine.startDate')}
                mode="date"
                value={startDate}
                onChange={handleStartDateChange}
                style={styles.flexOne}
              />
            </View>

            {firstDosePassedToday ? (
              <View
                style={[
                  styles.ocrStatusRow,
                  rowStyle,
                  { backgroundColor: colors.statusPendingBg, borderRadius: radius.md },
                ]}
              >
                <Ionicons name="information-circle-outline" size={18} color={colors.statusPending} />
                <Text
                  style={[
                    typography.caption,
                    textStyle,
                    { color: colors.textPrimary, flex: 1, fontWeight: '600' },
                  ]}
                >
                  {t('addMedicine.startsTomorrowHint', {
                    time: formatTime12h(firstDoseTime, language),
                  })}
                </Text>
              </View>
            ) : null}

            {/* Duration vs End Date Mode Toggle */}
            <View>
              <Text style={[typography.bodySmall, textStyle, styles.fieldLabel, { color: colors.textSecondary }]}>
                {t('addMedicine.treatmentDuration')}
              </Text>
              <View
                style={[
                  styles.modeSwitch,
                  rowStyle,
                  {
                    backgroundColor: colors.surfaceSecondary,
                    borderColor: colors.border,
                    borderRadius: radius.pill,
                  },
                ]}
              >
                <AnimatedPressable
                  onPress={() => setDurationMode('duration')}
                  scaleTo={PRESS_SCALE.chip}
                  style={[
                    styles.modeTab,
                    {
                      backgroundColor: durationMode === 'duration' ? colors.primaryButton : 'transparent',
                      borderRadius: radius.pill,
                    },
                  ]}
                >
                  <Text
                    style={[
                      typography.caption,
                      {
                        color: durationMode === 'duration' ? '#FFFFFF' : colors.textSecondary,
                        fontWeight: '700',
                      },
                    ]}
                  >
                    {t('addMedicine.endDateModeDuration')}
                  </Text>
                </AnimatedPressable>

                <AnimatedPressable
                  onPress={() => setDurationMode('date')}
                  scaleTo={PRESS_SCALE.chip}
                  style={[
                    styles.modeTab,
                    {
                      backgroundColor: durationMode === 'date' ? colors.primaryButton : 'transparent',
                      borderRadius: radius.pill,
                    },
                  ]}
                >
                  <Text
                    style={[
                      typography.caption,
                      {
                        color: durationMode === 'date' ? '#FFFFFF' : colors.textSecondary,
                        fontWeight: '700',
                      },
                    ]}
                  >
                    {t('addMedicine.endDateModeDate')}
                  </Text>
                </AnimatedPressable>
              </View>

              <View style={{ marginTop: spacing.md }}>
                {durationMode === 'duration' ? (
                  <View
                    style={[
                      styles.stepperRow,
                      rowStyle,
                      {
                        backgroundColor: colors.surfaceSecondary,
                        borderColor: colors.border,
                        borderRadius: radius.md,
                      },
                    ]}
                  >
                    <AnimatedPressable
                      onPress={() => handleDurationStep(-1)}
                      scaleTo={PRESS_SCALE.chip}
                      style={[styles.stepBtn, { backgroundColor: colors.surface, borderRadius: radius.sm }]}
                    >
                      <Ionicons name="remove" size={20} color={colors.primary} />
                    </AnimatedPressable>

                    <Text style={[typography.h3, { color: colors.textPrimary }]}>
                      {`${durationDays} ${t('common.daysUnit')}`}
                    </Text>

                    <AnimatedPressable
                      onPress={() => handleDurationStep(1)}
                      scaleTo={PRESS_SCALE.chip}
                      style={[styles.stepBtn, { backgroundColor: colors.surface, borderRadius: radius.sm }]}
                    >
                      <Ionicons name="add" size={20} color={colors.primary} />
                    </AnimatedPressable>
                  </View>
                ) : (
                  <DateTimeField
                    label={t('addMedicine.endDate')}
                    mode="date"
                    value={endDate}
                    minimumDate={parseDateKey(startDate)}
                    onChange={setEndDate}
                  />
                )}
              </View>
            </View>
          </AppCard>

          {/* Live Generated Schedule Review & Medical Disclaimer */}
          <SchedulePreviewCard schedule={schedule} />

          {errorMessage ? (
            <Animated.View
              entering={reduceMotion ? undefined : softFadeIn(0, DURATION.fast)}
              style={[
                styles.errorBanner,
                rowStyle,
                { backgroundColor: colors.statusMissedBg, borderRadius: radius.md },
                errorAnimatedStyle,
              ]}
            >
              <Ionicons name="alert-circle" size={18} color={colors.statusMissed} />
              <Text style={[typography.bodySmall, textStyle, { color: colors.statusMissed, flex: 1, fontWeight: '600' }]}>
                {errorMessage}
              </Text>
            </Animated.View>
          ) : null}

          <AppButton
            title={isEditing ? t('addMedicine.updateButton') : t('addMedicine.saveButton')}
            icon="checkmark-circle-outline"
            onPress={handleSave}
            disabled={isSaving || saveSucceeded}
            loading={isSaving}
          />
        </ScrollView>
        </KeyboardAvoidingView>
      </ScreenTransitionView>

      <Modal
        transparent
        animationType="fade"
        statusBarTranslucent
        visible={saveSucceeded}
      >
        <View style={styles.successOverlay} pointerEvents="auto">
          <Animated.View
            entering={popIn(0, DURATION.normal)}
            style={[
              styles.successCard,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
              },
            ]}
          >
            <View style={[styles.successCircle, { backgroundColor: colors.statusTakenBg }]}>
              <Ionicons name="checkmark-circle" size={44} color={colors.statusTaken} />
            </View>
            <Text style={[typography.h3, { color: colors.textPrimary, marginTop: spacing.sm }]}>
              {t('common.done')}
            </Text>
          </Animated.View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  flexOne: {
    flex: 1,
  },
  fieldLabel: {
    fontWeight: '600',
    marginBottom: 6,
  },
  textInput: {
    minHeight: 48,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  chipsWrap: {
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderWidth: 1,
  },
  stepperRow: {
    minHeight: 50,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 6,
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  stepBtn: {
    width: 38,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  twoColRow: {
    gap: 12,
  },
  modeSwitch: {
    borderWidth: 1,
    padding: 4,
    gap: 4,
  },
  modeTab: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
  },
  errorBanner: {
    alignItems: 'center',
    gap: 8,
    padding: 12,
  },
  photoPickerRow: {
    alignItems: 'center',
    gap: 14,
  },
  photoPickerControls: {
    flex: 1,
  },
  photoActionsRow: {
    flexWrap: 'wrap',
    gap: 8,
  },
  photoBtn: {
    alignItems: 'center',
    gap: 5,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  ocrStatusRow: {
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  ocrResultsBox: {
    borderWidth: 1,
    padding: 10,
  },
  successOverlay: {
    flex: 1,
    backgroundColor: 'rgba(11, 45, 91, 0.42)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  successCard: {
    width: 135,
    height: 135,
    borderRadius: 24,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 8,
    shadowColor: '#0B2D5B',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.2,
    shadowRadius: 12,
  },
  successCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
