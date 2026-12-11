package com.xingce.assistant;

import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.os.Build;
import androidx.core.app.NotificationCompat;

/**
 * Pure local daily reminder receiver (zero remote push, scheduled via AlarmManager).
 * Clicking the notification deep-links into cognitive_radar (FSRS rescue).
 */
public class DailyReminderReceiver extends BroadcastReceiver {
    public static final String CHANNEL_ID = "xiaoan_daily_reminder";
    public static final int NOTIFICATION_ID = 4072;

    @Override
    public void onReceive(Context context, Intent intent) {
        if (context == null) return;
        try {
            NotificationManager nm = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm == null) return;

            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && nm.getNotificationChannel(CHANNEL_ID) == null) {
                NotificationChannel ch = new NotificationChannel(
                    CHANNEL_ID,
                    "每日温和复习提醒",
                    NotificationManager.IMPORTANCE_DEFAULT
                );
                ch.setDescription("纯本地定时提醒今日 FSRS 抢救与碎片小题");
                nm.createNotificationChannel(ch);
            }

            Intent launch = new Intent(context, MainActivity.class);
            launch.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
            launch.putExtra("xiaoan_route", "cognitive_radar");
            int flags = Build.VERSION.SDK_INT >= Build.VERSION_CODES.M
                ? PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
                : PendingIntent.FLAG_UPDATE_CURRENT;
            PendingIntent pi = PendingIntent.getActivity(context, NOTIFICATION_ID, launch, flags);

            NotificationCompat.Builder builder = new NotificationCompat.Builder(context, CHANNEL_ID)
                .setSmallIcon(R.mipmap.ic_launcher)
                .setContentTitle("小岸 · 今日碎片记忆时间到")
                .setContentText("趁遗忘临界点前刷 3 分钟 FSRS 抢救或磨耳朵，稳住手感")
                .setContentIntent(pi)
                .setAutoCancel(true)
                .setPriority(NotificationCompat.PRIORITY_DEFAULT);

            nm.notify(NOTIFICATION_ID, builder.build());
        } catch (Throwable ignored) {
            // Permission not granted or restricted by OEM; fail silently without crashing
        }
    }
}
