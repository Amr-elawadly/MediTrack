import React, { useMemo, useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Animated from 'react-native-reanimated';
import {
  AnimatedPressable,
  DURATION,
  PRESS_SCALE,
  ScreenTransitionView,
  fadeSlideIn,
  smoothLayout,
  softFadeOut,
  useMotion,
} from '../animations';
import { AppHeader } from '../components/common/AppHeader';
import { EmptyState } from '../components/common/EmptyState';
import { ConfirmDialog } from '../components/common/ConfirmDialog';
import { MedicineCard } from '../components/medicines/MedicineCard';
import { useAppTheme } from '../hooks/useAppTheme';
import { useMedicines } from '../hooks/useMedicines';
import { useTranslation } from '../hooks/useTranslation';

/**
 * My Medicines Screen: lists saved medications with search, details view, edit, and delete.
 */
export function MyMedicinesScreen({ navigation }) {
  const { colors, typography, spacing, radius } = useAppTheme();
  const { rowStyle, textStyle, t } = useTranslation();
  const { medicines, deleteMedicine } = useMedicines();
  const { reduceMotion } = useMotion();

  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null);

  const filteredMedicines = useMemo(() => {
    const trimmed = query.trim().toLowerCase();
    if (!trimmed) return medicines;
    return medicines.filter(
      (m) =>
        m.name.toLowerCase().includes(trimmed) ||
        m.dosage.toLowerCase().includes(trimmed)
    );
  }, [medicines, query]);

  const handleToggleSearch = () => {
    setSearchOpen((prev) => {
      if (prev) setQuery('');
      return !prev;
    });
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <AppHeader
        title={t('medicines.title')}
        showMenu
        rightActions={[
          {
            icon: searchOpen ? 'close' : 'search',
            accessibilityLabel: t('common.search'),
            onPress: handleToggleSearch,
          },
          {
            icon: 'add',
            accessibilityLabel: t('common.addMedicine'),
            onPress: () => navigation.navigate('AddMedicine'),
          },
        ]}
      />

      <ScreenTransitionView>
        {searchOpen ? (
        <Animated.View
          entering={reduceMotion ? undefined : fadeSlideIn(0, { distance: 8, duration: DURATION.fast })}
          exiting={reduceMotion ? undefined : softFadeOut(DURATION.instant)}
          style={{ paddingHorizontal: spacing.base, paddingTop: spacing.md }}
        >
          <View
            style={[
              styles.searchBox,
              rowStyle,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
                borderRadius: radius.md,
              },
            ]}
          >
            <Ionicons name="search-outline" size={18} color={colors.textMuted} />
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder={t('medicines.searchPlaceholder')}
              placeholderTextColor={colors.textMuted}
              style={[typography.body, textStyle, { color: colors.textPrimary, flex: 1, paddingVertical: 10 }]}
              autoFocus
            />
            {query.length > 0 ? (
              <AnimatedPressable onPress={() => setQuery('')} scaleTo={PRESS_SCALE.icon} activeOpacity={0.75}>
                <Ionicons name="close-circle" size={18} color={colors.textMuted} />
              </AnimatedPressable>
            ) : null}
          </View>
        </Animated.View>
      ) : null}

      {medicines.length === 0 ? (
        <View style={[styles.emptyWrap, { padding: spacing.base }]}>
          <EmptyState
            icon="medical-outline"
            title={t('medicines.emptyTitle')}
            subtitle={t('medicines.emptySubtitle')}
            actionTitle={t('common.addMedicine')}
            actionIcon="add-circle-outline"
            onActionPress={() => navigation.navigate('AddMedicine')}
          />
        </View>
      ) : filteredMedicines.length === 0 ? (
        <View style={[styles.emptyWrap, { padding: spacing.base }]}>
          <EmptyState
            icon="search-outline"
            title={t('medicines.noSearchResults')}
          />
        </View>
      ) : (
        <Animated.FlatList
          data={filteredMedicines}
          keyExtractor={(item) => item.id}
          itemLayoutAnimation={reduceMotion ? undefined : smoothLayout()}
          initialNumToRender={8}
          maxToRenderPerBatch={8}
          windowSize={7}
          contentContainerStyle={{
            padding: spacing.base,
            gap: spacing.md,
            paddingBottom: spacing.xxl,
          }}
          showsVerticalScrollIndicator={false}
          renderItem={({ item, index }) => (
            <MedicineCard
              medicine={item}
              index={index}
              onPress={() => navigation.navigate('MedicineDetails', { medicineId: item.id })}
              onEdit={() => navigation.navigate('AddMedicine', { medicineId: item.id })}
              onDelete={() => setDeleteTarget(item)}
            />
          )}
        />
        )}
      </ScreenTransitionView>

      <ConfirmDialog
        visible={Boolean(deleteTarget)}
        title={t('medicines.deleteTitle')}
        message={t('medicines.deleteMessage', { name: deleteTarget?.name || '' })}
        confirmLabel={t('common.delete')}
        destructive
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) {
            deleteMedicine(deleteTarget.id);
          }
          setDeleteTarget(null);
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  searchBox: {
    borderWidth: 1,
    alignItems: 'center',
    paddingHorizontal: 12,
    gap: 8,
  },
  emptyWrap: {
    flex: 1,
    justifyContent: 'center',
  },
});
