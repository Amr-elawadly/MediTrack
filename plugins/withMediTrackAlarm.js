const fs = require('fs');
const path = require('path');
const {
  AndroidConfig,
  withAndroidManifest,
  withAppBuildGradle,
  withDangerousMod,
  withMainApplication,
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
import android.media.AudioManager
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
    val appCtx = context.applicationContext
    val channelId = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      built.channelId ?: ""
    } else {
      ""
    }
    val rawSoundName = when {
      channelId.contains("digital") -> "digital_alarm"
      channelId.contains("gentle") -> "gentle_reminder"
      else -> "classic_bell"
    }

    try {
      val am = appCtx.getSystemService(Context.AUDIO_SERVICE) as? AudioManager
      val isSilentOrVibrate = am == null ||
        am.ringerMode != AudioManager.RINGER_MODE_NORMAL ||
        am.getStreamVolume(AudioManager.STREAM_NOTIFICATION) == 0
      if (isSilentOrVibrate) {
        Handler(Looper.getMainLooper()).post {
          MediTrackAlarmPlayer.start(appCtx, rawSoundName, 15_000L)
        }
      }
    } catch (_: Throwable) {
    }

    if (reqTag != null) {
      Handler(Looper.getMainLooper()).postDelayed({
        try {
          MediTrackAlarmPlayer.stop()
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
      val titleStr = notification.notificationRequest?.content?.title ?: ""
      val bodyCopy = bodyJson?.toString() ?: "{}"
      Handler(Looper.getMainLooper()).post {
        try {
          MediTrackOverlayWindow.show(appCtx, reqTag, bodyCopy, titleStr)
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

const ALARM_PLAYER_KOTLIN = `package com.meditrack.app

import android.content.Context
import android.media.AudioAttributes
import android.media.MediaPlayer
import android.os.Handler
import android.os.Looper

object MediTrackAlarmPlayer {
  private val handler = Handler(Looper.getMainLooper())
  @Volatile
  private var player: MediaPlayer? = null
  private var stopRunnable: Runnable? = null

  @Synchronized
  fun start(appCtx: Context, rawResName: String, durationMs: Long = 15_000L) {
    stop()
    try {
      var resId = appCtx.resources.getIdentifier(rawResName, "raw", appCtx.packageName)
      if (resId == 0) {
        resId = appCtx.resources.getIdentifier("classic_bell", "raw", appCtx.packageName)
      }
      if (resId == 0) return

      val afd = appCtx.resources.openRawResourceFd(resId) ?: return
      val mp = MediaPlayer()
      val attrs = AudioAttributes.Builder()
        .setUsage(AudioAttributes.USAGE_ALARM)
        .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
        .build()
      mp.setAudioAttributes(attrs)
      mp.setDataSource(afd.fileDescriptor, afd.startOffset, afd.length)
      afd.close()
      mp.isLooping = true
      mp.setVolume(1.0f, 1.0f)
      mp.prepare()
      mp.start()
      player = mp

      val r = Runnable { stop() }
      stopRunnable = r
      handler.postDelayed(r, durationMs)
    } catch (_: Throwable) {
      stop()
    }
  }

  @Synchronized
  fun stop() {
    stopRunnable?.let { handler.removeCallbacks(it) }
    stopRunnable = null
    val mp = player ?: return
    player = null
    try {
      if (mp.isPlaying) {
        mp.stop()
      }
    } catch (_: Throwable) {
    }
    try {
      mp.release()
    } catch (_: Throwable) {
    }
  }
}
`;

const OVERLAY_WINDOW_KOTLIN = `package com.meditrack.app

import android.app.NotificationManager
import android.content.Context
import android.graphics.Color
import android.graphics.PixelFormat
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.os.Build
import android.provider.Settings
import android.util.TypedValue
import android.view.Gravity
import android.view.View
import android.view.WindowManager
import android.widget.FrameLayout
import android.widget.LinearLayout
import android.widget.TextView
import org.json.JSONArray
import org.json.JSONObject

object MediTrackOverlayWindow {
  private const val PREFS_NAME = "meditrack_overlay_prefs"
  private const val KEY_PENDING_ACTIONS = "pending_actions"

  @Volatile
  private var activeView: View? = null

  private fun dp(ctx: Context, value: Int): Int {
    return TypedValue.applyDimension(
      TypedValue.COMPLEX_UNIT_DIP,
      value.toFloat(),
      ctx.resources.displayMetrics
    ).toInt()
  }

  private fun formatTime12h(time24: String, isArabic: Boolean): String {
    val parts = time24.split(":")
    if (parts.size < 2) return time24
    val h = parts[0].toIntOrNull() ?: return time24
    val m = parts[1].toIntOrNull() ?: 0
    val isPm = h >= 12
    val h12 = when {
      h == 0 -> 12
      h > 12 -> h - 12
      else -> h
    }
    val mStr = m.toString().padStart(2, '0')
    val suffix = if (isArabic) {
      if (isPm) "م" else "ص"
    } else {
      if (isPm) "PM" else "AM"
    }
    return "$h12:$mStr $suffix"
  }

  fun show(appCtx: Context, reqTag: String?, bodyJsonStr: String, titleStr: String) {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M && !Settings.canDrawOverlays(appCtx)) {
      return
    }
    dismiss(appCtx)

    val data = try {
      JSONObject(bodyJsonStr)
    } catch (_: Throwable) {
      JSONObject()
    }

    val isArabic = titleStr.any { it in '\\u0600'..'\\u06FF' }
    val slotId = data.optString("slotId", "")
    val medicineId = data.optString("medicineId", "")
    val medicineName = data.optString("medicineName", "").ifBlank {
      if (isArabic) "تذكير الدواء" else "Medicine Reminder"
    }
    val dosage = data.optString("dosage", "")
    val time24 = data.optString("time24", "")
    val dateKey = data.optString("dateKey", "")
    val scheduledISO = data.optString("scheduledISO", "")
    val formattedTime = if (time24.isNotBlank()) formatTime12h(time24, isArabic) else ""

    val wm = appCtx.getSystemService(Context.WINDOW_SERVICE) as? WindowManager ?: return

    val root = FrameLayout(appCtx).apply {
      setBackgroundColor(Color.parseColor("#8C0B2D5B"))
      setPadding(dp(appCtx, 24), dp(appCtx, 24), dp(appCtx, 24), dp(appCtx, 24))
    }

    val cardBg = GradientDrawable().apply {
      setColor(Color.WHITE)
      cornerRadius = dp(appCtx, 24).toFloat()
    }

    val card = LinearLayout(appCtx).apply {
      orientation = LinearLayout.VERTICAL
      gravity = Gravity.CENTER_HORIZONTAL
      background = cardBg
      setPadding(dp(appCtx, 22), dp(appCtx, 18), dp(appCtx, 22), dp(appCtx, 22))
      elevation = dp(appCtx, 12).toFloat()
    }

    // Top row with close button
    val topRow = FrameLayout(appCtx)
    val closeBtn = TextView(appCtx).apply {
      text = "✕"
      setTextColor(Color.parseColor("#94A3B8"))
      setTextSize(TypedValue.COMPLEX_UNIT_SP, 20f)
      setPadding(dp(appCtx, 8), dp(appCtx, 2), dp(appCtx, 8), dp(appCtx, 2))
      setOnClickListener {
        cancelNotification(appCtx, reqTag)
        dismiss(appCtx)
      }
    }
    topRow.addView(
      closeBtn,
      FrameLayout.LayoutParams(
        FrameLayout.LayoutParams.WRAP_CONTENT,
        FrameLayout.LayoutParams.WRAP_CONTENT,
        Gravity.END
      )
    )
    card.addView(
      topRow,
      LinearLayout.LayoutParams(
        LinearLayout.LayoutParams.MATCH_PARENT,
        LinearLayout.LayoutParams.WRAP_CONTENT
      )
    )

    // Amber bell badge
    val bellCircleBg = GradientDrawable().apply {
      shape = GradientDrawable.OVAL
      setColor(Color.parseColor("#FEF3C7"))
    }
    val bellBadge = TextView(appCtx).apply {
      text = "🔔"
      gravity = Gravity.CENTER
      setTextSize(TypedValue.COMPLEX_UNIT_SP, 30f)
      background = bellCircleBg
    }
    val bellParams = LinearLayout.LayoutParams(dp(appCtx, 74), dp(appCtx, 74)).apply {
      bottomMargin = dp(appCtx, 14)
    }
    card.addView(bellBadge, bellParams)

    // Subtitle
    val subtitleTv = TextView(appCtx).apply {
      text = if (isArabic) "حان وقت تناول دوائك!" else "Time to take your medicine!"
      setTextColor(Color.parseColor("#64748B"))
      setTextSize(TypedValue.COMPLEX_UNIT_SP, 15f)
      setTypeface(Typeface.DEFAULT, Typeface.BOLD)
      gravity = Gravity.CENTER
    }
    card.addView(subtitleTv)

    // Medicine Name
    val nameTv = TextView(appCtx).apply {
      text = medicineName
      setTextColor(Color.parseColor("#0B2D5B"))
      setTextSize(TypedValue.COMPLEX_UNIT_SP, 24f)
      setTypeface(Typeface.DEFAULT, Typeface.BOLD)
      gravity = Gravity.CENTER
    }
    val nameParams = LinearLayout.LayoutParams(
      LinearLayout.LayoutParams.MATCH_PARENT,
      LinearLayout.LayoutParams.WRAP_CONTENT
    ).apply {
      topMargin = dp(appCtx, 6)
    }
    card.addView(nameTv, nameParams)

    // Dosage
    if (dosage.isNotBlank()) {
      val dosageTv = TextView(appCtx).apply {
        text = dosage
        setTextColor(Color.parseColor("#14B8A6"))
        setTextSize(TypedValue.COMPLEX_UNIT_SP, 17f)
        setTypeface(Typeface.DEFAULT, Typeface.BOLD)
        gravity = Gravity.CENTER
      }
      val dosageParams = LinearLayout.LayoutParams(
        LinearLayout.LayoutParams.WRAP_CONTENT,
        LinearLayout.LayoutParams.WRAP_CONTENT
      ).apply {
        topMargin = dp(appCtx, 4)
      }
      card.addView(dosageTv, dosageParams)
    }

    // Scheduled time
    if (formattedTime.isNotBlank()) {
      val timeTv = TextView(appCtx).apply {
        text = if (isArabic) "الموعد المجدول: $formattedTime" else "Scheduled for $formattedTime"
        setTextColor(Color.parseColor("#94A3B8"))
        setTextSize(TypedValue.COMPLEX_UNIT_SP, 13f)
        gravity = Gravity.CENTER
      }
      val timeParams = LinearLayout.LayoutParams(
        LinearLayout.LayoutParams.WRAP_CONTENT,
        LinearLayout.LayoutParams.WRAP_CONTENT
      ).apply {
        topMargin = dp(appCtx, 4)
      }
      card.addView(timeTv, timeParams)
    }

    fun dispatchAction(actionType: String) {
      cancelNotification(appCtx, reqTag)
      dismiss(appCtx)
      val payload = JSONObject().apply {
        put("action", actionType)
        put("slotId", slotId)
        put("medicineId", medicineId)
        put("medicineName", medicineName)
        put("dosage", dosage)
        put("dateKey", dateKey)
        put("time24", time24)
        put("scheduledISO", scheduledISO)
        put("timestamp", System.currentTimeMillis())
      }
      val deliveredLive = MediTrackOverlayModule.emitActionIfActive(payload.toString())
      if (!deliveredLive) {
        savePendingAction(appCtx, payload)
      }
    }

    // Mark as Taken button (Primary Navy)
    val takenBg = GradientDrawable().apply {
      setColor(Color.parseColor("#0B2D5B"))
      cornerRadius = dp(appCtx, 14).toFloat()
    }
    val takenBtn = TextView(appCtx).apply {
      text = if (isArabic) "✓  تم التناول" else "✓  Mark as Taken"
      setTextColor(Color.WHITE)
      setTextSize(TypedValue.COMPLEX_UNIT_SP, 16f)
      setTypeface(Typeface.DEFAULT, Typeface.BOLD)
      gravity = Gravity.CENTER
      background = takenBg
      setOnClickListener { dispatchAction("taken") }
    }
    val takenParams = LinearLayout.LayoutParams(
      LinearLayout.LayoutParams.MATCH_PARENT,
      dp(appCtx, 50)
    ).apply {
      topMargin = dp(appCtx, 22)
    }
    card.addView(takenBtn, takenParams)

    // Remind Later button (Outlined Navy)
    val snoozeBg = GradientDrawable().apply {
      setColor(Color.WHITE)
      setStroke(dp(appCtx, 2), Color.parseColor("#0B2D5B"))
      cornerRadius = dp(appCtx, 14).toFloat()
    }
    val snoozeBtn = TextView(appCtx).apply {
      text = if (isArabic) "⏰  تذكير لاحقاً" else "⏰  Remind Later"
      setTextColor(Color.parseColor("#0B2D5B"))
      setTextSize(TypedValue.COMPLEX_UNIT_SP, 16f)
      setTypeface(Typeface.DEFAULT, Typeface.BOLD)
      gravity = Gravity.CENTER
      background = snoozeBg
      setOnClickListener { dispatchAction("snooze") }
    }
    val snoozeParams = LinearLayout.LayoutParams(
      LinearLayout.LayoutParams.MATCH_PARENT,
      dp(appCtx, 50)
    ).apply {
      topMargin = dp(appCtx, 12)
    }
    card.addView(snoozeBtn, snoozeParams)

    val cardParams = FrameLayout.LayoutParams(
      FrameLayout.LayoutParams.MATCH_PARENT,
      FrameLayout.LayoutParams.WRAP_CONTENT,
      Gravity.CENTER
    )
    root.addView(card, cardParams)

    val overlayType = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY
    } else {
      @Suppress("DEPRECATION")
      WindowManager.LayoutParams.TYPE_PHONE
    }

    @Suppress("DEPRECATION")
    val layoutParams = WindowManager.LayoutParams(
      WindowManager.LayoutParams.MATCH_PARENT,
      WindowManager.LayoutParams.MATCH_PARENT,
      overlayType,
      WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED or
        WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON or
        WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON or
        WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN,
      PixelFormat.TRANSLUCENT
    ).apply {
      gravity = Gravity.CENTER
    }

    try {
      wm.addView(root, layoutParams)
      activeView = root
    } catch (_: Throwable) {
      activeView = null
    }
  }

  fun dismiss(appCtx: Context) {
    val view = activeView ?: return
    activeView = null
    try {
      val wm = appCtx.getSystemService(Context.WINDOW_SERVICE) as? WindowManager
      wm?.removeView(view)
    } catch (_: Throwable) {
    }
  }

  private fun cancelNotification(appCtx: Context, reqTag: String?) {
    MediTrackAlarmPlayer.stop()
    try {
      val nm = appCtx.getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager
        ?: return
      if (!reqTag.isNullOrBlank()) {
        nm.activeNotifications?.forEach { sbn ->
          if (sbn.tag == reqTag) {
            nm.cancel(sbn.tag, sbn.id)
          }
        }
      }
    } catch (_: Throwable) {
    }
  }

  private fun savePendingAction(appCtx: Context, payload: JSONObject) {
    try {
      val prefs = appCtx.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
      val existing = prefs.getString(KEY_PENDING_ACTIONS, "[]") ?: "[]"
      val arr = try {
        JSONArray(existing)
      } catch (_: Throwable) {
        JSONArray()
      }
      arr.put(payload)
      prefs.edit().putString(KEY_PENDING_ACTIONS, arr.toString()).apply()
    } catch (_: Throwable) {
    }
  }

  fun consumePendingActionsJson(appCtx: Context): String {
    return try {
      val prefs = appCtx.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
      val existing = prefs.getString(KEY_PENDING_ACTIONS, "[]") ?: "[]"
      prefs.edit().remove(KEY_PENDING_ACTIONS).apply()
      existing
    } catch (_: Throwable) {
      "[]"
    }
  }
}
`;

const OVERLAY_MODULE_KOTLIN = `package com.meditrack.app

import android.content.Intent
import android.net.Uri
import android.os.Build
import android.provider.Settings
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.modules.core.DeviceEventManagerModule

class MediTrackOverlayModule(reactContext: ReactApplicationContext) :
  ReactContextBaseJavaModule(reactContext) {

  init {
    activeInstance = this
  }

  override fun getName(): String = NAME

  override fun invalidate() {
    if (activeInstance === this) {
      activeInstance = null
    }
    super.invalidate()
  }

  @ReactMethod
  fun canDrawOverlays(promise: Promise) {
    try {
      val allowed =
        Build.VERSION.SDK_INT < Build.VERSION_CODES.M ||
          Settings.canDrawOverlays(reactApplicationContext)
      promise.resolve(allowed)
    } catch (err: Exception) {
      promise.reject("OVERLAY_CHECK_ERROR", err.message, err)
    }
  }

  @ReactMethod
  fun openOverlaySettings(promise: Promise) {
    val pkgUri = Uri.parse("package:" + reactApplicationContext.packageName)
    try {
      val intent = Intent(
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
          Settings.ACTION_MANAGE_OVERLAY_PERMISSION
        } else {
          Settings.ACTION_APPLICATION_DETAILS_SETTINGS
        },
        pkgUri
      )
      intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      reactApplicationContext.startActivity(intent)
      promise.resolve(true)
    } catch (_: Exception) {
      try {
        val fallback = Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, pkgUri)
        fallback.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        reactApplicationContext.startActivity(fallback)
        promise.resolve(true)
      } catch (err: Exception) {
        promise.reject("OVERLAY_SETTINGS_ERROR", err.message, err)
      }
    }
  }

  @ReactMethod
  fun stopNativeAlarm() {
    MediTrackAlarmPlayer.stop()
  }

  @ReactMethod
  fun consumePendingOverlayActions(promise: Promise) {
    try {
      val json = MediTrackOverlayWindow.consumePendingActionsJson(
        reactApplicationContext.applicationContext
      )
      promise.resolve(json)
    } catch (err: Exception) {
      promise.reject("OVERLAY_CONSUME_ERROR", err.message, err)
    }
  }

  private fun emitAction(jsonPayload: String): Boolean {
    return try {
      if (!reactApplicationContext.hasActiveReactInstance()) {
        return false
      }
      reactApplicationContext
        .getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
        .emit("MediTrackOverlayAction", jsonPayload)
      true
    } catch (_: Throwable) {
      false
    }
  }

  companion object {
    const val NAME = "MediTrackOverlay"

    @Volatile
    private var activeInstance: MediTrackOverlayModule? = null

    fun emitActionIfActive(jsonPayload: String): Boolean {
      return activeInstance?.emitAction(jsonPayload) ?: false
    }
  }
}
`;

const OVERLAY_PACKAGE_KOTLIN = `package com.meditrack.app

import com.facebook.react.BaseReactPackage
import com.facebook.react.bridge.NativeModule
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.module.model.ReactModuleInfo
import com.facebook.react.module.model.ReactModuleInfoProvider

class MediTrackOverlayPackage : BaseReactPackage() {
  override fun getModule(name: String, reactContext: ReactApplicationContext): NativeModule? {
    return if (name == MediTrackOverlayModule.NAME) {
      MediTrackOverlayModule(reactContext)
    } else {
      null
    }
  }

  override fun getReactModuleInfoProvider(): ReactModuleInfoProvider {
    return ReactModuleInfoProvider {
      mapOf(
        MediTrackOverlayModule.NAME to ReactModuleInfo(
          MediTrackOverlayModule.NAME,
          MediTrackOverlayModule::class.java.name,
          false,
          false,
          false,
          false
        )
      )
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

function withMediTrackMainApplication(config) {
  return withMainApplication(config, (cfg) => {
    let contents = cfg.modResults.contents;
    if (contents.includes('MediTrackOverlayPackage()')) {
      return cfg;
    }

    if (/PackageList\(this\)\.packages\.apply\s*\{/.test(contents)) {
      contents = contents.replace(
        /PackageList\(this\)\.packages\.apply\s*\{/,
        'PackageList(this).packages.apply {\n              add(MediTrackOverlayPackage())'
      );
    } else if (/PackageList\(this\)\.packages/.test(contents)) {
      contents = contents.replace(
        /PackageList\(this\)\.packages/,
        'PackageList(this).packages.apply {\n              add(MediTrackOverlayPackage())\n            }'
      );
    }

    cfg.modResults.contents = contents;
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
      fs.writeFileSync(
        path.join(targetDir, 'MediTrackAlarmPlayer.kt'),
        ALARM_PLAYER_KOTLIN,
        'utf8'
      );
      fs.writeFileSync(
        path.join(targetDir, 'MediTrackOverlayWindow.kt'),
        OVERLAY_WINDOW_KOTLIN,
        'utf8'
      );
      fs.writeFileSync(
        path.join(targetDir, 'MediTrackOverlayModule.kt'),
        OVERLAY_MODULE_KOTLIN,
        'utf8'
      );
      fs.writeFileSync(
        path.join(targetDir, 'MediTrackOverlayPackage.kt'),
        OVERLAY_PACKAGE_KOTLIN,
        'utf8'
      );
      return cfg;
    },
  ]);
}

module.exports = function withMediTrackAlarm(config) {
  config = withMediTrackManifest(config);
  config = withMediTrackBuildGradle(config);
  config = withMediTrackMainApplication(config);
  config = withMediTrackKotlinSource(config);
  return config;
};
