package com.oneuldo.app;

import android.app.Notification;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

public final class AlarmReceiver extends BroadcastReceiver {
    @Override public void onReceive(Context context, Intent intent) {
        NotificationHelper.createChannels(context);
        PendingIntent open = PendingIntent.getActivity(context, 0,
                new Intent(context, MainActivity.class), PendingIntent.FLAG_IMMUTABLE);
        String label = intent.getStringExtra("label");
        Notification notification = new Notification.Builder(context, NotificationHelper.ALARMS)
                .setSmallIcon(android.R.drawable.ic_lock_idle_alarm)
                .setContentTitle(label == null ? "ONEULDO 알람" : label)
                .setContentText("오늘의 계획을 확인할 시간이에요.")
                .setContentIntent(open).setAutoCancel(true).build();
        context.getSystemService(NotificationManager.class).notify((int) System.currentTimeMillis(), notification);
        NativeBridge.scheduleStoredAlarms(context);
    }
}
