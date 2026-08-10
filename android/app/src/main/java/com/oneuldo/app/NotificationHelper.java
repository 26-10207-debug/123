package com.oneuldo.app;

import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.content.Context;
import android.os.Build;

final class NotificationHelper {
    static final String ALARMS = "oneuldo-alarms";
    static final String SERVICE = "oneuldo-limits";
    static void createChannels(Context context) {
        if (Build.VERSION.SDK_INT < 26) return;
        NotificationManager manager = context.getSystemService(NotificationManager.class);
        NotificationChannel alarms = new NotificationChannel(ALARMS, "알람", NotificationManager.IMPORTANCE_HIGH);
        alarms.setSound(null, null);
        manager.createNotificationChannel(alarms);
        manager.createNotificationChannel(new NotificationChannel(SERVICE, "앱 사용 제한", NotificationManager.IMPORTANCE_LOW));
    }
    private NotificationHelper() { }
}
