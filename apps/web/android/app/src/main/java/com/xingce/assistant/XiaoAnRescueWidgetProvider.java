package com.xingce.assistant;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;
import android.widget.RemoteViews;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * 4x2 home-screen widget displaying countdown and top 3 FSRS/mistake rescue items.
 */
public class XiaoAnRescueWidgetProvider extends AppWidgetProvider {
    @Override
    public void onUpdate(Context context, AppWidgetManager appWidgetManager, int[] appWidgetIds) {
        for (int widgetId : appWidgetIds) {
            updateWidget(context, appWidgetManager, widgetId);
        }
    }

    static void updateWidget(Context context, AppWidgetManager mgr, int widgetId) {
        String header = "小岸 · 今日抢救清单";
        String line1 = "1. 打开小岸开始 3/5/10 分钟热身";
        String line2 = "2. FSRS 记忆词条与错题随时巩固";
        String line3 = "3. 睡前 5 分钟速记规范词与讲义";
        try {
            SharedPreferences prefs = context.getSharedPreferences(
                XiaoAnCompactWidgetProvider.PREFS_NAME,
                Context.MODE_PRIVATE
            );
            String raw = prefs.getString(XiaoAnCompactWidgetProvider.KEY_SNAPSHOT, null);
            if (raw != null && !raw.isEmpty()) {
                JSONObject obj = new JSONObject(raw);
                String examName = obj.optString("examName", "备考");
                int daysLeft = obj.optInt("daysLeft", -1);
                int rescueTotal = Math.max(0, obj.optInt("rescueCount", 0));
                String phaseTag = daysLeft < 0 ? "" : (daysLeft > 60 ? "夯实 · " : (daysLeft > 14 ? "提速 · " : "冲刺 · "));
                header = (daysLeft >= 0 ? (phaseTag + examName + " 剩 " + daysLeft + " 天") : examName)
                    + " · 处方 " + rescueTotal + " 项";
                JSONArray items = obj.optJSONArray("rescueItems");
                if (items != null && items.length() > 0) {
                    line1 = "1. " + items.optString(0, line1);
                    line2 = items.length() > 1 ? ("2. " + items.optString(1)) : "2. 今日优先完成已安排复测";
                    line3 = items.length() > 2 ? ("3. " + items.optString(2)) : "3. 保持每日碎片节奏";
                }
            }
        } catch (Throwable ignored) {}

        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_xiaoan_rescue);
        views.setTextViewText(R.id.widget_rescue_header, header);
        views.setTextViewText(R.id.widget_rescue_item1, line1);
        views.setTextViewText(R.id.widget_rescue_item2, line2);
        views.setTextViewText(R.id.widget_rescue_item3, line3);

        Intent launch = new Intent(context, MainActivity.class);
        launch.putExtra("xiaoan_route", "radar");
        launch.addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        int flags = Build.VERSION.SDK_INT >= Build.VERSION_CODES.M
            ? PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
            : PendingIntent.FLAG_UPDATE_CURRENT;
        PendingIntent pi = PendingIntent.getActivity(context, 102, launch, flags);
        views.setOnClickPendingIntent(R.id.widget_rescue_root, pi);
        mgr.updateAppWidget(widgetId, views);
    }
}
