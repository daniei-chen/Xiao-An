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

            android.content.SharedPreferences prefs = context.getSharedPreferences("xiaoan_ui_prefs", Context.MODE_PRIVATE);
            int dueCount = Math.max(0, prefs.getInt("due_count", 0));
            int todayAnswered = Math.max(0, prefs.getInt("today_answered", 0));
            int dailyGoal = Math.max(5, prefs.getInt("daily_goal", 20));

            String titleText = dueCount > 0
                ? ("小岸 · 今日有 " + dueCount + " 项待抢救记忆")
                : (todayAnswered < dailyGoal
                    ? ("小岸 · 今日进度 " + todayAnswered + "/" + dailyGoal + " 题")
                    : "小岸 · 今日碎片记忆时间到");
            String bodyText = dueCount > 0
                ? ("今日已刷 " + todayAnswered + "/" + dailyGoal + " 题，趁遗忘临界点前花 3 分钟稳住手感")
                : (todayAnswered < dailyGoal
                    ? ("还差 " + (dailyGoal - todayAnswered) + " 题完成今日定量，来一组 5 秒条件反射微专练")
                    : "趁遗忘临界点前刷 3 分钟 FSRS 抢救或磨耳朵，保持手感");

            NotificationCompat.Builder builder = new NotificationCompat.Builder(context, CHANNEL_ID)
                .setSmallIcon(R.drawable.ic_stat_xiaoan)
                .setContentTitle(titleText)
                .setContentText(bodyText)
                .setContentIntent(pi)
                .setAutoCancel(true)
                .setPriority(NotificationCompat.PRIORITY_DEFAULT);

            nm.notify(NOTIFICATION_ID, builder.build());
        } catch (Throwable ignored) {
            // Permission not granted or restricted by OEM; fail silently without crashing
        }
    }
}
