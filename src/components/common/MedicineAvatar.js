import React, { useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useAppTheme } from '../../hooks/useAppTheme';

/**
 * Displays a medicine's optional local photo when available, or falls back smoothly
 * to the branded MediTrack icon tile if no photo was provided or loading fails.
 */
export function MedicineAvatar({
  imageUri,
  size = 48,
  borderRadius = 12,
  iconSize = 24,
  fallbackIcon = 'pill',
  fallbackIconFamily = 'MaterialCommunityIcons',
  fallbackBg,
  fallbackColor,
  badgeIcon,
  badgeColor,
  badgeBg,
}) {
  const { colors } = useAppTheme();
  const [failedUri, setFailedUri] = useState(null);
  const showPhoto = Boolean(imageUri) && failedUri !== imageUri;

  if (showPhoto) {
    const badgeSize = Math.max(18, Math.min(26, Math.round(size * 0.38)));
    const badgeIconSize = Math.max(11, Math.round(badgeSize * 0.62));

    return (
      <View style={{ width: size, height: size }}>
        <Image
          source={{ uri: imageUri }}
          resizeMode="cover"
          onError={() => setFailedUri(imageUri)}
          style={[
            styles.image,
            {
              width: size,
              height: size,
              borderRadius,
              borderColor: colors.border,
              backgroundColor: colors.surfaceSecondary,
            },
          ]}
        />
        {badgeIcon ? (
          <View
            style={[
              styles.badge,
              {
                width: badgeSize,
                height: badgeSize,
                borderRadius: badgeSize / 2,
                backgroundColor: badgeBg || colors.surface,
                borderColor: colors.surface,
              },
            ]}
          >
            <Ionicons
              name={badgeIcon}
              size={badgeIconSize}
              color={badgeColor || colors.secondary}
            />
          </View>
        ) : null}
      </View>
    );
  }

  const IconComponent =
    fallbackIconFamily === 'Ionicons' ? Ionicons : MaterialCommunityIcons;

  return (
    <View
      style={[
        styles.fallbackBox,
        {
          width: size,
          height: size,
          borderRadius,
          backgroundColor: fallbackBg || colors.secondarySoft,
        },
      ]}
    >
      <IconComponent
        name={fallbackIcon}
        size={iconSize}
        color={fallbackColor || colors.secondary}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  image: {
    borderWidth: 1,
  },
  badge: {
    position: 'absolute',
    bottom: -3,
    right: -3,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fallbackBox: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
