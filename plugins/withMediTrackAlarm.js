const fs = require('fs');
const path = require('path');
const {
  AndroidConfig,
  withAndroidManifest,
  withAppBuildGradle,
  withDangerousMod,
} = require('expo/config-plugins');

const ALARM_PERMISSIONS = [
  'android.permission.SYSTEM_ALERT_WINDOW',
  'android.permission.USE_FULL_SCREEN_INTENT',
  'android.permission.WAKE_LOCK',
];

const RECEIVER_NAME = '.MediTrackNotificationsService';

const KOTLIN_SERVICE_SOURCE = `package com.meditrack.app

import android.app.ActivityManager
import android.app.NotificationManager
import android.content.Context
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.provider.Settings
import expo.modules.notifications.notifications.model.Notification
import expo.modules.notifications.notifications.model.NotificationAction
import expo.modules.notifications.notifications.model.NotificationBehaviorRecord
import expo.modules.notifications.notifications.model.NotificationResponse
import expo.modules.notifications.service.NotificationsService
import expo.modules.notifications.service.delegates.ExpoHandlingDelegate
import expo.modules.notifications.service.delegates.ExpoPresentationDelegate
import expo.modules.notifications.service.interfaces.PresentationDelegate

/**
 * Custom NotificationsService that promotes MediTrack reminders to ALARM category
 * with full-screen intent, insistent sound looping, and background overlay auto-popup.
 */
class MediTrackNotificationsService : NotificationsService() {
  override fun getPresentationDelegate(context: Context): PresentationDelegate {
    return MediTrackPresentationDelegate(context)
  }
}

class MediTrackPresentationDelegate(context: Context) : ExpoPresentationDelegate(context) {
  override suspend fun createNotification(
    notification: Notification,
    notificationBehavior: NotificationBehaviorRecord?
  ): android.app.Notification {
    val built = super.createNotification(notification, notificationBehavior)
    val bodyJson = notification.notificationRequest?.content?.body
    val notifType = bodyJson?.optString("type") ?: ""
    if (notifType == "MEDITRACK_WATER_REMINDER" || notifType == "MEDITRACK_DOSE_MISSED") {
      if (notifType == "MEDITRACK_DOSE_MISSED") {
        val missedSlotId = bodyJson?.optString("slotId") ?: ""
        if (missedSlotId.isNotEmpty()) {
          try {
            val nm = context.getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager
            nm?.activeNotifications?.forEach { sbn ->
              val parsed = getNotification(sbn)
              val activeBody = parsed?.notificationRequest?.content?.body
              if (
                activeBody?.optString("type") == "MEDITRACK_DOSE_REMINDER" &&
                  activeBody.optString("slotId") == missedSlotId
              ) {
                nm.cancel(sbn.tag, sbn.id)
              }
            }
          } catch (_: Throwable) {
          }
        }
      }
      built.category = android.app.Notification.CATEGORY_REMINDER
      return built
    }

    built.category = android.app.Notification.CATEGORY_ALARM
    if (built.contentIntent != null) {
      built.fullScreenIntent = built.contentIntent
    }
    built.flags = built.flags or android.app.Notification.FLAG_INSISTENT

    val reqTag = notification.notificationRequest?.identifier
    if (reqTag != null) {
      val appCtx = context.applicationContext
      Handler(Looper.getMainLooper()).postDelayed({
        try {
          val nm = appCtx.getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager
          val active = nm?.activeNotifications?.firstOrNull { it.tag == reqTag }
          if (active != null) {
            val silenced = active.notification.clone()
            silenced.flags =
              (silenced.flags and android.app.Notification.FLAG_INSISTENT.inv()) or
                android.app.Notification.FLAG_ONLY_ALERT_ONCE
            nm.notify(active.tag, active.id, silenced)
          }
        } catch (_: Throwable) {
        }
      }, 15_000L)
    }

    if (!isAppInForeground(context) && canDrawOverlays(context)) {
      val action = NotificationAction(NotificationResponse.DEFAULT_ACTION_IDENTIFIER, null, true)
      val response = NotificationResponse(action, notification)
      Handler(Looper.getMainLooper()).post {
        try {
          ExpoHandlingDelegate(context).handleNotificationResponse(response)
        } catch (_: Throwable) {
        }
      }
    }

    return built
  }

  private fun canDrawOverlays(ctx: Context): Boolean {
    return Build.VERSION.SDK_INT < Build.VERSION_CODES.M || Settings.canDrawOverlays(ctx)
  }

  private fun isAppInForeground(ctx: Context): Boolean {
    val am = ctx.getSystemService(Context.ACTIVITY_SERVICE) as? ActivityManager ?: return false
    val pkg = ctx.packageName
    val procs = am.runningAppProcesses ?: return false
    return procs.any {
      it.processName == pkg &&
        it.importance == ActivityManager.RunningAppProcessInfo.IMPORTANCE_FOREGROUND
    }
  }
}
`;

function withMediTrackManifest(config) {
  return withAndroidManifest(config, (cfg) => {
    const manifest = cfg.modResults;

    // 1. Ensure required alarm & overlay permissions
    for (const perm of ALARM_PERMISSIONS) {
      AndroidConfig.Permissions.addPermission(manifest, perm);
    }

    // 2. Allow MainActivity to appear over lock screen and turn screen on
    const mainApp = AndroidConfig.Manifest.getMainApplicationOrThrow(manifest);
    const activities = mainApp.activity || [];
    const mainActivity = activities.find((a) => a.$?.['android:name'] === '.MainActivity');
    if (mainActivity) {
      mainActivity.$['android:showWhenLocked'] = 'true';
      mainActivity.$['android:turnScreenOn'] = 'true';
    }

    // 3. Register high-priority MediTrackNotificationsService receiver
    if (!mainApp.receiver) {
      mainApp.receiver = [];
    }

    const exists = mainApp.receiver.some((r) => r.$?.['android:name'] === RECEIVER_NAME);
    if (!exists) {
      mainApp.receiver.push({
        $: {
          'android:name': RECEIVER_NAME,
          'android:enabled': 'true',
          'android:exported': 'false',
        },
        'intent-filter': [
          {
            $: { 'android:priority': '1' },
            action: [
              { $: { 'android:name': 'expo.modules.notifications.NOTIFICATION_EVENT' } },
              { $: { 'android:name': 'android.intent.action.BOOT_COMPLETED' } },
              { $: { 'android:name': 'android.intent.action.REBOOT' } },
              { $: { 'android:name': 'android.intent.action.QUICKBOOT_POWERON' } },
              { $: { 'android:name': 'com.htc.intent.action.QUICKBOOT_POWERON' } },
              { $: { 'android:name': 'android.intent.action.MY_PACKAGE_REPLACED' } },
            ],
          },
        ],
      });
    }

    return cfg;
  });
}

function withMediTrackBuildGradle(config) {
  return withAppBuildGradle(config, (cfg) => {
    if (cfg.modResults.language === 'groovy') {
      const notifVersion = require('expo-notifications/package.json').version;
      const targetDep = `if (findProject(':expo-notifications') != null) { implementation project(':expo-notifications') } else { implementation 'host.exp.exponent:expo.modules.notifications:${notifVersion}' }`;
      if (!cfg.modResults.contents.includes('expo.modules.notifications')) {
        cfg.modResults.contents = cfg.modResults.contents.replace(
          /dependencies\s*\{/,
          `dependencies {\n    ${targetDep}`
        );
      }
    }
    return cfg;
  });
}

function withMediTrackKotlinSource(config) {
  return withDangerousMod(config, [
    'android',
    async (cfg) => {
      const targetDir = path.join(
        cfg.modRequest.platformProjectRoot,
        'app',
        'src',
        'main',
        'java',
        'com',
        'meditrack',
        'app'
      );
      fs.mkdirSync(targetDir, { recursive: true });
      fs.writeFileSync(
        path.join(targetDir, 'MediTrackNotificationsService.kt'),
        KOTLIN_SERVICE_SOURCE,
        'utf8'
      );
      return cfg;
    },
  ]);
}

module.exports = function withMediTrackAlarm(config) {
  config = withMediTrackManifest(config);
  config = withMediTrackBuildGradle(config);
  config = withMediTrackKotlinSource(config);
  return config;
};
