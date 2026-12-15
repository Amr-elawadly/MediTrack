import { Platform } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { Directory, File, Paths } from 'expo-file-system';

const IMAGE_PICKER_OPTIONS = {
  mediaTypes: ['images'],
  allowsEditing: true,
  aspect: [1, 1],
  quality: 0.75,
};

function getImagesDirectory() {
  return new Directory(Paths.document, 'medicine_images');
}

/**
 * Prompts camera permission if needed and launches the camera to capture a medicine photo.
 */
export async function captureMedicinePhoto() {
  const perm = await ImagePicker.requestCameraPermissionsAsync();
  if (!perm?.granted) {
    return { status: 'denied' };
  }

  const result = await ImagePicker.launchCameraAsync(IMAGE_PICKER_OPTIONS);
  if (result.canceled || !result.assets?.[0]?.uri) {
    return { status: 'canceled' };
  }

  return { status: 'ok', uri: result.assets[0].uri };
}

/**
 * Prompts media-library permission if needed and lets the user pick a medicine image.
 */
export async function pickMedicinePhotoFromGallery() {
  const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!perm?.granted) {
    return { status: 'denied' };
  }

  const result = await ImagePicker.launchImageLibraryAsync(IMAGE_PICKER_OPTIONS);
  if (result.canceled || !result.assets?.[0]?.uri) {
    return { status: 'canceled' };
  }

  return { status: 'ok', uri: result.assets[0].uri };
}

/**
 * Copies a picked or captured image from temporary cache storage into MediTrack's
 * persistent document storage so the photo survives cache cleanup offline.
 */
export async function persistMedicineImage(sourceUri) {
  if (!sourceUri) return null;
  if (Platform.OS === 'web') return sourceUri;

  try {
    const imagesDir = getImagesDirectory();
    if (!imagesDir.exists) {
      imagesDir.create();
    }

    if (String(sourceUri).startsWith(imagesDir.uri)) {
      return sourceUri;
    }

    const match = String(sourceUri).match(/\.(jpe?g|png|webp|heic)(?:\?.*)?$/i);
    const ext = match ? match[1].toLowerCase() : 'jpg';
    const rand = Math.random().toString(36).slice(2, 7);
    const destFile = new File(imagesDir, `med_${Date.now()}_${rand}.${ext}`);

    const srcFile = new File(sourceUri);
    await srcFile.copy(destFile);
    return destFile.uri;
  } catch (error) {
    console.warn('[MediTrack Images] Failed to persist medicine image:', error?.message || error);
    return sourceUri;
  }
}

/**
 * Deletes an orphaned medicine photo that MediTrack previously persisted locally.
 */
export function deletePersistedMedicineImage(imageUri) {
  if (!imageUri || Platform.OS === 'web') return;

  try {
    const imagesDir = getImagesDirectory();
    if (String(imageUri).startsWith(imagesDir.uri)) {
      const file = new File(imageUri);
      if (file.exists) {
        file.delete();
      }
    }
  } catch (error) {
    console.warn('[MediTrack Images] Failed to delete medicine image:', error?.message || error);
  }
}
