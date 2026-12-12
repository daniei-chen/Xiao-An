package com.xingce.assistant;

import android.Manifest;
import android.app.AlarmManager;
import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.content.BroadcastReceiver;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.content.res.Configuration;
import android.graphics.Color;
import android.media.AudioAttributes;
import android.media.AudioFocusRequest;
import android.media.AudioManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.os.VibratorManager;
import android.view.HapticFeedbackConstants;
import android.view.View;
import android.view.Window;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebSettings;
import android.webkit.WebView;
import androidx.activity.OnBackPressedCallback;
import androidx.core.app.ActivityCompat;
import androidx.core.content.ContextCompat;
import androidx.core.graphics.Insets;
import androidx.core.splashscreen.SplashScreen;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.BridgeActivity;
import java.util.Calendar;
import org.json.JSONObject;

public class MainActivity extends BridgeActivity {

    private NativeApkUpdaterHelper apkUpdaterHelper = null;
    private volatile String pendingSharedText = null;
    private volatile String pendingLaunchRoute = null;
    private AudioFocusRequest activeAudioFocusRequest = null;
    private final AudioManager.OnAudioFocusChangeListener audioFocusListener = focusChange -> {};
    private NativeTtsHelper ttsHelper = null;
    private BroadcastReceiver audioCmdReceiver = null;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        // Properly transition from AndroidX SplashScreen into AppTheme.NoActionBar
        SplashScreen.installSplashScreen(this);
        super.onCreate(savedInstanceState);

        // Unified Edge-to-Edge + Exact WindowInsets padding for Android 8..16 (Phone & Tablet Landscape/Portrait)
        Window window = getWindow();
        WindowCompat.setDecorFitsSystemWindows(window, false);

        View contentView = findViewById(android.R.id.content);
        ViewCompat.setOnApplyWindowInsetsListener(contentView, (v, windowInsets) -> {
            Insets bars = windowInsets.getInsets(
                WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.displayCutout()
            );
            Insets ime = windowInsets.getInsets(WindowInsetsCompat.Type.ime());
            v.setPadding(bars.left, bars.top, bars.right, Math.max(bars.bottom, ime.bottom));
            return WindowInsetsCompat.CONSUMED;
        });
        ViewCompat.requestApplyInsets(contentView);

        SharedPreferences uiPrefs = getSharedPreferences("xiaoan_ui_prefs", MODE_PRIVATE);
        String savedTheme = uiPrefs.getString("last_theme", "");
        boolean sysNight = (getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES;
        boolean initOled = "oled".equalsIgnoreCase(savedTheme);
        boolean initDark = initOled || "dark".equalsIgnoreCase(savedTheme) || (savedTheme.isEmpty() && sysNight);
        applySystemBarTheme(initDark, initOled);

        if (this.bridge != null && this.bridge.getWebView() != null) {
            WebView webView = this.bridge.getWebView();
            WebSettings settings = webView.getSettings();
            settings.setTextZoom(100);
            webView.setBackgroundColor(initOled ? Color.BLACK : initDark ? Color.parseColor("#0B0B0D") : Color.parseColor("#F6F7F9"));
            webView.setOverScrollMode(View.OVER_SCROLL_NEVER);
            webView.addJavascriptInterface(new XingceNativeBridge(), "XingceNative");
        }

        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                WebView webView = bridge != null ? bridge.getWebView() : null;
                if (webView == null) {
                    finish();
                    return;
                }
                webView.evaluateJavascript(
                    "(function(){ return window.__xingceHandleBack ? Boolean(window.__xingceHandleBack()) : false; })()",
                    value -> {
                        if (!"true".equals(value)) {
                            finish();
                        }
                    }
                );
            }
        });

        captureSharedText(getIntent());
        captureLaunchRoute(getIntent());

        audioCmdReceiver = new BroadcastReceiver() {
            @Override
            public void onReceive(Context context, Intent intent) {
                if (intent == null) return;
                String cmd = intent.getStringExtra(AudioControlService.EXTRA_CMD);
                if (cmd == null || cmd.trim().isEmpty()) return;
                final String js = "window.dispatchEvent(new CustomEvent('xiaoan:audio-cmd',{detail:" +
                    JSONObject.quote(cmd.trim()) +
                    "}));";
                runOnUiThread(() -> {
                    WebView webView = bridge != null ? bridge.getWebView() : null;
                    if (webView != null) {
                        webView.evaluateJavascript(js, null);
                    }
                });
            }
        };
        ContextCompat.registerReceiver(
            this,
            audioCmdReceiver,
            new IntentFilter(AudioControlService.ACTION_AUDIO_CMD),
            ContextCompat.RECEIVER_NOT_EXPORTED
        );
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        captureSharedText(intent);
        captureLaunchRoute(intent);
    }

    private void captureSharedText(Intent intent) {
        if (intent == null) return;
        if (!Intent.ACTION_SEND.equals(intent.getAction())) return;
        String mime = intent.getType();
        if (mime != null && !mime.startsWith("text/")) return;
        String shared = intent.getStringExtra(Intent.EXTRA_TEXT);
        if (shared == null) return;
        String trimmed = shared.trim();
        if (trimmed.isEmpty()) return;
        if (trimmed.length() > 4000) {
            trimmed = trimmed.substring(0, 4000);
        }
        pendingSharedText = trimmed;
        final String js = "(function(){ if (window.__xiaoanSharedText) window.__xiaoanSharedText(" +
            JSONObject.quote(trimmed) +
            "); })();";
        runOnUiThread(() -> {
            WebView webView = bridge != null ? bridge.getWebView() : null;
            if (webView != null) {
                webView.evaluateJavascript(js, null);
            }
        });
    }

    private void captureLaunchRoute(Intent intent) {
        if (intent == null) return;
        String raw = intent.getStringExtra("xiaoan_route");
        if (raw == null) return;
        String trimmed = raw.trim();
        if (trimmed.isEmpty() || trimmed.length() > 64) return;
        pendingLaunchRoute = trimmed;
        final String js = "(function(){ if (window.__xiaoanLaunchRoute) window.__xiaoanLaunchRoute(" +
            JSONObject.quote(trimmed) +
            "); })();";
        runOnUiThread(() -> {
            WebView webView = bridge != null ? bridge.getWebView() : null;
            if (webView != null) {
                webView.evaluateJavascript(js, null);
            }
        });
    }

    @Override
    public void onResume() {
        super.onResume();
        if (apkUpdaterHelper != null) {
            apkUpdaterHelper.resumePendingInstallIfPermitted();
        }
    }

    @Override
    public void onPause() {
        LearningStorageDbHelper.getInstance(this).checkpointWal();
        super.onPause();
    }

    @Override
    public void onStop() {
        LearningStorageDbHelper.getInstance(this).checkpointWal();
        super.onStop();
    }

    @Override
    public void onDestroy() {
        if (apkUpdaterHelper != null) {
            apkUpdaterHelper.destroy();
        }
        abandonNativeAudioFocus();
        if (audioCmdReceiver != null) {
            try {
                unregisterReceiver(audioCmdReceiver);
            } catch (Throwable ignored) {}
            audioCmdReceiver = null;
        }
        try {
            stopService(new Intent(this, AudioControlService.class));
        } catch (Throwable ignored) {}
        if (ttsHelper != null) {
            ttsHelper.shutdown();
            ttsHelper = null;
        }
        super.onDestroy();
    }

    private void requestNativeAudioFocus() {
        try {
            AudioManager am = (AudioManager) getSystemService(Context.AUDIO_SERVICE);
            if (am == null) return;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                if (activeAudioFocusRequest == null) {
                    AudioAttributes attrs = new AudioAttributes.Builder()
                        .setUsage(AudioAttributes.USAGE_ASSISTANCE_SONIFICATION)
                        .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                        .build();
                    activeAudioFocusRequest = new AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN_TRANSIENT_MAY_DUCK)
                        .setAudioAttributes(attrs)
                        .setOnAudioFocusChangeListener(audioFocusListener)
                        .build();
                }
                am.requestAudioFocus(activeAudioFocusRequest);
            } else {
                am.requestAudioFocus(audioFocusListener, AudioManager.STREAM_MUSIC, AudioManager.AUDIOFOCUS_GAIN_TRANSIENT_MAY_DUCK);
            }
        } catch (Throwable ignored) {}
    }

    private void abandonNativeAudioFocus() {
        try {
            AudioManager am = (AudioManager) getSystemService(Context.AUDIO_SERVICE);
            if (am == null) return;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && activeAudioFocusRequest != null) {
                am.abandonAudioFocusRequest(activeAudioFocusRequest);
            } else {
                am.abandonAudioFocus(audioFocusListener);
            }
        } catch (Throwable ignored) {}
    }

    private void applySystemBarTheme(boolean dark, boolean oled) {
        Window window = getWindow();
        int barColor = oled ? Color.BLACK : (dark ? Color.parseColor("#0B0B0D") : Color.WHITE);
        window.setStatusBarColor(Color.TRANSPARENT);
        window.setNavigationBarColor(Color.TRANSPARENT);
        View decorView = window.getDecorView();
        decorView.setBackgroundColor(barColor);
        View contentView = findViewById(android.R.id.content);
        if (contentView != null) {
            contentView.setBackgroundColor(barColor);
        }
        if (this.bridge != null && this.bridge.getWebView() != null) {
            this.bridge.getWebView().setBackgroundColor(barColor);
        }
        WindowInsetsControllerCompat controller = WindowCompat.getInsetsController(window, decorView);
        if (controller != null) {
            controller.setAppearanceLightStatusBars(!dark);
            controller.setAppearanceLightNavigationBars(!dark);
        }
    }

    private Vibrator resolveVibrator() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            VibratorManager vm = (VibratorManager) getSystemService(Context.VIBRATOR_MANAGER_SERVICE);
            return vm != null ? vm.getDefaultVibrator() : null;
        }
        return (Vibrator) getSystemService(Context.VIBRATOR_SERVICE);
    }

    private void emitDownloadEvent(
        String status,
        int progress,
        long downloadedBytes,
        long totalBytes,
        long speedBps,
        String message
    ) {
        try {
            JSONObject obj = new JSONObject();
            obj.put("status", status);
            obj.put("progress", Math.max(0, Math.min(100, progress)));
            obj.put("downloadedBytes", downloadedBytes);
            obj.put("totalBytes", totalBytes);
            obj.put("speedBps", speedBps);
            if (message != null && !message.isEmpty()) {
                obj.put("message", message);
            }
            final String js =
                "(function(){ if (window.__xiaoanDownloadEvent) window.__xiaoanDownloadEvent(" +
                obj.toString() +
                "); })();";
            runOnUiThread(() -> {
                WebView webView = bridge != null ? bridge.getWebView() : null;
                if (webView != null) {
                    webView.evaluateJavascript(js, null);
                }
            });
        } catch (Throwable ignored) {
            // ignore JSON serialization failure
        }
    }

    private NativeApkUpdaterHelper getApkUpdaterHelper() {
        if (apkUpdaterHelper == null) {
            apkUpdaterHelper = new NativeApkUpdaterHelper(this, this::emitDownloadEvent);
        }
        return apkUpdaterHelper;
    }

    private class XingceNativeBridge {
        private boolean isLearningStorageKey(String key) {
            return key != null && (
                "xingce_minimal_payload_v2".equals(key)
                || key.startsWith("xiaoan_practice_draft_v1:")
            );
        }

        @JavascriptInterface
        public String readLearningStorage(String key) {
            if (!isLearningStorageKey(key)) return null;
            LearningStorageDbHelper db = LearningStorageDbHelper.getInstance(MainActivity.this);
            String fromDb = db.getValue(key);
            if (fromDb != null) return fromDb;
            String legacy = getSharedPreferences("xiaoan_learning_storage_v1", Context.MODE_PRIVATE).getString(key, null);
            if (legacy != null) {
                db.putValue(key, legacy);
            }
            return legacy;
        }

        @JavascriptInterface
        public boolean writeLearningStorage(String key, String value) {
            if (!isLearningStorageKey(key) || value == null) return false;
            boolean dbOk = LearningStorageDbHelper.getInstance(MainActivity.this).putValue(key, value);
            boolean prefsOk = true;
            if (value.length() <= 1_500_000) {
                prefsOk = getSharedPreferences("xiaoan_learning_storage_v1", Context.MODE_PRIVATE)
                    .edit().putString(key, value).commit();
            }
            return dbOk || prefsOk;
        }

        @JavascriptInterface
        public boolean removeLearningStorage(String key) {
            if (!isLearningStorageKey(key)) return false;
            // A cleared tombstone ("") must be kept in both SQLite and SharedPreferences.
            boolean dbOk = LearningStorageDbHelper.getInstance(MainActivity.this).putValue(key, "");
            boolean prefsOk = getSharedPreferences("xiaoan_learning_storage_v1", Context.MODE_PRIVATE)
                .edit().putString(key, "").commit();
            return dbOk || prefsOk;
        }

        @JavascriptInterface
        public void syncFocusTimerNotification(String title, String subtitle, int remainingSec, boolean running) {
            try {
                Intent svc = new Intent(MainActivity.this, FocusTimerService.class);
                svc.setAction(FocusTimerService.ACTION_SYNC);
                svc.putExtra(FocusTimerService.EXTRA_TITLE, title == null ? "" : title);
                svc.putExtra(FocusTimerService.EXTRA_SUBTITLE, subtitle == null ? "" : subtitle);
                svc.putExtra(FocusTimerService.EXTRA_REMAINING_SEC, Math.max(0, remainingSec));
                svc.putExtra(FocusTimerService.EXTRA_RUNNING, running);
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                    startForegroundService(svc);
                } else {
                    startService(svc);
                }
            } catch (Throwable ignored) {}
        }

        @JavascriptInterface
        public void stopFocusTimerNotification() {
            try {
                stopService(new Intent(MainActivity.this, FocusTimerService.class));
            } catch (Throwable ignored) {}
        }

        @JavascriptInterface
        public void setAmbientAudioFocus(boolean active) {
            if (active) {
                requestNativeAudioFocus();
            } else {
                abandonNativeAudioFocus();
            }
        }

        @JavascriptInterface
        public boolean updateWidgetSnapshot(String json) {
            if (json == null || json.length() > 32_768) return false;
            try {
                SharedPreferences prefs = getSharedPreferences(XiaoAnCompactWidgetProvider.PREFS_NAME, Context.MODE_PRIVATE);
                prefs.edit().putString(XiaoAnCompactWidgetProvider.KEY_SNAPSHOT, json).apply();
                AppWidgetManager mgr = AppWidgetManager.getInstance(MainActivity.this);
                int[] compactIds = mgr.getAppWidgetIds(new ComponentName(MainActivity.this, XiaoAnCompactWidgetProvider.class));
                for (int id : compactIds) {
                    XiaoAnCompactWidgetProvider.updateWidget(MainActivity.this, mgr, id);
                }
                int[] rescueIds = mgr.getAppWidgetIds(new ComponentName(MainActivity.this, XiaoAnRescueWidgetProvider.class));
                for (int id : rescueIds) {
                    XiaoAnRescueWidgetProvider.updateWidget(MainActivity.this, mgr, id);
                }
                return true;
            } catch (Throwable ignored) {
                return false;
            }
        }

        @JavascriptInterface
        public String consumeSharedText() {
            String cur = pendingSharedText;
            pendingSharedText = null;
            return cur;
        }

        @JavascriptInterface
        public String consumeLaunchRoute() {
            String cur = pendingLaunchRoute;
            pendingLaunchRoute = null;
            return cur;
        }

        @JavascriptInterface
        public String getNativeStorageStats() {
            return LearningStorageDbHelper.getInstance(MainActivity.this).getStatsJson(MainActivity.this);
        }

        private NativeTtsHelper getOrCreateTtsHelper() {
            if (ttsHelper == null) {
                ttsHelper = new NativeTtsHelper(getApplicationContext(), new NativeTtsHelper.Listener() {
                    @Override
                    public void onDone() {
                        runOnUiThread(() -> {
                            WebView webView = bridge != null ? bridge.getWebView() : null;
                            if (webView != null) {
                                webView.evaluateJavascript("if(window.__xiaoanTtsDone)window.__xiaoanTtsDone();", null);
                            }
                        });
                    }

                    @Override
                    public void onUnavailable() {
                        runOnUiThread(() -> {
                            WebView webView = bridge != null ? bridge.getWebView() : null;
                            if (webView != null) {
                                webView.evaluateJavascript("if(window.__xiaoanTtsFallback)window.__xiaoanTtsFallback();", null);
                            }
                        });
                    }
                });
            }
            return ttsHelper;
        }

        @JavascriptInterface
        public boolean speakText(String text, float rate) {
            if (text == null || text.trim().isEmpty()) return false;
            final String clean = text.trim();
            runOnUiThread(() -> {
                try {
                    if (!getOrCreateTtsHelper().speak(clean, rate)) {
                        WebView webView = bridge != null ? bridge.getWebView() : null;
                        if (webView != null) {
                            webView.evaluateJavascript("if(window.__xiaoanTtsFallback)window.__xiaoanTtsFallback();", null);
                        }
                    }
                } catch (Throwable ignored) {}
            });
            return true;
        }

        @JavascriptInterface
        public void stopSpeech() {
            runOnUiThread(() -> {
                if (ttsHelper != null) {
                    ttsHelper.stop();
                }
            });
        }

        @JavascriptInterface
        public void setTheme(String theme) {
            final boolean isOled = "oled".equalsIgnoreCase(theme);
            final boolean isDark = isOled || "dark".equalsIgnoreCase(theme);
            try {
                getSharedPreferences("xiaoan_ui_prefs", MODE_PRIVATE)
                    .edit()
                    .putString("last_theme", isOled ? "oled" : (isDark ? "dark" : "light"))
                    .apply();
            } catch (Throwable ignored) {}
            runOnUiThread(() -> applySystemBarTheme(isDark, isOled));
        }

        @JavascriptInterface
        public void setKeepScreenOn(final boolean on) {
            runOnUiThread(() -> {
                try {
                    if (on) {
                        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
                    } else {
                        getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
                    }
                } catch (Throwable ignored) {}
            });
        }

        @JavascriptInterface
        public void scheduleDailyReminder(int hour, int minute, boolean enabled) {
            try {
                int safeHour = Math.max(0, Math.min(23, hour));
                int safeMin = Math.max(0, Math.min(59, minute));
                getSharedPreferences("xiaoan_ui_prefs", MODE_PRIVATE)
                    .edit()
                    .putBoolean("reminder_enabled", enabled)
                    .putInt("reminder_hour", safeHour)
                    .putInt("reminder_minute", safeMin)
                    .apply();

                AlarmManager am = (AlarmManager) getSystemService(Context.ALARM_SERVICE);
                if (am == null) return;
                Intent intent = new Intent(MainActivity.this, DailyReminderReceiver.class);
                int flags = Build.VERSION.SDK_INT >= Build.VERSION_CODES.M
                    ? PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
                    : PendingIntent.FLAG_UPDATE_CURRENT;
                PendingIntent pi = PendingIntent.getBroadcast(MainActivity.this, DailyReminderReceiver.NOTIFICATION_ID, intent, flags);
                am.cancel(pi);
                if (!enabled) return;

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

                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU &&
                    ContextCompat.checkSelfPermission(MainActivity.this, Manifest.permission.POST_NOTIFICATIONS)
                        != PackageManager.PERMISSION_GRANTED) {
                    runOnUiThread(() -> ActivityCompat.requestPermissions(
                        MainActivity.this,
                        new String[]{Manifest.permission.POST_NOTIFICATIONS},
                        4073
                    ));
                }
            } catch (Throwable ignored) {}
        }

        @JavascriptInterface
        public void syncReminderStats(int dueCount, int todayAnswered, int dailyGoal) {
            try {
                getSharedPreferences("xiaoan_ui_prefs", MODE_PRIVATE)
                    .edit()
                    .putInt("due_count", Math.max(0, dueCount))
                    .putInt("today_answered", Math.max(0, todayAnswered))
                    .putInt("daily_goal", Math.max(5, dailyGoal))
                    .apply();
            } catch (Throwable ignored) {}
        }

        @JavascriptInterface
        public void syncAudioNotification(boolean active, boolean playing, String title, String subtitle) {
            try {
                if (!active) {
                    stopAudioNotification();
                    return;
                }
                Intent svc = new Intent(MainActivity.this, AudioControlService.class);
                svc.setAction(AudioControlService.ACTION_SYNC);
                svc.putExtra(AudioControlService.EXTRA_PLAYING, playing);
                svc.putExtra(AudioControlService.EXTRA_TITLE, title == null ? "" : title);
                svc.putExtra(AudioControlService.EXTRA_SUBTITLE, subtitle == null ? "" : subtitle);
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                    startForegroundService(svc);
                } else {
                    startService(svc);
                }
            } catch (Throwable ignored) {}
        }

        @JavascriptInterface
        public void stopAudioNotification() {
            try {
                stopService(new Intent(MainActivity.this, AudioControlService.class));
            } catch (Throwable ignored) {}
        }

        @JavascriptInterface
        public boolean supportsInAppUpdate() {
            return true;
        }

        @JavascriptInterface
        public void startApkDownload(String primaryUrl, String fallbackUrl, String version, String expectedSha256) {
            getApkUpdaterHelper().startDownload(primaryUrl, fallbackUrl, version, expectedSha256);
        }

        @JavascriptInterface
        public void cancelApkDownload() {
            if (apkUpdaterHelper != null) {
                apkUpdaterHelper.cancelDownload();
            }
        }

        @JavascriptInterface
        public void installDownloadedApk() {
            getApkUpdaterHelper().installDownloadedApk();
        }

        @JavascriptInterface
        public void openExternalUrl(String url) {
            if (url == null || url.trim().isEmpty()) return;
            runOnUiThread(() -> {
                try {
                    Intent intent = new Intent(Intent.ACTION_VIEW, Uri.parse(url.trim()));
                    intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                    startActivity(intent);
                } catch (Throwable ignored) {
                    // ignore if no browser handler
                }
            });
        }

        @JavascriptInterface
        public void haptic(String kind) {
            runOnUiThread(() -> {
                try {
                    Vibrator vibrator = resolveVibrator();
                    if (vibrator != null && vibrator.hasVibrator() && Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                        if ("key".equals(kind)) {
                            // Crisp mechanical typing tick (native Taptic EFFECT_TICK on Android 10+)
                            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                                vibrator.vibrate(VibrationEffect.createPredefined(VibrationEffect.EFFECT_TICK));
                            } else {
                                vibrator.vibrate(VibrationEffect.createOneShot(6, 95));
                            }
                            return;
                        } else if ("success".equals(kind)) {
                            // Crisp, light, joyful single Apple-Taptic pop
                            vibrator.vibrate(VibrationEffect.createOneShot(18, 155));
                            return;
                        } else if ("error".equals(kind)) {
                            // Distinct double-pulse low warning buzz matching "噔-噔"
                            long[] timings = new long[]{0, 38, 56, 52};
                            int[] amps = new int[]{0, 215, 0, 245};
                            vibrator.vibrate(VibrationEffect.createWaveform(timings, amps, -1));
                            return;
                        } else if ("medium".equals(kind)) {
                            vibrator.vibrate(VibrationEffect.createOneShot(12, 115));
                            return;
                        } else {
                            vibrator.vibrate(VibrationEffect.createOneShot(7, 78));
                            return;
                        }
                    }
                } catch (Throwable ignored) {
                    // Fallback cleanly to view haptic feedback
                }
                View decor = getWindow().getDecorView();
                decor.performHapticFeedback(HapticFeedbackConstants.KEYBOARD_TAP);
            });
        }

        @JavascriptInterface
        public void exitApp() {
            runOnUiThread(() -> finish());
        }
    }
}
