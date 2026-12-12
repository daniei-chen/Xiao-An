package com.xingce.assistant;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;
import java.util.Calendar;

/**
 * Reschedules the local daily reminder alarm after device reboot or app package update.
 */
public class BootReminderReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context context, Intent intent) {
        if (context == null || intent == null) return;
        String action = intent.getAction();
        if (!Intent.ACTION_BOOT_COMPLETED.equals(action) && !Intent.ACTION_MY_PACKAGE_REPLACED.equals(action)) {
            return;
        }
        try {
            SharedPreferences prefs = context.getSharedPreferences("xiaoan_ui_prefs", Context.MODE_PRIVATE);
            boolean enabled = prefs.getBoolean("reminder_enabled", false);
            if (!enabled) return;
            int safeHour = Math.max(0, Math.min(23, prefs.getInt("reminder_hour", 20)));
            int safeMin = Math.max(0, Math.min(59, prefs.getInt("reminder_minute", 30)));

            AlarmManager am = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
            if (am == null) return;
            Intent alarmIntent = new Intent(context, DailyReminderReceiver.class);
            int flags = Build.VERSION.SDK_INT >= Build.VERSION_CODES.M
                ? PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
                : PendingIntent.FLAG_UPDATE_CURRENT;
            PendingIntent pi = PendingIntent.getBroadcast(context, DailyReminderReceiver.NOTIFICATION_ID, alarmIntent, flags);
            am.cancel(pi);

            Calendar cal = Calendar.getInstance();
            cal.set(Calendar.HOUR_OF_DAY, safeHour);
            cal.set(Calendar.MINUTE, safeMin);
            cal.set(Calendar.SECOND, 0);
            cal.set(Calendar.MILLISECOND, 0);
            if (cal.getTimeInMillis() <= System.currentTimeMillis() + 5000L) {
                cal.add(Calendar.DAY_OF_YEAR, 1);
            }
            am.setInexactRepeating(
                AlarmManager.RTC_WAKEUP,
                cal.getTimeInMillis(),
                AlarmManager.INTERVAL_DAY,
                pi
            );
        } catch (Throwable ignored) {
            // OEM background restrictions should never crash boot receiver
        }
    }
}
