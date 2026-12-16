# MediTrack — Smart Offline Medicine Reminder & Daily Adherence Companion

[![Expo SDK](https://img.shields.io/badge/Expo-SDK%2058%20(~58.1.3)-0B2D5B?logo=expo&logoColor=white)](https://expo.dev/)
[![React Native](https://img.shields.io/badge/React%20Native-0.88.2-14B8A6?logo=react&logoColor=white)](https://reactnative.dev/)
[![React](https://img.shields.io/badge/React-19.3.0-0D9488?logo=react&logoColor=white)](https://react.dev/)
[![Language](https://img.shields.io/badge/Language-JavaScript-F7DF1E?logo=javascript&logoColor=black)](https://developer.mozilla.org/en-US/docs/Web/JavaScript)
[![Platform](https://img.shields.io/badge/Platform-Android%20%7C%20iOS%20%7C%20Web-0B2D5B)](#)
[![Offline First](https://img.shields.io/badge/Storage-100%25%20Offline--First-22C55E)](#7-data-management)

> **MediTrack** is an offline-first Expo / React Native mobile application designed to help patients and caregivers organize medication schedules, receive reliable local alarm reminders, track daily adherence, log daily hydration, and review medication history — with full English/Arabic (LTR/RTL) support, Light/Dark themes with a Skia circular reveal transition, and zero external backend dependencies.

---

## Table of Contents

1. [Project Overview](#1-project-overview)
2. [Features](#2-features)
3. [Technologies and Tech Stack](#3-technologies-and-tech-stack)
4. [Project Architecture](#4-project-architecture)
5. [Application Flow](#5-application-flow)
6. [Medication Scheduling Logic](#6-medication-scheduling-logic)
7. [Data Management](#7-data-management)
8. [Notification System](#8-notification-system)
9. [UI/UX and Design System](#9-uiux-and-design-system)
10. [Installation and Setup](#10-installation-and-setup)
11. [Build and Deployment](#11-build-and-deployment)
12. [Error Handling and Limitations](#12-error-handling-and-limitations)
13. [Future Improvements](#13-future-improvements)
14. [Developer Information](#14-developer-information)

---

## 1. Project Overview

### Purpose & Problem Solved
Missing doses, taking doses at irregular intervals, or forgetting whether a scheduled dose was already taken are common medication adherence challenges. Many reminder apps require cloud accounts, internet access, or manual entry of every individual dose time.

**MediTrack** solves this by:
- Keeping **all medication data, dose records, hydration logs, and user preferences strictly on-device** (`AsyncStorage` + local app document storage).
- **Automatically calculating equal-interval daily schedules** from just two inputs: the **first dose time** and **doses per day (1–8)**.
- Delivering **local Android/iOS alarms** with custom `.wav` ringtones, snooze support, automatic missed-dose detection after a 60-minute grace period, and an in-app confirmation modal.

### Target Users
- **Patients** managing daily prescriptions, vitamins, or multi-dose regimens (e.g., every 8 hours or every 12 hours).
- **Caregivers** setting up clear bilingual schedules on behalf of family members.
- **Users in low-connectivity environments** who need reliable offline scheduling and notifications.

---

## 2. Features

| Feature Area | Implemented Capabilities |
| :--- | :--- |
| **Medication Management** | Create, view, edit, and delete medications (`AddMedicineScreen`, `MedicineDetailsScreen`, `MyMedicinesScreen`). Supports name, dosage amount, 8 icon-paired units (`mg`, `ml`, `mcg`, `g`, `tablet`, `capsule`, `drops`, `IU`), food instructions (`Before food`, `After food`, `With food`, `No restriction`), treatment duration (`1–365` days), and optional camera/gallery medicine photos (`expo-image-picker` + `expo-file-system`). |
| **Offline Medicine Box Scanning (OCR)** | 100% offline on-device scanning of medicine boxes/labels in `AddMedicineScreen` using **Google ML Kit Text Recognition** (`com.google.mlkit:text-recognition:16.0.1`) bridged through a custom Android Kotlin native module (`MediTrackOcrModule.kt`). Automatically extracts the primary medicine name, alternative one-tap candidate chips, and dosage (`mg`, `mcg`, `g`, `IU`, `ml`, `drops`) with zero cloud APIs or internet connection. |
| **Automatic Equal-Interval Scheduling** | Generates `1–8` daily dose times spaced by `Math.round(1440 / dosesPerDay)` minutes from `firstDoseTime`, handles midnight wraparound (`rawMinutes >= 1440`), previews the live schedule while editing, and anchors treatment window bounds to `startDate + firstDoseTime`. |
| **Reminders & Notifications** | Rolling 7-day local notification scheduling (`expo-notifications`), foreground/tap reminder modal (`DoseReminderModal`) with **Mark as Taken** and **Remind Later (Snooze)**, 15-second looping alarm tone playback (`expo-audio`), automatic missed-dose alerts at `+60` minutes, and Android native `MediTrackNotificationsService` (`CATEGORY_ALARM`, `FLAG_INSISTENT` 15-second auto-silence, boot persistence, and optional background overlay trigger). |
| **Daily Medication Tracking** | Interactive `Daily Schedule` (`ScheduleScreen`) with a 5-day date strip, per-day Taken/Pending/Missed summary, **time-locked** "Mark Taken" protection (prevents marking future doses early), and `HomeScreen` animated adherence progress ring (`ProgressRing`) + upcoming dose card. |
| **Medication History** | Filterable log (`All`, `Taken`, `Pending`, `Missed`) in `HistoryScreen` with status badges, timestamps, and confirmed bulk history deletion (`ConfirmDialog`). |
| **Daily Water Tracker** | Dedicated `WaterTrackerScreen` accessible from the sidebar drawer with glass-by-glass check-in (`250 ml / glass`), configurable daily goal & time window, automatic daily date reset, and equal-interval local water reminder notifications that deep-link directly to `WaterTracker`. |
| **Health Tips** | Swipeable 8-tip educational carousel (`HealthTipsScreen`) with custom category illustrations, takeaways, Medication Safety Do's & Don'ts, and medical disclaimer. |
| **Light & Dark Themes** | Complete light/dark color system (`ThemeContext`) persisted in `AsyncStorage`, featuring a GPU-accelerated **circular reveal transition** (`@shopify/react-native-skia` + `react-native-reanimated`) originating from the drawer toggle knob. |
| **Bilingual & RTL Support** | Full English (`en`) and Arabic (`ar`) localization (`265` keys each) with dynamic `isRTL` layout mirroring (`rowStyle`, `textStyle`, `chevronForward`), directional stack transitions, RTL drawer positioning (`right` vs `left`), and a branded theme-aware `LanguageTransitionOverlay` during EN ↔ AR switches. |
| **Custom Alarm Tones** | Three bundled `.wav` tones (`classic_bell.wav`, `digital_alarm.wav`, `gentle_reminder.wav`), live sound preview & stop controls in `AlarmToneScreen`, snooze duration selector (`5 / 10 / 15 min`), notification toggle, and Android channel/overlay settings shortcuts. |
| **Animations & Micro-Interactions** | Centralized motion tokens (`src/animations/tokens.js`) and presets (`src/animations/presets.js`): UI-thread spring press feedback (`AnimatedPressable`), animated counters (`AnimatedCounterText`), animated SVG progress ring, staggered card entrances, pure Reanimated `AnimatedSwitch`, and automatic `ReduceMotion.System` support. |
| **OTA & APK Update Support** | Integrated `expo-updates` (`runtimeVersion: { policy: "appVersion" }`) for JS OTA updates and `appUpdateService.js` (`version.json` check on Android launch) for prompting users when a newer native APK is published. |

### Offline Medicine Box Scanning (On-Device OCR)
MediTrack includes a fully offline medicine box scanner wired into `AddMedicineScreen` so users can photograph or pick a medicine package and auto-fill the medicine name and dosage without any internet connection or cloud OCR service:

1. **Image Capture (`expo-image-picker` + `expo-file-system`)**: The user captures a photo with the camera or selects one from the gallery; the image is persisted locally inside the app's document directory (`src/services/imageService.js`).
2. **On-Device ML Kit Recognition (`plugins/withMediTrackOcr.js` → `MediTrackOcrModule.kt`)**: An Expo CNG config plugin injects `com.google.mlkit:text-recognition:16.0.1` into `app/build.gradle`, registers `MediTrackOcrPackage` in `MainApplication.kt`, and exposes `NativeModules.MediTrackOcr.recognizeText(imageUri)`. ML Kit's bundled Latin on-device model (`TextRecognizerOptions.DEFAULT_OPTIONS`) extracts every text line along with its pixel bounding box (`height`, `width`, `top`, `left`).
3. **Pure-JS Heuristic Parsing (`src/services/ocrService.js` + `src/utils/medicineOcrParser.js`)**:
   - Filters out packaging noise (expiry/lot/batch codes, URLs, storage warnings, and generic dosage-form-only lines).
   - Scores and ranks candidate medicine names using bounding-box height and position, preserving pharmaceutical/vitamin tokens (`XR`, `SR`, `CR`, `ER`, `HCL`, `D3`, `B12`, `K2`).
   - Extracts dosage strength and unit (`mg`, `mcg`, `g`, `IU`, `ml`, `drops`) via regex and prioritizes strength units.
   - Auto-fills or offers one-tap candidate chips in `AddMedicineScreen`.
4. **Graceful Fallback**: `isNativeOcrAvailable()` safely returns `false` on Expo Go, iOS, and Web so the photo attachment feature still works without crashing; full offline OCR activates automatically in the standalone Android APK.

---

## 3. Technologies and Tech Stack

All versions below are taken directly from [`package.json`](package.json) and [`app.json`](app.json):

| Category | Technology / Library | Version | Purpose & Usage in MediTrack |
| :--- | :--- | :--- | :--- |
| **Core Framework** | `react` | `19.3.0` | Component model, hooks, and Context API state management |
| **Mobile Runtime** | `react-native` | `0.88.2` | Cross-platform native UI primitives (`View`, `Text`, `Pressable`, `Modal`, `FlatList`, `Linking`) |
| **Platform SDK** | `expo` | `~58.1.3` | Managed Expo SDK 58 workflow, Continuous Native Generation (CNG), config plugins |
| **Navigation** | `@react-navigation/native` | `^7.5.3` | Root `NavigationContainer` and theme synchronization (`AppNavigator.js`) |
| **Stack Navigator** | `@react-navigation/native-stack` | `^7.21.2` | Native stack navigation for `Onboarding`, `MainDrawer`, `AddMedicine`, `MedicineDetails`, `AlarmTone`, `WaterTracker`, `HealthTips`, `About` |
| **Tab Navigator** | `@react-navigation/bottom-tabs` | `^7.22.1` | 4-tab primary navigation (`Home`, `MyMedicines`, `Schedule`, `History`) with `CustomBottomTabBar` |
| **Drawer Navigator** | `@react-navigation/drawer` | `^7.14.6` | Branded sidebar drawer (`CustomDrawerContent`) supporting LTR left / RTL right placement |
| **Local Storage** | `@react-native-async-storage/async-storage` | `2.2.0` | Persistent JSON storage for medicines, dose records, hydration state, and settings |
| **Notifications** | `expo-notifications` | `~58.1.11` | Local scheduling, Android notification channels, foreground listeners, and tap deep-linking |
| **Audio** | `expo-audio` | `~58.0.12` | Previewing and looping `.wav` alarm tones in-app (`soundService.js`) |
| **Animations** | `react-native-reanimated` | `4.7.1` | UI-thread shared values, springs, `withTiming`, layout transitions, `ReducedMotionConfig` |
| **Worklets** | `react-native-worklets` | `0.13.0` | Reanimated 4 UI-thread worklet runtime |
| **2D / GPU Graphics** | `@shopify/react-native-skia` | `2.14.0` | `makeImageFromView` snapshot capture and luminance-masked circular Dark/Light theme reveal |
| **On-Device OCR (Android)** | `com.google.mlkit:text-recognition` (via `plugins/withMediTrackOcr.js`) | `16.0.1` | 100% offline medicine box text recognition bridged to JS via custom Kotlin `MediTrackOcrModule.kt` & `MediTrackOcrPackage.kt` |
| **Vector Graphics** | `react-native-svg` | `15.16.0` | Curved drawer wave header and animated `ProgressRing` |
| **Gestures & Screens** | `react-native-gesture-handler`, `react-native-screens`, `react-native-safe-area-context` | `~3.3.0`, `~4.31.0`, `~5.11.1` | Drawer gestures, native screen freezing (`freezeOnBlur`), and safe-area insets |
| **Pickers & Media** | `@react-native-community/datetimepicker`, `expo-image-picker`, `expo-file-system` | `9.2.1`, `~58.0.10`, `~58.0.18` | Native time/date selection, camera/gallery medicine photos, persistent local image storage |
| **Icons & Fonts** | `@expo/vector-icons`, `expo-font`, `expo-asset` | `^15.0.2`, `~58.0.12`, `~58.0.21` | `Ionicons` & `MaterialCommunityIcons` preloaded at startup in `App.js` |
| **System UI & Splash** | `expo-splash-screen`, `expo-status-bar`, `expo-system-ui`, `expo-device` | `~58.0.15`, `~58.0.6`, `~58.0.7`, `~58.0.5` | Root background sync, status bar styling, device capability checks |
| **OTA Updates** | `expo-updates` | `~58.0.23` | Runtime JS bundle OTA updates via EAS Update |
| **Linting & Build** | `eslint`, `eslint-config-expo`, EAS CLI | `^9.39.5`, `^58.0.4` | Code quality checks (`npx expo lint`) and cloud Android APK builds (`eas build`) |

---

## 4. Project Architecture

MediTrack follows a **layered, modular client-side architecture** separating navigation/UI screens from React Context state providers, side-effectful services, and pure deterministic utilities:

```
MediTrack/
├── App.js                        # Root entry: fonts, SafeAreaProvider, ReducedMotionConfig, providers, Skia overlay, APK update check
├── index.js                      # Expo root component registration
├── app.json                      # Expo SDK 58 config, permissions, plugins, runtimeVersion, EAS projectId & updates URL
├── eas.json                      # EAS Build profiles (development, preview APK, production APK) & update channels
├── version.json                  # Remote-checkable APK version manifest for native release prompts
├── eslint.config.js              # ESLint configuration (eslint-config-expo)
├── assets/
│   ├── images/                   # App icon, adaptive icon, splash icon, notification icon, and 8 health tip illustrations (tips/*.jpg)
│   └── sounds/                   # Bundled WAV alarm tones (classic_bell.wav, digital_alarm.wav, gentle_reminder.wav)
├── plugins/
│   ├── withMediTrackAlarm.js     # Android CNG plugin: alarm/overlay permissions, lockscreen wake, MediTrackNotificationsService.kt
│   ├── withMediTrackOcr.js       # Android CNG plugin: Google ML Kit text recognition + MediTrackOcrModule.kt
│   └── withGradleSecurityFix.js  # Android CNG plugin: Gradle worker cap, JVM memory, arm64-v8a/armeabi-v7a ABIs
├── scripts/
│   └── release.js                # One-command OTA (`ship:ota`) & APK (`ship:apk`) release automation
└── src/
    ├── animations/               # Motion tokens, presets, useMotion hook, and reusable animated components
    ├── components/               # Domain-grouped UI components (common, home, medicines, navigation, schedule)
    ├── constants/                # Brand/theme colors, typography, spacing, sounds, and health tips data
    ├── context/                  # Global React Contexts (Settings, Theme, Language, Medicine)
    ├── hooks/                    # Convenience hooks (useAppTheme, useMedicines, useSettings, useTranslation, useNow)
    ├── i18n/                     # English (en.js) & Arabic (ar.js) dictionaries + translate() helper
    ├── navigation/               # AppNavigator (Stack), DrawerNavigator, MainTabNavigator, navigationRef
    ├── screens/                  # 11 application screens
    ├── services/                 # AsyncStorage wrapper, CRUD/reconciliation, notifications, audio, OCR, images, APK update check
    └── utils/                    # Pure scheduling, treatment bounds, missed-dose reconciliation, OCR parsing, water schedule
```

### Layer Interaction
- **Screens (`src/screens/`)** & **Components (`src/components/`)** consume state and actions exclusively through **Hooks (`src/hooks/`)**.
- **Contexts (`src/context/`)** coordinate hydration, React state, side effects, and persistence:
  - `SettingsContext` → manages persisted preferences (`DEFAULT_SETTINGS`).
  - `ThemeContext` → derives `lightColors`/`darkColors`, pre-warms Skia root snapshots, and orchestrates the circular reveal & language transition overlays.
  - `LanguageContext` → manages `en`/`ar`, `isRTL`, and directional helpers (`rowStyle`, `textStyle`, `chevronForward`).
  - `MedicineContext` → hydrates medicines & dose records, runs `reconcileAndPersistMissedDoses`, manages `activeReminderDose`, and syncs rolling 7-day local notifications.
- **Services (`src/services/`)** isolate I/O (`AsyncStorage`, `expo-notifications`, `expo-audio`, `expo-file-system`, `NativeModules.MediTrackOcr`, `fetch`).
- **Utilities (`src/utils/`)** contain pure, side-effect-free business logic (schedule generation, treatment bounds, dose reconciliation, notification planning, OCR line scoring, water intervals), making them independently testable in Node.

---

## 5. Application Flow

```mermaid
flowchart TD
    A[App Launch - index.js / App.js] --> B{Hydrated & Fonts Loaded?}
    B -- No --> C[Branded MediTrack Splash]
    B -- Yes --> D{hasCompletedOnboarding?}
    D -- No --> E[OnboardingScreen]
    E -->|Finish| F[MainDrawer -> Home Tab]
    D -- Yes --> F
    F --> G[Tap + Add Medicine]
    G --> H[AddMedicineScreen: Name / Photo OCR / Dosage / Times / Duration]
    H --> I[generateEqualIntervalSchedule & Live Preview]
    I --> J[MedicineContext.addMedicine]
    J --> K[Persist to AsyncStorage + Schedule 7-Day Local Notifications]
    K --> L[Scheduled Time Arrives]
    L --> M[OS Notification / Foreground Modal / Android Overlay]
    M --> N{User Action}
    N -->|Mark as Taken| O[markDoseTaken -> Update doseRecords & ProgressRing]
    N -->|Remind Later| P[snoozeDose -> Reschedule +snoozeMinutes]
    N -->|No Action after +60 min| Q[Missed-Dose Notification & Auto-Reconcile to Missed]
    O --> R[Recorded in HistoryScreen]
    Q --> R
```

### Key User Journeys
1. **Launch & Hydration**: `App.js` preloads `Ionicons` and `MaterialCommunityIcons` fonts while `SettingsContext` and `MedicineContext` hydrate from `AsyncStorage` and reconcile any elapsed missed doses while the app was closed.
2. **Home Dashboard (`HomeScreen`)**: Displays today's date, an animated `ProgressRing` (`taken / total`), `Taken` / `Pending` / `Missed` counters, the next `UpcomingReminderCard` (time-locked until dose time arrives), and a quick-add FAB.
3. **Adding a Medicine (`AddMedicineScreen`)**: Users enter name/dosage (or optionally snap/pick a medicine box photo for offline OCR name extraction), choose `1–8` doses/day, first dose time, and duration (`1–365` days), preview the generated times immediately, and save.
4. **Daily Tracking (`ScheduleScreen`)**: Users browse a 5-day strip and mark reached pending doses as taken. Future doses remain locked until their scheduled time (`isDoseTimeReached`).

---

## 6. Medication Scheduling Logic

Implemented in [`src/utils/scheduleCalculator.js`](src/utils/scheduleCalculator.js) and [`src/utils/doseReconciler.js`](src/utils/doseReconciler.js):

### Equal-Interval Calculation
- **Doses per day** is clamped to `1..8`.
- **Interval** is computed as `intervalMinutes = Math.round((24 * 60) / count)` (e.g., `3` doses/day → `480` minutes = `8 hours`; `4` doses/day → `360` minutes = `6 hours`).
- Each slot `i` (`0 <= i < count`) is calculated from `firstMinutes = hours * 60 + minutes`:
  - `rawMinutes = firstMinutes + i * intervalMinutes`
  - `slotMinutes = ((rawMinutes % 1440) + 1440) % 1440` (midnight rollover via modulo `1440`)
  - `wrapsNextDay = rawMinutes >= 1440`

```javascript
// From src/utils/scheduleCalculator.js
export function generateEqualIntervalSchedule(firstDoseTime = '08:00', dosesPerDay = 1) {
  const count = Math.max(1, Math.min(8, Number(dosesPerDay) || 1));
  const intervalMinutes = Math.round((24 * 60) / count);
  const { hours, minutes } = parseTime24(firstDoseTime);
  const firstMinutes = hours * 60 + minutes;

  const slots = [];
  const times = [];

  for (let i = 0; i < count; i++) {
    const rawMinutes = firstMinutes + i * intervalMinutes;
    const slotMinutes = ((rawMinutes % 1440) + 1440) % 1440;
    const slotHours = Math.floor(slotMinutes / 60);
    const slotMins = slotMinutes % 60;
    const time24 = toTime24(slotHours, slotMins);
    const wrapsNextDay = rawMinutes >= 1440;

    times.push(time24);
    slots.push({ index: i, time24, wrapsNextDay });
  }
  return { times, slots, intervalMinutes, intervalHours: Math.floor(intervalMinutes / 60), intervalRemainderMinutes: intervalMinutes % 60 };
}
```

### Midnight Rollover & Treatment Window Bounds
Suppose a 3x/day medicine starts on **Mon** at **4:00 PM** (`16:00`) for 1 day:
- Calculated `times` are `['16:00', '00:00', '08:00']`.
- Because `00:00` and `08:00` wrap past midnight onto **Tue**, `getMedicineTreatmentBounds` anchors the window to `[startDate + firstDoseTime, addDays(endDate, 1) + firstDoseTime)`:
  - Mon `00:00` and Mon `08:00` are **excluded** (before `startObj`), so they are never falsely marked `Missed` on Day 1.
  - Tue `00:00` and Tue `08:00` are **included** (before `exclusiveEndObj`), completing the 24-hour cycle cleanly.

### Updating & Deleting Schedules
- **Edit**: Cancels the medicine's previous `notificationIds`, updates the medicine record in `AsyncStorage`, and schedules a fresh 7-day notification plan.
- **Delete**: Cancels all pending scheduled notifications for the medicine, removes the medicine and its `doseRecords` entries, and deletes any persisted local photo via `deletePersistedMedicineImage`.

---

## 7. Data Management

MediTrack stores all application data locally in `@react-native-async-storage/async-storage` via [`src/services/storageService.js`](src/services/storageService.js):

| Storage Key | Data Type | Purpose |
| :--- | :--- | :--- |
| `@meditrack/medicines_v1` | `Array<Medicine>` | Saved medication definitions and active notification IDs |
| `@meditrack/dose_records_v1` | `Record<slotId, DoseRecord>` | Taken, snoozed, and missed dose state keyed by `dose_${medicineId}_${dateKey}_${time24}` |
| `@meditrack/settings_v1` | `Settings` | Theme, language, alarm tone, notification toggle, snooze minutes, onboarding flag, water reminder prefs |
| `@meditrack/hydration_v1` | `HydrationState` | Daily water intake `{ dateKey, glassesCount, goal, notificationIds }` (auto-resets when `dateKey !== todayKey`) |

### Core Models
- **Medicine**: `{ id, name, dosageAmount, dosageUnit, dosage, instructions, dosesPerDay, firstDoseTime, times, startDate, endDate, imageUri, notificationIds, createdAt, updatedAt }`
- **DoseRecord**: `{ id, medicineId, dateKey, time24, status ('pending' | 'taken' | 'missed'), takenAt, snoozedUntilISO, updatedAt }`
- **Settings (`DEFAULT_SETTINGS`)**: `{ theme: 'light', language: 'en', alarmTone: 'classic', notificationsEnabled: true, snoozeMinutes: 10, hasCompletedOnboarding: false, waterRemindersEnabled: true, waterGoalGlasses: 8, waterStartTime: '08:00', waterEndTime: '22:00' }`

```mermaid
flowchart LR
    UI[Screens & Modals] --> Ctx[MedicineContext / SettingsContext]
    Ctx --> Svc[medicineService.js]
    Svc --> Store[storageService.js - AsyncStorage]
    Ctx --> Reconcile[doseReconciler.js - +60m Missed Check]
    Reconcile --> Svc
```

---

## 8. Notification System

Implemented in [`src/services/notificationService.js`](src/services/notificationService.js), [`src/utils/notificationPlanner.js`](src/utils/notificationPlanner.js), and [`plugins/withMediTrackAlarm.js`](plugins/withMediTrackAlarm.js):

- **Permissions**: Checks and requests `expo-notifications` permissions (`POST_NOTIFICATIONS` on Android 13+) during onboarding and in `AlarmToneScreen`. Also provides a shortcut to Android's *"Display over other apps"* (`SYSTEM_ALERT_WINDOW`) settings.
- **Rolling 7-Day Window**: `buildUpcomingNotificationPlan` schedules dose reminders up to `7` days ahead (clamped to `[startDate, endDate]`) to stay well within OS scheduled-notification limits, and `buildUpcomingMissedNotificationPlan` schedules corresponding `MEDITRACK_DOSE_MISSED` alerts at `scheduledTime + 60 min`.
- **Android Notification Channels & Custom Sounds**:
  - `meditrack_alarm_classic_v2` → `classic_bell.wav`
  - `meditrack_alarm_digital_v2` → `digital_alarm.wav`
  - `meditrack_alarm_gentle_v2` → `gentle_reminder.wav`
  - Configured with `AndroidImportance.MAX`, `bypassDnd: true`, `AndroidAudioUsage.ALARM`, and `enforceAudibility: true`.
  - Dedicated `meditrack_water_reminders_v1` and `meditrack_missed_doses_v1` channels (`gentle_reminder.wav`).
- **Custom Native Android Service (`MediTrackNotificationsService.kt`)**:
  - Promotes dose notifications to `Notification.CATEGORY_ALARM` with `fullScreenIntent` and `FLAG_INSISTENT` looping.
  - Automatically clears `FLAG_INSISTENT` after `15,000 ms` (15 seconds).
  - Auto-dismisses the original reminder notification when its `+60 min` missed-dose alert arrives.
  - Handles `BOOT_COMPLETED` / `MY_PACKAGE_REPLACED` intents for reboot persistence.
- **Platform Limitations**:
  - **Expo Go** does not bundle custom `.wav` notification channels, native `MediTrackNotificationsService`, `SYSTEM_ALERT_WINDOW` auto-popup, or `MediTrackOcr`; these features activate in the standalone Android APK build.
  - **Web**: Local notification scheduling is unsupported (`Platform.OS === 'web'` returns early); `AlarmToneScreen` still supports in-browser audio preview.

---

## 9. UI/UX and Design System

### Color Palette ([`src/constants/colors.js`](src/constants/colors.js))
| Token | Light Mode | Dark Mode | Usage |
| :--- | :--- | :--- | :--- |
| `headerBackground` | `#0B2D5B` (Navy) | `#081D3A` | Top headers & drawer brand banner |
| `secondary` | `#14B8A6` (Teal) | `#2DD4BF` | Accents, active indicators, progress ring |
| `background` | `#F8FAFC` | `#0B1120` | Screen canvas background |
| `surface` | `#FFFFFF` | `#1E293B` | Cards, modals, drawer menu |
| `textPrimary` | `#0F172A` | `#F8FAFC` | Primary headings and body |
| `statusTaken` | `#22C55E` | `#4ADE80` | Completed doses |
| `statusPending` | `#3B82F6` | `#60A5FA` | Upcoming/pending doses |
| `statusMissed` | `#EF4444` | `#F87171` | Missed doses & destructive actions |
| `statusWarning` | `#F59E0B` | `#FBBF24` | Snooze / caution indicators |

### Typography, Spacing & Components
- **Typography Scale** ([`src/constants/typography.js`](src/constants/typography.js)): `h1` (26), `h2` (21), `h3` (18), `subtitle` (15), `body` (15), `bodyMedium` (14), `bodySmall` (13), `caption` (12), `button` (15).
- **Spacing & Radii** ([`src/constants/spacing.js`](src/constants/spacing.js)): 4px grid (`xs: 4`, `sm: 8`, `md: 12`, `base: 16`, `lg: 20`, `xl: 24`, `xxl: 32`, `xxxl: 40`) and radii (`sm: 8`, `md: 12`, `lg: 16`, `xl: 22`, `pill: 999`).
- **Reusable Components** (`src/components/common/`): `AppHeader`, `AppCard`, `AppButton`, `ConfirmDialog`, `DateTimeField`, `EmptyState`, `MedicineAvatar`, `StatusBadge`.

### Animation System (`src/animations/`)
- **Tokens & Presets**: Standardized durations (`instant: 110ms`, `fast: 180ms`, `normal: 260ms`, `moderate: 360ms`, `progress: 650ms`, `themeReveal: 700ms`), capped stagger (`maxItems: 8`), and spring physics (`press`, `gentle`, `snappy`, `modal`).
- **Circular Theme Reveal**: `ThemeContext` pre-warms a root Skia snapshot (`makeImageFromView`) while the drawer is open, drives a shared `themeSwitchProgress` on the UI thread at `0ms`, and renders a luminance-masked `<Circle>` expanding from the exact toggle knob center `(cx, cy)` to `computeMaxRevealRadius(cx, cy, width, height)` over `700ms` while a floating live `AnimatedSwitch` glides above the canvas.
- **Accessibility**: `App.js` mounts `<ReducedMotionConfig mode={ReduceMotion.System} />` and `useMotion()` disables decorative entrances and switches theme/language transitions to instant updates when system Reduce Motion is enabled.

---

## 10. Installation and Setup

### Prerequisites
- **Node.js** (LTS 18+ or 20+) and **npm**
- **Expo Go** on Android/iOS (for JS/UI development) or **Android Studio / Android Emulator** (for local native runs)

### Steps
```bash
# 1. Clone the repository
git clone https://github.com/Amr-elawadly/MediTrack.git
cd MediTrack

# 2. Install dependencies
npm install

# 3. Start the Expo Metro development server
npx expo start
```

### Running on Devices & Emulators
- **Android (Expo Go / Emulator)**: Press `a` in the Expo CLI terminal or run `npm run android` (`expo start --android`).
- **iOS (Expo Go / Simulator on macOS)**: Press `i` or run `npm run ios` (`expo start --ios`).
- **Web**: Press `w` or run `npm run web` (`expo start --web`).
- **Local Native Development Build** (required for native `withMediTrackAlarm` & `withMediTrackOcr` modules outside EAS cloud):
  ```bash
  npx expo run:android
  ```

---

## 11. Build and Deployment

MediTrack uses **Expo Continuous Native Generation (CNG)** (`android/` and `ios/` are generated at build time and not committed) and **EAS Build / EAS Update** configured in [`eas.json`](eas.json) and [`app.json`](app.json).

### EAS Build Profiles (`eas.json`)
| Profile | Distribution | Channel | Android Output | Architectures |
| :--- | :--- | :--- | :--- | :--- |
| `development` | `internal` | `development` | Development Client | Default |
| `preview` | `internal` | `preview` | Standalone `.apk` | `arm64-v8a`, `armeabi-v7a` |
| `production` | Store / Direct | `production` | Standalone `.apk` | `arm64-v8a`, `armeabi-v7a` |

### Generating & Installing an Android APK
```bash
# Log in to Expo (once)
eas login

# Build standalone Android APK (preview profile)
eas build -p android --profile preview
```
When the cloud build finishes, open the printed Expo build URL or scan the QR code on Android to download and install the `.apk` (enable *"Install unknown apps"* if prompted).

### Release Automation (`scripts/release.js`)
- **JS-only OTA Update** (lint → commit → push `main` → `eas update --channel production`):
  ```bash
  npm run ship:ota -- "feat: update tip wording"
  ```
  *(Automatically blocks if native files such as `app.json`, `plugins/`, or `assets/sounds/` were modified.)*
- **Native APK Release** (lint → bump `version` + `versionCode` → tag `vX.Y.Z` → push `main` → `eas build -p android --profile production`):
  ```bash
  npm run ship:apk -- "chore: release v1.0.1"
  ```

---

## 12. Error Handling and Limitations

### Implemented Error Handling
- **Corrupted/Missing Storage**: `storageService.js` wraps `JSON.parse`/`JSON.stringify` in `try/catch` and safely falls back to defaults (`DEFAULT_SETTINGS`, `[]`, `{}`).
- **Notification & Audio Resilience**: `notificationService.js` and `soundService.js` guard Web/Expo Go environments and wrap OS scheduling/audio calls in `try/catch` with non-fatal warnings.
- **Skia / Animation Safety**: `ThemeContext.js` enforces a deterministic fallback timer (`DURATION.themeReveal + 24 ms`) and `requestAnimationFrame` snapshot disposal, and falls back to instant theme switching if `makeImageFromView` returns `null` or Reduce Motion is active.
- **Offline Update Check**: `appUpdateService.js` enforces a 5-second `AbortController` timeout and returns `null` silently when offline.

### Known Technical Limitations
- **Android-Only Native Plugins**: `withMediTrackAlarm` (alarm stream/insistent auto-stop/boot receiver) and `withMediTrackOcr` (Google ML Kit Latin text recognition) target Android only; iOS uses standard `expo-notifications` and manual medicine name entry.
- **Expo Go vs. Standalone APK**: Custom `.wav` channels, `SYSTEM_ALERT_WINDOW` auto-popup, and offline ML Kit OCR require the standalone APK build and do not run inside Expo Go.
- **On-Device Physical Testing**: While the standalone Android APK built cleanly on EAS (`preview` profile), full physical-device verification across all OEM Android skins (especially background overlay and battery optimization behavior) depends on the target device's OS settings.

---

## 13. Future Improvements *(Planned — Not Yet Implemented)*

- **In-App APK Download Manifest Population**: Populate `version.json` `apkUrl` on future native releases so installed `1.0.0` APKs prompt users when `1.0.1+` is published.
- **iOS Vision OCR & Critical Alerts**: Add an iOS native Vision text-recognition module and iOS notification parity.
- **Encrypted Local Backup / Export**: Export and import medication history and schedules as an encrypted local JSON/PDF report for doctor visits.
- **Refill & Inventory Tracking**: Track remaining pill count and send low-supply refill reminders.

---

## 14. Developer Information

### Useful Commands
| Command | Description |
| :--- | :--- |
| `npx expo start` | Start the Metro bundler dev server |
| `npx expo lint` | Run ESLint (`eslint-config-expo`) across the workspace |
| `npx expo-doctor` | Validate Expo SDK 58 dependency compatibility and config |
| `npm run ship:ota -- "msg"` | Run lint, push to GitHub, and publish an EAS OTA update |
| `npm run ship:apk -- "msg"` | Bump version, tag, push to GitHub, and build a production APK |

### Contribution Guidelines
1. Keep all application source files in **pure JavaScript (`.js`)** — do not introduce TypeScript files unless migrating the whole project.
2. Preserve **Continuous Native Generation (CNG)** — never commit `android/` or `ios/` directories; apply native changes via config plugins in `plugins/`.
3. Maintain **EN/AR parity** in `src/i18n/en.js` and `src/i18n/ar.js` and verify RTL layout behavior for every UI change.
4. Run `npx expo lint` and `npx expo-doctor` before committing changes.
