import { NativeModules, Platform } from 'react-native';
import { parseMedicineOcrResult } from '../utils/medicineOcrParser.js';

/**
 * Returns true when running in an Android build with MediTrack's offline ML Kit module compiled in.
 * Returns false in Expo Go or Web so the app falls back safely without crashing.
 */
export function isNativeOcrAvailable() {
  return Boolean(Platform.OS === 'android' && NativeModules?.MediTrackOcr?.recognizeText);
}

/**
 * Runs 100% offline ML Kit text recognition on a medicine box image and extracts
 * suggested name candidates and dosage.
 */
export async function scanMedicineFromImage(imageUri) {
  if (!imageUri) {
    return { status: 'empty', suggestedName: null, candidateNames: [], detectedDosage: null };
  }

  if (!isNativeOcrAvailable()) {
    return { status: 'unsupported', suggestedName: null, candidateNames: [], detectedDosage: null };
  }

  try {
    const rawResult = await NativeModules.MediTrackOcr.recognizeText(imageUri);
    const parsed = parseMedicineOcrResult(rawResult);

    if (!parsed.suggestedName && !parsed.detectedDosage && parsed.candidateNames.length === 0) {
      return { status: 'no_text', ...parsed };
    }

    return { status: 'ok', ...parsed };
  } catch (error) {
    console.warn('[MediTrack OCR] Failed to scan medicine photo:', error?.message || error);
    return { status: 'error', suggestedName: null, candidateNames: [], detectedDosage: null };
  }
}
