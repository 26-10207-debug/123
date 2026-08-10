package com.oneuldo.app;

import android.app.Notification;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.media.MediaPlayer;
import android.media.AudioAttributes;
import android.media.RingtoneManager;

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
        String preset = intent.getStringExtra("soundPreset");
        if (!"silent".equals(preset)) {
            final PendingResult pendingResult = goAsync();
            try {
                MediaPlayer player = new MediaPlayer();
                player.setAudioAttributes(new AudioAttributes.Builder()
                        .setUsage(AudioAttributes.USAGE_ALARM)
                        .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                        .build());
                String path = intent.getStringExtra("soundPath");
                if (path != null && !path.isEmpty()) player.setDataSource(path);
                else player.setDataSource(context, RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM));
                player.setOnCompletionListener(done -> { done.release(); pendingResult.finish(); });
                player.setOnErrorListener((failed, what, extra) -> { failed.release(); pendingResult.finish(); return true; });
                player.prepare(); player.start();
            } catch (Exception ignored) { pendingResult.finish(); }
        }
        NativeBridge.scheduleStoredAlarms(context);
    }
}
