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
import android.provider.Settings;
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
import androidx.core.content.FileProvider;
import androidx.core.graphics.Insets;
import androidx.core.splashscreen.SplashScreen;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.BridgeActivity;
import java.io.BufferedInputStream;
import java.io.ByteArrayOutputStream;
import java.io.Closeable;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.Inet4Address;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.net.Socket;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.ArrayList;
import java.util.Calendar;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.atomic.AtomicBoolean;
import javax.net.ssl.HttpsURLConnection;
import javax.net.ssl.SSLParameters;
import javax.net.ssl.SSLSocket;
import javax.net.ssl.SSLSocketFactory;
import org.json.JSONObject;

public class MainActivity extends BridgeActivity {

    private final AtomicBoolean downloadCancelFlag = new AtomicBoolean(false);
    private volatile Thread activeDownloadThread = null;
    private volatile File latestDownloadedApk = null;
    private volatile File pendingInstallApk = null;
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
        File pending = pendingInstallApk;
        if (pending != null && pending.exists()) {
            if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O || getPackageManager().canRequestPackageInstalls()) {
                pendingInstallApk = null;
                launchApkInstaller(pending);
            }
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
        downloadCancelFlag.set(true);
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

    private static boolean isValidSha256Hex(String sha) {
        if (sha == null) return false;
        String trimmed = sha.trim();
        if (trimmed.length() != 64) return false;
        for (int i = 0; i < 64; i++) {
            char c = trimmed.charAt(i);
            boolean hex = (c >= '0' && c <= '9') || (c >= 'a' && c <= 'f') || (c >= 'A' && c <= 'F');
            if (!hex) return false;
        }
        return true;
    }

    private static boolean isTrustedDownloadUrl(String rawUrl) {
        if (rawUrl == null || rawUrl.trim().isEmpty()) return false;
        try {
            URL u = new URL(rawUrl.trim());
            String proto = u.getProtocol().toLowerCase(Locale.US);
            String host = u.getHost() == null ? "" : u.getHost().toLowerCase(Locale.US);
            if (host.isEmpty()) return false;

            boolean isLocalDev =
                "localhost".equals(host) ||
                "127.0.0.1".equals(host) ||
                host.startsWith("192.168.") ||
                host.startsWith("10.");
            if (isLocalDev) {
                return "http".equals(proto) || "https".equals(proto);
            }
            if (!"https".equals(proto)) return false;

            return (
                "kaogong.art".equals(host) ||
                host.endsWith(".kaogong.art") ||
                "github.com".equals(host) ||
                "objects.githubusercontent.com".equals(host) ||
                "release-assets.githubusercontent.com".equals(host) ||
                "github-releases.githubusercontent.com".equals(host)
            );
        } catch (Throwable ignored) {
            return false;
        }
    }

    private static String readAsciiLine(InputStream in) throws IOException {
        ByteArrayOutputStream buf = new ByteArrayOutputStream(128);
        int b;
        while ((b = in.read()) != -1) {
            if (b == '\n') break;
            if (b != '\r') buf.write(b);
            if (buf.size() > 16 * 1024) {
                throw new IOException("响应头单行过长");
            }
        }
        if (b == -1 && buf.size() == 0) return null;
        return new String(buf.toByteArray(), StandardCharsets.ISO_8859_1);
    }

    private static final class ChunkedBodyInputStream extends InputStream {
        private final InputStream in;
        private long remaining = 0;
        private boolean eof = false;

        ChunkedBodyInputStream(InputStream in) {
            this.in = in;
        }

        private boolean ensureChunk() throws IOException {
            if (eof) return false;
            if (remaining > 0) return true;
            String line = readAsciiLine(in);
            while (line != null && line.isEmpty()) {
                line = readAsciiLine(in);
            }
            if (line == null) {
                eof = true;
                return false;
            }
            int semi = line.indexOf(';');
            String sizeHex = (semi >= 0 ? line.substring(0, semi) : line).trim();
            long size = Long.parseLong(sizeHex, 16);
            if (size <= 0) {
                eof = true;
                return false;
            }
            remaining = size;
            return true;
        }

        @Override
        public int read() throws IOException {
            byte[] one = new byte[1];
            int n = read(one, 0, 1);
            return n <= 0 ? -1 : (one[0] & 0xff);
        }

        @Override
        public int read(byte[] b, int off, int len) throws IOException {
            if (!ensureChunk()) return -1;
            int toRead = (int) Math.min(len, remaining);
            int n = in.read(b, off, toRead);
            if (n <= 0) {
                eof = true;
                return -1;
            }
            remaining -= n;
            return n;
        }

        @Override
        public void close() throws IOException {
            in.close();
        }
    }

    private static final class DirectHttpResponse implements Closeable {
        final Socket socket;
        final InputStream bodyStream;
        final long contentLength;

        DirectHttpResponse(Socket socket, InputStream bodyStream, long contentLength) {
            this.socket = socket;
            this.bodyStream = bodyStream;
            this.contentLength = contentLength;
        }

        @Override
        public void close() {
            try {
                bodyStream.close();
            } catch (Throwable ignored) {}
            try {
                socket.close();
            } catch (Throwable ignored) {}
        }
    }

    /**
     * Connect raw TCP socket prioritizing IPv4 addresses BEFORE IPv6, then layer TLS with SNI & HTTPS hostname verification.
     * Unlike HttpsURLConnection (whose AOSP OkHttp 2.x calls 4-arg createSocket AFTER connecting raw TCP),
     * this genuinely dials IPv4 first and eliminates Android 5G/Wi-Fi unreachable-AAAA stalls.
     */
    private Socket connectIpv4PreferredSocket(URL url) throws IOException {
        String host = url.getHost();
        boolean isHttps = "https".equalsIgnoreCase(url.getProtocol());
        int port = url.getPort() > 0 ? url.getPort() : (isHttps ? 443 : 80);

        InetAddress[] resolved = InetAddress.getAllByName(host);
        List<InetAddress> ordered = new ArrayList<>(resolved.length);
        for (InetAddress addr : resolved) {
            if (addr instanceof Inet4Address) ordered.add(addr);
        }
        for (InetAddress addr : resolved) {
            if (!(addr instanceof Inet4Address)) ordered.add(addr);
        }
        if (ordered.isEmpty()) {
            throw new IOException("无法解析服务器域名：" + host);
        }

        IOException lastErr = null;
        Socket connectedRaw = null;
        for (InetAddress addr : ordered) {
            Socket candidate = new Socket();
            try {
                candidate.connect(new InetSocketAddress(addr, port), 10_000);
                candidate.setSoTimeout(25_000);
                candidate.setTcpNoDelay(true);
                connectedRaw = candidate;
                break;
            } catch (IOException ex) {
                lastErr = ex;
                try {
                    candidate.close();
                } catch (Throwable ignored) {}
            }
        }
        if (connectedRaw == null) {
            throw lastErr != null ? lastErr : new IOException("连接服务器超时：" + host);
        }

        if (!isHttps) {
            return connectedRaw;
        }

        SSLSocketFactory sslFactory = (SSLSocketFactory) SSLSocketFactory.getDefault();
        SSLSocket sslSocket = (SSLSocket) sslFactory.createSocket(connectedRaw, host, port, true);
        try {
            sslSocket.setSoTimeout(25_000);
            SSLParameters params = sslSocket.getSSLParameters();
            params.setEndpointIdentificationAlgorithm("HTTPS");
            sslSocket.setSSLParameters(params);
            sslSocket.startHandshake();
            if (!HttpsURLConnection.getDefaultHostnameVerifier().verify(host, sslSocket.getSession())) {
                throw new IOException("TLS 证书域名校验失败：" + host);
            }
            return sslSocket;
        } catch (IOException ex) {
            try {
                sslSocket.close();
            } catch (Throwable ignored) {}
            throw ex;
        }
    }

    private DirectHttpResponse openDirectResponseFollowingRedirects(String initialUrl) throws IOException {
        String currentUrl = initialUrl;
        for (int hops = 0; hops < 6; hops++) {
            if (!isTrustedDownloadUrl(currentUrl)) {
                throw new IOException("下载地址不在受信任域名白名单内，已拦截");
            }
            URL url = new URL(currentUrl);
            Socket socket = connectIpv4PreferredSocket(url);
            try {
                String pathAndQuery = url.getFile();
                if (pathAndQuery == null || pathAndQuery.isEmpty()) pathAndQuery = "/";
                int port = url.getPort();
                String hostHeader = port > 0 ? (url.getHost() + ":" + port) : url.getHost();
                String reqText =
                    "GET " + pathAndQuery + " HTTP/1.1\r\n" +
                    "Host: " + hostHeader + "\r\n" +
                    "User-Agent: XiaoAn-Android-Updater/2.0\r\n" +
                    "Accept: */*\r\n" +
                    "Accept-Encoding: identity\r\n" +
                    "Connection: close\r\n\r\n";
                OutputStream out = socket.getOutputStream();
                out.write(reqText.getBytes(StandardCharsets.ISO_8859_1));
                out.flush();

                BufferedInputStream in = new BufferedInputStream(socket.getInputStream(), 32 * 1024);
                String statusLine = readAsciiLine(in);
                if (statusLine == null || !statusLine.startsWith("HTTP/")) {
                    throw new IOException("服务器返回无效 HTTP 响应");
                }
                String[] parts = statusLine.split(" ");
                int code = parts.length >= 2 ? Integer.parseInt(parts[1].trim()) : 0;

                Map<String, String> headers = new HashMap<>();
                String line;
                while ((line = readAsciiLine(in)) != null && !line.isEmpty()) {
                    int colon = line.indexOf(':');
                    if (colon > 0) {
                        String k = line.substring(0, colon).trim().toLowerCase(Locale.US);
                        String v = line.substring(colon + 1).trim();
                        headers.put(k, v);
                    }
                }

                if (code == 301 || code == 302 || code == 303 || code == 307 || code == 308) {
                    String location = headers.get("location");
                    socket.close();
                    if (location == null || location.isEmpty()) {
                        throw new IOException("重定向地址为空 (" + code + ")");
                    }
                    currentUrl = new URL(url, location).toString();
                    continue;
                }
                if (code < 200 || code >= 300) {
                    socket.close();
                    throw new IOException("服务器返回状态码 HTTP " + code);
                }

                long contentLength = -1;
                String cl = headers.get("content-length");
                if (cl != null) {
                    try {
                        contentLength = Long.parseLong(cl.trim());
                    } catch (NumberFormatException ignored) {
                        contentLength = -1;
                    }
                }
                String te = headers.get("transfer-encoding");
                InputStream bodyStream =
                    (te != null && te.toLowerCase(Locale.US).contains("chunked"))
                        ? new ChunkedBodyInputStream(in)
                        : in;
                return new DirectHttpResponse(socket, bodyStream, contentLength);
            } catch (IOException ex) {
                try {
                    socket.close();
                } catch (Throwable ignored) {}
                throw ex;
            }
        }
        throw new IOException("下载重定向次数过多");
    }

    private File downloadSingleUrl(String url, File targetFile, String expectedSha256) throws Exception {
        if (!isTrustedDownloadUrl(url)) {
            throw new IOException("下载地址不受信任，已拒绝下载");
        }
        if (!isValidSha256Hex(expectedSha256)) {
            throw new IOException("缺少有效的安装包 SHA-256 校验值，为保障安全已拒绝自动安装");
        }
        File partFile = new File(targetFile.getParentFile(), targetFile.getName() + ".part");
        if (partFile.exists()) {
            //noinspection ResultOfMethodCallIgnored
            partFile.delete();
        }
        emitDownloadEvent("connecting", 0, 0, 0, 0, "正在通过 IPv4 极速直连服务器…");

        try (DirectHttpResponse resp = openDirectResponseFollowingRedirects(url)) {
            long totalBytes = Math.max(0L, resp.contentLength);

            MessageDigest sha256 = MessageDigest.getInstance("SHA-256");
            byte[] buffer = new byte[32 * 1024];
            long downloaded = 0;
            long lastEmitTime = System.currentTimeMillis();
            long speedWindowStart = lastEmitTime;
            long speedWindowBytes = 0;
            long lastSpeedBps = 0;

            try (FileOutputStream out = new FileOutputStream(partFile)) {
                int read;
                while ((read = resp.bodyStream.read(buffer)) != -1) {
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
            if (totalBytes > 0 && downloaded != totalBytes) {
                throw new IOException("下载中途中断，文件字节数不匹配");
            }

            emitDownloadEvent("verifying", 100, downloaded, totalBytes > 0 ? totalBytes : downloaded, lastSpeedBps, "正在强制校验 SHA-256 完整性…");

            byte[] digest = sha256.digest();
            StringBuilder hex = new StringBuilder(64);
            for (byte b : digest) {
                hex.append(String.format("%02x", b & 0xff));
            }
            if (!hex.toString().equalsIgnoreCase(expectedSha256.trim())) {
                throw new IOException("安装包 SHA-256 校验不匹配，已拒绝安装");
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
