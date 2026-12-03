package com.xingce.assistant;

import android.content.Context;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.os.VibratorManager;
import android.provider.Settings;
import android.view.HapticFeedbackConstants;
import android.view.View;
import android.view.Window;
import android.webkit.JavascriptInterface;
import android.webkit.WebSettings;
import android.webkit.WebView;
import androidx.activity.OnBackPressedCallback;
import androidx.core.content.FileProvider;
import androidx.core.graphics.Insets;
import androidx.core.splashscreen.SplashScreen;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.BridgeActivity;
import java.io.BufferedInputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.Inet4Address;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.net.Socket;
import java.net.URL;
import java.security.MessageDigest;
import java.util.concurrent.atomic.AtomicBoolean;
import javax.net.ssl.HttpsURLConnection;
import javax.net.ssl.SSLSocketFactory;
import org.json.JSONObject;

public class MainActivity extends BridgeActivity {

    private final AtomicBoolean downloadCancelFlag = new AtomicBoolean(false);
    private volatile Thread activeDownloadThread = null;
    private volatile File latestDownloadedApk = null;
    private volatile File pendingInstallApk = null;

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

    @Override
    public void onResume() {
        super.onResume();
        File pending = pendingInstallApk;
        if (pending != null && pending.exists()) {
            if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O || getPackageManager().canRequestPackageInstalls()) {
                pendingInstallApk = null;
                launchApkInstaller(pending);
            }
        }
    }

    @Override
    public void onDestroy() {
        downloadCancelFlag.set(true);
        super.onDestroy();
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

    /**
     * Prefer IPv4 connection first while keeping full SNI & TLS certificate verification.
     * Prevents Android 5G/Wi-Fi "connecting..." stalls when a domain has an unreachable AAAA record.
     */
    private static final class Ipv4PreferredSSLSocketFactory extends SSLSocketFactory {
        private final SSLSocketFactory delegate;

        Ipv4PreferredSSLSocketFactory(SSLSocketFactory delegate) {
            this.delegate = delegate;
        }

        @Override
        public String[] getDefaultCipherSuites() {
            return delegate.getDefaultCipherSuites();
        }

        @Override
        public String[] getSupportedCipherSuites() {
            return delegate.getSupportedCipherSuites();
        }

        @Override
        public Socket createSocket(Socket s, String host, int port, boolean autoClose) throws IOException {
            return delegate.createSocket(s, host, port, autoClose);
        }

        @Override
        public Socket createSocket(String host, int port) throws IOException {
            InetAddress ipv4 = resolveIpv4(host);
            if (ipv4 != null) {
                Socket plain = new Socket();
                plain.connect(new InetSocketAddress(ipv4, port), 8000);
                return delegate.createSocket(plain, host, port, true);
            }
            return delegate.createSocket(host, port);
        }

        @Override
        public Socket createSocket(String host, int port, InetAddress localHost, int localPort) throws IOException {
            return delegate.createSocket(host, port, localHost, localPort);
        }

        @Override
        public Socket createSocket(InetAddress host, int port) throws IOException {
            return delegate.createSocket(host, port);
        }

        @Override
        public Socket createSocket(InetAddress address, int port, InetAddress localAddress, int localPort)
            throws IOException {
            return delegate.createSocket(address, port, localAddress, localPort);
        }

        private static InetAddress resolveIpv4(String host) {
            try {
                InetAddress[] all = InetAddress.getAllByName(host);
                for (InetAddress addr : all) {
                    if (addr instanceof Inet4Address) {
                        return addr;
                    }
                }
            } catch (Throwable ignored) {
                // fallback to default stack
            }
            return null;
        }
    }

    private HttpURLConnection openConnectionFollowingRedirects(String initialUrl) throws IOException {
        String currentUrl = initialUrl;
        SSLSocketFactory ipv4SslFactory = new Ipv4PreferredSSLSocketFactory(
            (SSLSocketFactory) SSLSocketFactory.getDefault()
        );
        for (int hops = 0; hops < 6; hops++) {
            URL url = new URL(currentUrl);
            HttpURLConnection conn = (HttpURLConnection) url.openConnection();
            if (conn instanceof HttpsURLConnection) {
                ((HttpsURLConnection) conn).setSSLSocketFactory(ipv4SslFactory);
            }
            conn.setInstanceFollowRedirects(false);
            conn.setConnectTimeout(12000);
            conn.setReadTimeout(25000);
            conn.setRequestMethod("GET");
            conn.setRequestProperty("Accept-Encoding", "identity");
            conn.setRequestProperty("User-Agent", "XiaoAn-Android-Updater/1.0");
            int code = conn.getResponseCode();
            if (code == 301 || code == 302 || code == 303 || code == 307 || code == 308) {
                String location = conn.getHeaderField("Location");
                conn.disconnect();
                if (location == null || location.trim().isEmpty()) {
                    throw new IOException("重定向地址为空 (" + code + ")");
                }
                currentUrl = new URL(url, location.trim()).toString();
                continue;
            }
            if (code < 200 || code >= 300) {
                conn.disconnect();
                throw new IOException("服务器返回状态码 HTTP " + code);
            }
            return conn;
        }
        throw new IOException("下载重定向次数过多");
    }

    private File downloadSingleUrl(String url, File targetFile, String expectedSha256) throws Exception {
        File partFile = new File(targetFile.getParentFile(), targetFile.getName() + ".part");
        if (partFile.exists()) {
            //noinspection ResultOfMethodCallIgnored
            partFile.delete();
        }
        emitDownloadEvent("connecting", 0, 0, 0, 0, "正在高速直连服务器…");

        HttpURLConnection conn = openConnectionFollowingRedirects(url);
        try {
            long totalBytes = Build.VERSION.SDK_INT >= Build.VERSION_CODES.N
                ? conn.getContentLengthLong()
                : conn.getContentLength();
            if (totalBytes < 0) totalBytes = 0;

            MessageDigest sha256 = MessageDigest.getInstance("SHA-256");
            byte[] buffer = new byte[32 * 1024];
            long downloaded = 0;
            long lastEmitTime = System.currentTimeMillis();
            long speedWindowStart = lastEmitTime;
            long speedWindowBytes = 0;
            long lastSpeedBps = 0;

            try (
                InputStream in = new BufferedInputStream(conn.getInputStream(), 32 * 1024);
                FileOutputStream out = new FileOutputStream(partFile)
            ) {
                int read;
                while ((read = in.read(buffer)) != -1) {
                    if (downloadCancelFlag.get()) {
                        out.flush();
                        throw new InterruptedException("CANCELLED");
                    }
                    out.write(buffer, 0, read);
                    sha256.update(buffer, 0, read);
                    downloaded += read;
                    speedWindowBytes += read;

                    long now = System.currentTimeMillis();
                    if (now - speedWindowStart >= 450) {
                        long dt = Math.max(1, now - speedWindowStart);
                        lastSpeedBps = (speedWindowBytes * 1000L) / dt;
                        speedWindowStart = now;
                        speedWindowBytes = 0;
                    }
                    if (now - lastEmitTime >= 110) {
                        int pct = totalBytes > 0
                            ? (int) Math.min(99, (downloaded * 100L) / totalBytes)
                            : 0;
                        emitDownloadEvent("downloading", pct, downloaded, totalBytes, lastSpeedBps, null);
                        lastEmitTime = now;
                    }
                }
                out.flush();
            }

            if (downloaded < 100_000) {
                throw new IOException("下载文件不完整（仅 " + downloaded + " 字节）");
            }

            emitDownloadEvent("verifying", 100, downloaded, totalBytes > 0 ? totalBytes : downloaded, lastSpeedBps, "正在校验安装包完整性…");

            if (expectedSha256 != null && expectedSha256.trim().length() == 64) {
                byte[] digest = sha256.digest();
                StringBuilder hex = new StringBuilder(64);
                for (byte b : digest) {
                    hex.append(String.format("%02x", b & 0xff));
                }
                if (!hex.toString().equalsIgnoreCase(expectedSha256.trim())) {
                    throw new IOException("安装包校验失败，请重试");
                }
            }

            if (targetFile.exists()) {
                //noinspection ResultOfMethodCallIgnored
                targetFile.delete();
            }
            if (!partFile.renameTo(targetFile)) {
                throw new IOException("无法保存更新安装包");
            }
            return targetFile;
        } finally {
            conn.disconnect();
            if (partFile.exists()) {
                //noinspection ResultOfMethodCallIgnored
                partFile.delete();
            }
        }
    }

    private void launchApkInstaller(File apkFile) {
        runOnUiThread(() -> {
            if (apkFile == null || !apkFile.exists()) {
                emitDownloadEvent("error", 0, 0, 0, 0, "安装包文件不存在，请重新下载");
                return;
            }
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && !getPackageManager().canRequestPackageInstalls()) {
                pendingInstallApk = apkFile;
                emitDownloadEvent(
                    "permission_required",
                    100,
                    apkFile.length(),
                    apkFile.length(),
                    0,
                    "请允许「小岸」安装应用更新，开启后返回即自动弹出安装"
                );
                try {
                    Intent permIntent = new Intent(
                        Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                        Uri.parse("package:" + getPackageName())
                    );
                    startActivity(permIntent);
                } catch (Throwable e) {
                    emitDownloadEvent("ready", 100, apkFile.length(), apkFile.length(), 0, "请在系统设置中开启「安装未知应用」后点击安装");
                }
                return;
            }
            try {
                Uri contentUri = FileProvider.getUriForFile(
                    this,
                    getPackageName() + ".fileprovider",
                    apkFile
                );
                Intent installIntent = new Intent(Intent.ACTION_VIEW);
                installIntent.setDataAndType(contentUri, "application/vnd.android.package-archive");
                installIntent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
                startActivity(installIntent);
                emitDownloadEvent("ready", 100, apkFile.length(), apkFile.length(), 0, "已弹出系统安装确认窗，点击「更新」即可无损升级");
            } catch (Throwable e) {
                emitDownloadEvent("error", 0, 0, 0, 0, "唤起安装失败：" + e.getMessage());
            }
        });
    }

    private void startInAppApkDownload(String primaryUrl, String fallbackUrl, String version, String expectedSha256) {
        if (activeDownloadThread != null && activeDownloadThread.isAlive()) {
            return;
        }
        downloadCancelFlag.set(false);
        pendingInstallApk = null;

        Thread worker = new Thread(() -> {
            try {
                File updatesDir = new File(getCacheDir(), "updates");
                if (!updatesDir.exists()) {
                    //noinspection ResultOfMethodCallIgnored
                    updatesDir.mkdirs();
                }
                // Clean old cached APKs to keep storage tidy
                File[] existing = updatesDir.listFiles();
                if (existing != null) {
                    for (File f : existing) {
                        //noinspection ResultOfMethodCallIgnored
                        f.delete();
                    }
                }
                String safeVer = (version == null ? "latest" : version).replaceAll("[^0-9A-Za-z._-]", "");
                if (safeVer.isEmpty()) safeVer = "latest";
                File targetApk = new File(updatesDir, "xiaoan-v" + safeVer + ".apk");

                File downloadedFile;
                try {
                    downloadedFile = downloadSingleUrl(primaryUrl, targetApk, expectedSha256);
                } catch (InterruptedException cancelled) {
                    emitDownloadEvent("cancelled", 0, 0, 0, 0, "已取消下载");
                    return;
                } catch (Exception primaryErr) {
                    if (downloadCancelFlag.get()) {
                        emitDownloadEvent("cancelled", 0, 0, 0, 0, "已取消下载");
                        return;
                    }
                    if (fallbackUrl != null && !fallbackUrl.trim().isEmpty() && !fallbackUrl.equals(primaryUrl)) {
                        emitDownloadEvent("connecting", 0, 0, 0, 0, "主节点较慢，正在切换备用镜像线路…");
                        downloadedFile = downloadSingleUrl(fallbackUrl.trim(), targetApk, expectedSha256);
                    } else {
                        throw primaryErr;
                    }
                }

                latestDownloadedApk = downloadedFile;
                launchApkInstaller(downloadedFile);
            } catch (InterruptedException cancelled) {
                emitDownloadEvent("cancelled", 0, 0, 0, 0, "已取消下载");
            } catch (Throwable err) {
                String msg = err.getMessage() != null ? err.getMessage() : "网络连接失败，请稍后重试";
                emitDownloadEvent("error", 0, 0, 0, 0, msg);
            } finally {
                activeDownloadThread = null;
            }
        }, "xiaoan-apk-updater");
        activeDownloadThread = worker;
        worker.start();
    }

    private class XingceNativeBridge {
        @JavascriptInterface
        public void setTheme(String theme) {
            final boolean isDark = "dark".equalsIgnoreCase(theme);
            runOnUiThread(() -> applySystemBarTheme(isDark));
        }

        @JavascriptInterface
        public boolean supportsInAppUpdate() {
            return true;
        }

        @JavascriptInterface
        public void startApkDownload(String primaryUrl, String fallbackUrl, String version, String expectedSha256) {
            startInAppApkDownload(primaryUrl, fallbackUrl, version, expectedSha256);
        }

        @JavascriptInterface
        public void cancelApkDownload() {
            downloadCancelFlag.set(true);
        }

        @JavascriptInterface
        public void installDownloadedApk() {
            File apk = latestDownloadedApk;
            if (apk != null && apk.exists()) {
                launchApkInstaller(apk);
            } else {
                emitDownloadEvent("error", 0, 0, 0, 0, "尚未找到已下载的安装包，请重新下载");
            }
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
