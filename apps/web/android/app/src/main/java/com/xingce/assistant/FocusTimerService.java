package com.xingce.assistant;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.os.Build;
import android.os.IBinder;
import androidx.core.app.NotificationCompat;
import java.util.Locale;

/**
 * Foreground notification service showing active focus/exam countdown in notification shade
 * without waking the user with sound or vibration.
 */
public class FocusTimerService extends Service {
    public static final String ACTION_SYNC = "com.xingce.assistant.action.FOCUS_SYNC";
    public static final String ACTION_STOP = "com.xingce.assistant.action.FOCUS_STOP";
    public static final String EXTRA_TITLE = "title";
    public static final String EXTRA_SUBTITLE = "subtitle";
    public static final String EXTRA_REMAINING_SEC = "remainingSec";
    public static final String EXTRA_RUNNING = "running";

    private static final String CHANNEL_ID = "xiaoan_focus_timer";
    private static final int NOTIFICATION_ID = 4061;

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        if (intent == null || ACTION_STOP.equals(intent.getAction())) {
            stopForegroundCompat();
            stopSelf();
            return START_NOT_STICKY;
        }
        String title = intent.getStringExtra(EXTRA_TITLE);
        String subtitle = intent.getStringExtra(EXTRA_SUBTITLE);
        int remainingSec = Math.max(0, intent.getIntExtra(EXTRA_REMAINING_SEC, 0));
        boolean running = intent.getBooleanExtra(EXTRA_RUNNING, false);

        Notification notif = buildNotification(
            title != null && !title.isEmpty() ? title : "专注计时进行中",
            subtitle != null ? subtitle : "切屏不中断 · 保持节奏",
            remainingSec,
            running
        );
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
                startForeground(NOTIFICATION_ID, notif, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE);
            } else {
                startForeground(NOTIFICATION_ID, notif);
            }
        } catch (Throwable ignored) {
            NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm != null) {
                try {
                    nm.notify(NOTIFICATION_ID, notif);
                } catch (Throwable ignoredNotify) {}
            }
        }
        return START_NOT_STICKY;
    }

    private void stopForegroundCompat() {
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
                stopForeground(STOP_FOREGROUND_REMOVE);
            } else {
                stopForeground(true);
            }
        } catch (Throwable ignored) {}
    }

    private void ensureChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm != null && nm.getNotificationChannel(CHANNEL_ID) == null) {
                NotificationChannel ch = new NotificationChannel(
                    CHANNEL_ID,
                    "专注计时状态栏",
                    NotificationManager.IMPORTANCE_LOW
                );
                ch.setDescription("在切屏刷题或息屏时持续显示剩余倒计时");
                ch.setSound(null, null);
                ch.enableVibration(false);
                ch.setShowBadge(false);
                nm.createNotificationChannel(ch);
            }
        }
    }

    private Notification buildNotification(String title, String subtitle, int remainingSec, boolean running) {
        ensureChannel();
        int mm = remainingSec / 60;
        int ss = remainingSec % 60;
        String clock = String.format(Locale.US, "%02d:%02d", mm, ss);
        String stateText = running ? ("剩余 " + clock) : ("已暂停 · " + clock);

        Intent launchIntent = new Intent(this, MainActivity.class);
        launchIntent.putExtra("xiaoan_route", "focus");
        launchIntent.setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        int piFlags = Build.VERSION.SDK_INT >= Build.VERSION_CODES.M
            ? PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
            : PendingIntent.FLAG_UPDATE_CURRENT;
        PendingIntent contentIntent = PendingIntent.getActivity(this, 0, launchIntent, piFlags);

        Intent stopIntent = new Intent(this, FocusTimerService.class);
        stopIntent.setAction(ACTION_STOP);
        PendingIntent stopPendingIntent = PendingIntent.getService(this, 1, stopIntent, piFlags);

        return new NotificationCompat.Builder(this, CHANNEL_ID)
            .setSmallIcon(R.drawable.ic_stat_xiaoan)
            .setContentTitle(title + " · " + stateText)
            .setContentText(subtitle)
            .setOngoing(running)
            .setOnlyAlertOnce(true)
            .setSilent(true)
            .setPriority(NotificationCompat.PRIORITY_LOW)
            .setCategory(NotificationCompat.CATEGORY_PROGRESS)
            .setContentIntent(contentIntent)
            .addAction(android.R.drawable.ic_media_play, "进入计时", contentIntent)
            .addAction(android.R.drawable.ic_menu_close_clear_cancel, "停止计时", stopPendingIntent)
            .build();
    }
}
