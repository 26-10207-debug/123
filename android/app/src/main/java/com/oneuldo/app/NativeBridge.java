package com.oneuldo.app;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.app.AppOpsManager;
import android.Manifest;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import android.webkit.JavascriptInterface;
import android.util.Base64;
import java.io.File;
import java.io.FileOutputStream;
import java.util.Calendar;
import org.json.JSONArray;
import org.json.JSONObject;

final class NativeBridge {
    static final String PREFS = "oneuldo-native";
    static final String ALARMS = "alarms";
    static final String LIMITS = "limits";
    private final MainActivity activity;

    NativeBridge(MainActivity activity) { this.activity = activity; }

    @JavascriptInterface public void syncAlarms(String json) {
        String previous = activity.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString(ALARMS, "[]");
        cancelAlarms(activity, previous);
        String prepared = prepareAlarmSounds(json);
        activity.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putString(ALARMS, prepared).apply();
        scheduleAlarms(activity, prepared);
    }

    private String prepareAlarmSounds(String json) {
        try {
            JSONArray alarms = new JSONArray(json);
            for (int index = 0; index < alarms.length(); index++) {
                JSONObject alarm = alarms.getJSONObject(index);
                String data = alarm.optString("soundData");
                if ("music".equals(alarm.optString("soundPreset")) && data.startsWith("data:audio") && data.contains(",")) {
                    File file = new File(activity.getFilesDir(), "alarm-" + alarm.optString("id").replaceAll("[^a-zA-Z0-9_-]", "") + ".audio");
                    try (FileOutputStream output = new FileOutputStream(file)) {
                        output.write(Base64.decode(data.substring(data.indexOf(',') + 1), Base64.DEFAULT));
                    }
                    alarm.put("soundPath", file.getAbsolutePath());
                }
                alarm.remove("soundData");
            }
            return alarms.toString();
        } catch (Exception ignored) { return "[]"; }
    }

    @JavascriptInterface public void syncAppLimits(String json) {
        activity.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putString(LIMITS, json).apply();
        AppLimitService.start(activity);
    }

    @JavascriptInterface public void requestPermission(String permission) {
        activity.runOnUiThread(() -> {
            Intent intent;
            if ("notification".equals(permission) && Build.VERSION.SDK_INT >= 33) {
                activity.requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, 100);
                return;
            }
            if ("usage".equals(permission)) {
                intent = new Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS);
            } else if ("overlay".equals(permission)) {
                intent = new Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
                        Uri.parse("package:" + activity.getPackageName()));
            } else if ("alarm".equals(permission) && Build.VERSION.SDK_INT >= 31) {
                intent = new Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM,
                        Uri.parse("package:" + activity.getPackageName()));
            } else {
                intent = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
                        Uri.parse("package:" + activity.getPackageName()));
            }
            activity.startActivity(intent);
        });
    }

    @JavascriptInterface public boolean hasPermission(String permission) {
        if ("notification".equals(permission)) return Build.VERSION.SDK_INT < 33
                || activity.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED;
        if ("overlay".equals(permission)) return Settings.canDrawOverlays(activity);
        if ("alarm".equals(permission)) return Build.VERSION.SDK_INT < 31
                || activity.getSystemService(AlarmManager.class).canScheduleExactAlarms();
        if ("usage".equals(permission)) {
            AppOpsManager ops = (AppOpsManager) activity.getSystemService(Context.APP_OPS_SERVICE);
            return ops.checkOpNoThrow(AppOpsManager.OPSTR_GET_USAGE_STATS,
                    android.os.Process.myUid(), activity.getPackageName()) == AppOpsManager.MODE_ALLOWED;
        }
        return false;
    }

    @JavascriptInterface public int getUsageMinutes(String appId) {
        return AppLimitService.getUsageMinutes(activity, appId);
    }

    @JavascriptInterface public void requestAppUpdate() {
        activity.runOnUiThread(activity::requestAppUpdate);
    }

    @JavascriptInterface public void requestGoogleSignIn() { activity.runOnUiThread(activity::requestGoogleSignIn); }

    @JavascriptInterface public void signOutGoogle() { activity.runOnUiThread(activity::signOutGoogle); }

    static void scheduleStoredAlarms(Context context) {
        String json = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString(ALARMS, "[]");
        scheduleAlarms(context, json);
    }

    static void scheduleAlarms(Context context, String json) {
        try {
            JSONArray alarms = new JSONArray(json);
            AlarmManager manager = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
            for (int index = 0; index < alarms.length(); index++) {
                JSONObject alarm = alarms.getJSONObject(index);
                if (!alarm.optBoolean("enabled", true)) continue;
                long trigger = nextTrigger(alarm);
                if (trigger == 0) continue;
                Intent intent = new Intent(context, AlarmReceiver.class)
                        .putExtra("label", alarm.optString("label", "ONEULDO 알람"))
                        .putExtra("soundPreset", alarm.optString("soundPreset", "default"))
                        .putExtra("soundPath", alarm.optString("soundPath"));
                PendingIntent pending = PendingIntent.getBroadcast(context,
                        alarm.optString("id").hashCode(), intent,
                        PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
                if (Build.VERSION.SDK_INT < 31 || manager.canScheduleExactAlarms()) {
                    manager.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, trigger, pending);
                } else {
                    manager.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, trigger, pending);
                }
            }
        } catch (Exception ignored) { }
    }

    private static void cancelAlarms(Context context, String json) {
        try {
            JSONArray alarms = new JSONArray(json);
            AlarmManager manager = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
            for (int index = 0; index < alarms.length(); index++) {
                JSONObject alarm = alarms.getJSONObject(index);
                PendingIntent pending = PendingIntent.getBroadcast(context,
                        alarm.optString("id").hashCode(), new Intent(context, AlarmReceiver.class),
                        PendingIntent.FLAG_NO_CREATE | PendingIntent.FLAG_IMMUTABLE);
                if (pending != null) { manager.cancel(pending); pending.cancel(); }
            }
        } catch (Exception ignored) { }
    }

    private static long nextTrigger(JSONObject alarm) throws Exception {
        String[] time = alarm.getString("time").split(":");
        JSONArray days = alarm.getJSONArray("days");
        Calendar now = Calendar.getInstance();
        for (int offset = 0; offset < 8; offset++) {
            Calendar candidate = (Calendar) now.clone();
            candidate.add(Calendar.DAY_OF_YEAR, offset);
            candidate.set(Calendar.HOUR_OF_DAY, Integer.parseInt(time[0]));
            candidate.set(Calendar.MINUTE, Integer.parseInt(time[1]));
            candidate.set(Calendar.SECOND, 0);
            candidate.set(Calendar.MILLISECOND, 0);
            int webDay = candidate.get(Calendar.DAY_OF_WEEK) - 1;
            for (int i = 0; i < days.length(); i++) {
                if (days.getInt(i) == webDay && candidate.after(now)) return candidate.getTimeInMillis();
            }
        }
        return 0;
    }
}
