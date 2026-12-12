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

/**
 * Lightweight foreground notification service for Radio 3.0 lockscreen/notification shade controls.
 */
public class AudioControlService extends Service {
    public static final String ACTION_SYNC = "com.xingce.assistant.action.AUDIO_SYNC";
    public static final String ACTION_STOP = "com.xingce.assistant.action.AUDIO_STOP";
    public static final String ACTION_AUDIO_CMD = "com.xingce.assistant.AUDIO_CMD";
    public static final String EXTRA_CMD = "cmd";
    public static final String EXTRA_TITLE = "title";
    public static final String EXTRA_SUBTITLE = "subtitle";
    public static final String EXTRA_PLAYING = "playing";

    private static final String CHANNEL_ID = "xiaoan_audio_radio";
    private static final int NOTIFICATION_ID = 4062;

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        if (intent == null || ACTION_STOP.equals(intent.getAction())) {
            Intent stopCmd = new Intent(ACTION_AUDIO_CMD);
            stopCmd.setPackage(getPackageName());
            stopCmd.putExtra(EXTRA_CMD, "stop");
            sendBroadcast(stopCmd);
            stopForegroundCompat();
            stopSelf();
            return START_NOT_STICKY;
        }

        String title = intent.getStringExtra(EXTRA_TITLE);
        String subtitle = intent.getStringExtra(EXTRA_SUBTITLE);
        boolean playing = intent.getBooleanExtra(EXTRA_PLAYING, false);

        Notification notif = buildNotification(
            title != null && !title.isEmpty() ? title : "离线公考电台",
            subtitle != null && !subtitle.isEmpty() ? subtitle : "息屏三拍磨耳朵",
            playing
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
                    "离线磨耳朵控制栏",
                    NotificationManager.IMPORTANCE_LOW
                );
                ch.setDescription("用于在锁屏与通知栏控制上一条、暂停/播放与下一条");
                ch.setSound(null, null);
                ch.enableVibration(false);
                ch.setShowBadge(false);
                nm.createNotificationChannel(ch);
            }
        }
    }

    private PendingIntent makeCmdPendingIntent(int reqCode, String cmd) {
        Intent cmdIntent = new Intent(ACTION_AUDIO_CMD);
        cmdIntent.setPackage(getPackageName());
        cmdIntent.putExtra(EXTRA_CMD, cmd);
        int piFlags = Build.VERSION.SDK_INT >= Build.VERSION_CODES.M
            ? PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
            : PendingIntent.FLAG_UPDATE_CURRENT;
        return PendingIntent.getBroadcast(this, reqCode, cmdIntent, piFlags);
    }

    private Notification buildNotification(String title, String subtitle, boolean playing) {
        ensureChannel();
        Intent launchIntent = new Intent(this, MainActivity.class);
        launchIntent.setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        int piFlags = Build.VERSION.SDK_INT >= Build.VERSION_CODES.M
            ? PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
            : PendingIntent.FLAG_UPDATE_CURRENT;
        PendingIntent contentIntent = PendingIntent.getActivity(this, 10, launchIntent, piFlags);

        Intent stopSvc = new Intent(this, AudioControlService.class);
        stopSvc.setAction(ACTION_STOP);
        PendingIntent stopPending = PendingIntent.getService(this, 14, stopSvc, piFlags);

        return new NotificationCompat.Builder(this, CHANNEL_ID)
            .setSmallIcon(R.mipmap.ic_launcher)
            .setContentTitle(title)
            .setContentText((playing ? "正在播报 · " : "已暂停 · ") + subtitle)
            .setOngoing(playing)
            .setOnlyAlertOnce(true)
            .setSilent(true)
            .setPriority(NotificationCompat.PRIORITY_LOW)
            .setCategory(NotificationCompat.CATEGORY_TRANSPORT)
            .setContentIntent(contentIntent)
            .addAction(android.R.drawable.ic_media_previous, "上一条", makeCmdPendingIntent(11, "prev"))
            .addAction(
                playing ? android.R.drawable.ic_media_pause : android.R.drawable.ic_media_play,
                playing ? "暂停" : "播放",
                makeCmdPendingIntent(12, "toggle")
            )
            .addAction(android.R.drawable.ic_media_next, "下一条", makeCmdPendingIntent(13, "next"))
            .addAction(android.R.drawable.ic_menu_close_clear_cancel, "关闭", stopPending)
            .build();
    }
}
