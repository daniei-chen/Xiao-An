package com.xingce.assistant;

import android.content.Context;
import android.graphics.Color;
import android.os.Build;
import android.os.Bundle;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.os.VibratorManager;
import android.view.HapticFeedbackConstants;
import android.view.View;
import android.view.Window;
import android.webkit.JavascriptInterface;
import android.webkit.WebSettings;
import android.webkit.WebView;
import androidx.activity.OnBackPressedCallback;
import androidx.core.graphics.Insets;
import androidx.core.splashscreen.SplashScreen;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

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

        applySystemBarTheme(false);

        if (this.bridge != null && this.bridge.getWebView() != null) {
            WebView webView = this.bridge.getWebView();
            WebSettings settings = webView.getSettings();
            settings.setTextZoom(100);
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
    }

    private void applySystemBarTheme(boolean dark) {
        Window window = getWindow();
        int barColor = dark ? Color.BLACK : Color.WHITE;
        window.setStatusBarColor(Color.TRANSPARENT);
        window.setNavigationBarColor(Color.TRANSPARENT);
        View decorView = window.getDecorView();
        decorView.setBackgroundColor(barColor);
        View contentView = findViewById(android.R.id.content);
        if (contentView != null) {
            contentView.setBackgroundColor(barColor);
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

    private class XingceNativeBridge {
        @JavascriptInterface
        public void setTheme(String theme) {
            final boolean isDark = "dark".equalsIgnoreCase(theme);
            runOnUiThread(() -> applySystemBarTheme(isDark));
        }

        @JavascriptInterface
        public void haptic(String kind) {
            runOnUiThread(() -> {
                try {
                    Vibrator vibrator = resolveVibrator();
                    if (vibrator != null && vibrator.hasVibrator() && Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                        if ("success".equals(kind)) {
                            // Crisp, light, joyful single Apple-Taptic pop
                            vibrator.vibrate(VibrationEffect.createOneShot(18, 150));
                            return;
                        } else if ("error".equals(kind)) {
                            // Distinct double-pulse low warning buzz (unmistakably different!)
                            long[] timings = new long[]{0, 36, 48, 48};
                            int[] amps = new int[]{0, 200, 0, 235};
                            vibrator.vibrate(VibrationEffect.createWaveform(timings, amps, -1));
                            return;
                        } else if ("medium".equals(kind)) {
                            vibrator.vibrate(VibrationEffect.createOneShot(12, 110));
                            return;
                        } else {
                            vibrator.vibrate(VibrationEffect.createOneShot(7, 72));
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
