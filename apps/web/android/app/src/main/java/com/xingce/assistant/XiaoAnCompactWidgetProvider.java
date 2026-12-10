package com.xingce.assistant;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;
import android.widget.RemoteViews;
import org.json.JSONObject;

/**
 * 2x1 compact home-screen widget showing exam countdown days and today's solved count.
 */
public class XiaoAnCompactWidgetProvider extends AppWidgetProvider {
    static final String PREFS_NAME = "xiaoan_widget_snapshot_v1";
    static final String KEY_SNAPSHOT = "snapshot_json";

    @Override
    public void onUpdate(Context context, AppWidgetManager appWidgetManager, int[] appWidgetIds) {
        for (int widgetId : appWidgetIds) {
            updateWidget(context, appWidgetManager, widgetId);
        }
    }

    static void updateWidget(Context context, AppWidgetManager mgr, int widgetId) {
        String examName = "省考冲刺";
        String daysText = "-- 天";
        String todayText = "今日 0 题";
        try {
            SharedPreferences prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
            String raw = prefs.getString(KEY_SNAPSHOT, null);
            if (raw != null && !raw.isEmpty()) {
                JSONObject obj = new JSONObject(raw);
                String name = obj.optString("examName", "");
                if (!name.isEmpty()) examName = name;
                int daysLeft = obj.optInt("daysLeft", -1);
                if (daysLeft >= 0) daysText = "距考 " + daysLeft + " 天";
                int todayCount = Math.max(0, obj.optInt("todayCount", 0));
                todayText = "今日已刷 " + todayCount + " 题";
            }
        } catch (Throwable ignored) {}

        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_xiaoan_compact);
        views.setTextViewText(R.id.widget_compact_exam, examName);
        views.setTextViewText(R.id.widget_compact_days, daysText);
        views.setTextViewText(R.id.widget_compact_today, todayText);

        Intent launch = new Intent(context, MainActivity.class);
        launch.putExtra("xiaoan_route", "focus");
        launch.addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        int flags = Build.VERSION.SDK_INT >= Build.VERSION_CODES.M
            ? PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
            : PendingIntent.FLAG_UPDATE_CURRENT;
        PendingIntent pi = PendingIntent.getActivity(context, 101, launch, flags);
        views.setOnClickPendingIntent(R.id.widget_compact_root, pi);
        mgr.updateAppWidget(widgetId, views);
    }
}
