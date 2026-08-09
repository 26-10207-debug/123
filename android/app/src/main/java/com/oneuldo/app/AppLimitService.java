package com.oneuldo.app;

import android.app.Notification;
import android.app.Service;
import android.app.usage.UsageEvents;
import android.app.usage.UsageStats;
import android.app.usage.UsageStatsManager;
import android.content.Context;
import android.content.Intent;
import android.graphics.Color;
import android.graphics.PixelFormat;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.provider.Settings;
import android.view.Gravity;
import android.view.View;
import android.view.WindowManager;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.TextView;
import java.util.Calendar;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.json.JSONArray;
import org.json.JSONObject;

public final class AppLimitService extends Service {
    private static final Map<String, String> PACKAGES = new HashMap<>();
    static {
        PACKAGES.put("instagram", "com.instagram.android");
        PACKAGES.put("youtube", "com.google.android.youtube");
        PACKAGES.put("google", "com.google.android.googlequicksearchbox");
        PACKAGES.put("chrome", "com.android.chrome");
        PACKAGES.put("brawlstars", "com.supercell.brawlstars");
        PACKAGES.put("messages", "com.google.android.apps.messaging");
    }

    private final Handler handler = new Handler(Looper.getMainLooper());
    private WindowManager windowManager;
    private View blocker;
    private String blockedPackage;
    private final Runnable check = new Runnable() {
        @Override public void run() {
            enforceLimits();
            handler.postDelayed(this, 3000);
        }
    };

    static void start(Context context) {
        Intent intent = new Intent(context, AppLimitService.class);
        if (Build.VERSION.SDK_INT >= 26) context.startForegroundService(intent);
        else context.startService(intent);
    }

    static int getUsageMinutes(Context context, String appId) {
        String packageName = PACKAGES.get(appId);
        if (packageName == null) {
            try {
                JSONObject config = new JSONObject(context.getSharedPreferences(NativeBridge.PREFS, MODE_PRIVATE).getString(NativeBridge.LIMITS, "{}"));
                for (String mode : new String[]{"always", "focus"}) {
                    JSONArray rules = config.optJSONArray(mode);
                    for (int i = 0; rules != null && i < rules.length(); i++) if (appId.equals(rules.getJSONObject(i).optString("id"))) packageName = rules.getJSONObject(i).optString("packageName");
                }
            } catch (Exception ignored) { }
        }
        if (packageName == null) return -1;
        UsageStatsManager manager = (UsageStatsManager) context.getSystemService(USAGE_STATS_SERVICE);
        return (int) (usedToday(manager, packageName) / 60000L);
    }

    @Override public void onCreate() {
        super.onCreate();
        NotificationHelper.createChannels(this);
        Notification.Builder builder = Build.VERSION.SDK_INT >= 26
                ? new Notification.Builder(this, NotificationHelper.SERVICE)
                : new Notification.Builder(this);
        startForeground(41, builder.setSmallIcon(android.R.drawable.ic_lock_lock)
                .setContentTitle("ONEULDO 앱 제한")
                .setContentText("설정한 앱 사용 시간을 확인하고 있어요.")
                .setOngoing(true).build());
        windowManager = (WindowManager) getSystemService(WINDOW_SERVICE);
        handler.post(check);
    }

    @Override public int onStartCommand(Intent intent, int flags, int startId) {
        return START_STICKY;
    }

    @Override public IBinder onBind(Intent intent) { return null; }

    @Override public void onDestroy() {
        handler.removeCallbacks(check);
        hideBlocker();
        super.onDestroy();
    }

    private void enforceLimits() {
        if (!Settings.canDrawOverlays(this)) { hideBlocker(); return; }
        UsageStatsManager usage = (UsageStatsManager) getSystemService(USAGE_STATS_SERVICE);
        String foreground = foregroundPackage(usage);
        JSONObject rule = ruleFor(foreground);
        if (rule == null || !isActiveNow(rule) || usedToday(usage, foreground) < rule.optInt("dailyLimitMinutes", 30) * 60000L) {
            hideBlocker();
            return;
        }
        showBlocker(foreground);
    }

    private String foregroundPackage(UsageStatsManager manager) {
        long end = System.currentTimeMillis();
        Calendar start = Calendar.getInstance();
        start.set(Calendar.HOUR_OF_DAY, 0); start.set(Calendar.MINUTE, 0); start.set(Calendar.SECOND, 0); start.set(Calendar.MILLISECOND, 0);
        UsageEvents events = manager.queryEvents(start.getTimeInMillis(), end);
        UsageEvents.Event event = new UsageEvents.Event();
        String current = null;
        while (events.hasNextEvent()) {
            events.getNextEvent(event);
            if (event.getEventType() == UsageEvents.Event.MOVE_TO_FOREGROUND) current = event.getPackageName();
        }
        return current;
    }

    private static long usedToday(UsageStatsManager manager, String packageName) {
        if (packageName == null) return 0;
        Calendar start = Calendar.getInstance();
        start.set(Calendar.HOUR_OF_DAY, 0); start.set(Calendar.MINUTE, 0); start.set(Calendar.SECOND, 0); start.set(Calendar.MILLISECOND, 0);
        List<UsageStats> stats = manager.queryUsageStats(UsageStatsManager.INTERVAL_DAILY,
                start.getTimeInMillis(), System.currentTimeMillis());
        for (UsageStats stat : stats) if (packageName.equals(stat.getPackageName())) return stat.getTotalTimeInForeground();
        return 0;
    }

    private JSONObject ruleFor(String packageName) {
        try {
            String stored = getSharedPreferences(NativeBridge.PREFS, MODE_PRIVATE).getString(NativeBridge.LIMITS, "{}");
            JSONObject config = new JSONObject(stored);
            JSONArray rules = config.optJSONArray("always");
            JSONObject match = findRule(rules, packageName, null);
            boolean focusActive = config.optBoolean("focusActive") && config.optLong("focusEndsAt") > System.currentTimeMillis();
            if (focusActive) {
                JSONObject focusMatch = findRule(config.optJSONArray("focus"), packageName, config.optString("focusGoalId"));
                if (focusMatch != null && (match == null || focusMatch.optInt("dailyLimitMinutes", 30) <= match.optInt("dailyLimitMinutes", 30))) match = focusMatch;
            }
            return match;
        } catch (Exception ignored) { }
        return null;
    }

    private JSONObject findRule(JSONArray rules, String packageName, String goalId) {
        if (rules == null) return null;
        try {
            for (int i = 0; i < rules.length(); i++) {
                JSONObject rule = rules.getJSONObject(i);
                if (rule.optBoolean("enabled") && packageName != null
                        && packageName.equals(rule.optString("packageName", PACKAGES.get(rule.optString("id"))))
                        && (goalId == null || rule.optString("goalId").isEmpty() || rule.optString("goalId").equals(goalId))) return rule;
            }
        } catch (Exception ignored) { }
        return null;
    }

    private boolean isActiveNow(JSONObject rule) {
        Calendar now = Calendar.getInstance();
        int webDay = now.get(Calendar.DAY_OF_WEEK) - 1;
        JSONArray days = rule.optJSONArray("days");
        boolean enabledToday = false;
        for (int i = 0; days != null && i < days.length(); i++) if (days.optInt(i, -1) == webDay) enabledToday = true;
        if (!enabledToday) return false;
        String current = String.format(java.util.Locale.US, "%02d:%02d", now.get(Calendar.HOUR_OF_DAY), now.get(Calendar.MINUTE));
        String start = rule.optString("start", "00:00"), end = rule.optString("end", "23:59");
        return start.compareTo(end) <= 0 ? current.compareTo(start) >= 0 && current.compareTo(end) <= 0
                : current.compareTo(start) >= 0 || current.compareTo(end) <= 0;
    }

    private void showBlocker(String packageName) {
        if (blocker != null && packageName.equals(blockedPackage)) return;
        hideBlocker();
        LinearLayout layout = new LinearLayout(this);
        layout.setOrientation(LinearLayout.VERTICAL); layout.setGravity(Gravity.CENTER); layout.setPadding(64, 64, 64, 64);
        layout.setBackgroundColor(Color.rgb(248, 247, 252));
        TextView title = new TextView(this); title.setText("오늘의 사용 시간을 모두 썼어요"); title.setTextSize(24); title.setTextColor(Color.rgb(40, 35, 60)); title.setGravity(Gravity.CENTER);
        TextView message = new TextView(this); message.setText("ONEULDO에서 설정한 집중 시간을 지켜 볼까요?"); message.setTextSize(16); message.setPadding(0, 24, 0, 40); message.setGravity(Gravity.CENTER);
        Button open = new Button(this); open.setText("ONEULDO로 돌아가기");
        open.setOnClickListener(view -> { startActivity(new Intent(this, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)); hideBlocker(); });
        layout.addView(title); layout.addView(message); layout.addView(open);
        int type = Build.VERSION.SDK_INT >= 26 ? WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY : WindowManager.LayoutParams.TYPE_PHONE;
        WindowManager.LayoutParams params = new WindowManager.LayoutParams(-1, -1, type,
                WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN, PixelFormat.TRANSLUCENT);
        windowManager.addView(layout, params); blocker = layout; blockedPackage = packageName;
    }

    private void hideBlocker() {
        if (blocker != null) windowManager.removeView(blocker);
        blocker = null; blockedPackage = null;
    }
}
