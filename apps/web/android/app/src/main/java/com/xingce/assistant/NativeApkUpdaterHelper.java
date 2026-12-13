package com.xingce.assistant;

import android.app.Activity;
import android.content.Intent;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.content.pm.Signature;
import android.content.pm.SigningInfo;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import androidx.core.content.FileProvider;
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
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.atomic.AtomicBoolean;
import javax.net.ssl.HttpsURLConnection;
import javax.net.ssl.SSLParameters;
import javax.net.ssl.SSLSocket;
import javax.net.ssl.SSLSocketFactory;

/**
 * Helper handling IPv4-preferred direct APK download, strict trusted-host + SHA-256 verification,
 * and Android package installer hand-off. Extracted from MainActivity to keep bridge code focused.
 */
final class NativeApkUpdaterHelper {

    interface DownloadEventListener {
        void onDownloadEvent(
            String status,
            int progress,
            long downloadedBytes,
            long totalBytes,
            long speedBps,
            String message
        );
    }

    private static final String EXPECTED_SIGNER_SHA256 =
        "029ce0db5bff74afea2efcc10dff0f1b80a55d874dcf63b6dfde0ceba18d1c0b";

    private final Activity activity;
    private final DownloadEventListener listener;
    private final AtomicBoolean downloadCancelFlag = new AtomicBoolean(false);
    private volatile Thread activeDownloadThread = null;
    private volatile File latestDownloadedApk = null;
    private volatile File pendingInstallApk = null;

    NativeApkUpdaterHelper(Activity activity, DownloadEventListener listener) {
        this.activity = activity;
        this.listener = listener;
    }

    void resumePendingInstallIfPermitted() {
        File pending = pendingInstallApk;
        if (pending != null && pending.exists()) {
            if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O || activity.getPackageManager().canRequestPackageInstalls()) {
                pendingInstallApk = null;
                launchApkInstaller(pending);
            }
        }
    }

    void installDownloadedApk() {
        File apk = latestDownloadedApk;
        if (apk != null && apk.exists()) {
            launchApkInstaller(apk);
        } else {
            listener.onDownloadEvent("error", 0, 0, 0, 0, "尚未找到已下载的安装包，请重新下载");
        }
    }

    void cancelDownload() {
        downloadCancelFlag.set(true);
    }

    void destroy() {
        downloadCancelFlag.set(true);
    }

    void startDownload(String primaryUrl, String fallbackUrl, String version, String expectedSha256) {
        if (activeDownloadThread != null && activeDownloadThread.isAlive()) {
            return;
        }
        downloadCancelFlag.set(false);
        pendingInstallApk = null;

        Thread worker = new Thread(() -> {
            try {
                File updatesDir = new File(activity.getCacheDir(), "updates");
                if (!updatesDir.exists()) {
                    //noinspection ResultOfMethodCallIgnored
                    updatesDir.mkdirs();
                }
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
                    listener.onDownloadEvent("cancelled", 0, 0, 0, 0, "已取消下载");
                    return;
                } catch (Exception primaryErr) {
                    if (downloadCancelFlag.get()) {
                        listener.onDownloadEvent("cancelled", 0, 0, 0, 0, "已取消下载");
                        return;
                    }
                    if (fallbackUrl != null && !fallbackUrl.trim().isEmpty() && !fallbackUrl.equals(primaryUrl)) {
                        listener.onDownloadEvent("connecting", 0, 0, 0, 0, "主节点较慢，正在切换备用镜像线路…");
                        downloadedFile = downloadSingleUrl(fallbackUrl.trim(), targetApk, expectedSha256);
                    } else {
                        throw primaryErr;
                    }
                }

                latestDownloadedApk = downloadedFile;
                launchApkInstaller(downloadedFile);
            } catch (InterruptedException cancelled) {
                listener.onDownloadEvent("cancelled", 0, 0, 0, 0, "已取消下载");
            } catch (Throwable err) {
                String msg = err.getMessage() != null ? err.getMessage() : "网络连接失败，请稍后重试";
                listener.onDownloadEvent("error", 0, 0, 0, 0, msg);
            } finally {
                activeDownloadThread = null;
            }
        }, "xiaoan-apk-updater");
        activeDownloadThread = worker;
        worker.start();
    }

    private void launchApkInstaller(File apkFile) {
        activity.runOnUiThread(() -> {
            if (apkFile == null || !apkFile.exists()) {
                listener.onDownloadEvent("error", 0, 0, 0, 0, "安装包文件不存在，请重新下载");
                return;
            }
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && !activity.getPackageManager().canRequestPackageInstalls()) {
                pendingInstallApk = apkFile;
                listener.onDownloadEvent(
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
                        Uri.parse("package:" + activity.getPackageName())
                    );
                    activity.startActivity(permIntent);
                } catch (Throwable e) {
                    listener.onDownloadEvent("ready", 100, apkFile.length(), apkFile.length(), 0, "请在系统设置中开启「安装未知应用」后点击安装");
                }
                return;
            }
            try {
                Uri contentUri = FileProvider.getUriForFile(
                    activity,
                    activity.getPackageName() + ".fileprovider",
                    apkFile
                );
                Intent installIntent = new Intent(Intent.ACTION_VIEW);
                installIntent.setDataAndType(contentUri, "application/vnd.android.package-archive");
                installIntent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
                activity.startActivity(installIntent);
                listener.onDownloadEvent("ready", 100, apkFile.length(), apkFile.length(), 0, "已弹出系统安装确认窗，点击「更新」即可无损升级");
            } catch (Throwable e) {
                listener.onDownloadEvent("error", 0, 0, 0, 0, "唤起安装失败：" + e.getMessage());
            }
        });
    }

    private boolean isDebuggableBuild() {
        try {
            return (activity.getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0;
        } catch (Throwable ignored) {
            return false;
        }
    }

    private File downloadSingleUrl(String url, File targetFile, String expectedSha256) throws Exception {
        boolean allowDebugHttp = isDebuggableBuild();
        if (!isTrustedDownloadUrl(url, allowDebugHttp)) {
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
        listener.onDownloadEvent("connecting", 0, 0, 0, 0, "正在通过 IPv4 极速直连服务器…");

        try (DirectHttpResponse resp = openDirectResponseFollowingRedirects(url, allowDebugHttp)) {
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
                        listener.onDownloadEvent("downloading", pct, downloaded, totalBytes, lastSpeedBps, null);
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

            listener.onDownloadEvent("verifying", 100, downloaded, totalBytes > 0 ? totalBytes : downloaded, lastSpeedBps, "正在强制校验 SHA-256 完整性…");

            byte[] digest = sha256.digest();
            StringBuilder hex = new StringBuilder(64);
            for (byte b : digest) {
                hex.append(String.format("%02x", b & 0xff));
            }
            if (!hex.toString().equalsIgnoreCase(expectedSha256.trim())) {
                throw new IOException("安装包 SHA-256 校验不匹配，已拒绝安装");
            }
            if (!verifyApkSignatureMatchesExpected(partFile)) {
                //noinspection ResultOfMethodCallIgnored
                partFile.delete();
                throw new IOException("安装包签名证书指纹不匹配，已拒绝安装");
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

    private DirectHttpResponse openDirectResponseFollowingRedirects(String initialUrl, boolean allowDebugHttp) throws IOException {
        String currentUrl = initialUrl;
        for (int hops = 0; hops < 6; hops++) {
            if (!isTrustedDownloadUrl(currentUrl, allowDebugHttp)) {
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
        SSLSocket sslSocket;
        try {
            sslSocket = (SSLSocket) sslFactory.createSocket(connectedRaw, host, port, true);
        } catch (IOException | RuntimeException ex) {
            try {
                connectedRaw.close();
            } catch (Throwable ignored) {}
            throw ex;
        }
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

    private static boolean isTrustedDownloadUrl(String rawUrl, boolean allowDebugHttp) {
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
                return allowDebugHttp && ("http".equals(proto) || "https".equals(proto));
            }
            if (!"https".equals(proto)) return false;

            if ("github.com".equals(host)) {
                String path = u.getPath() == null ? "" : u.getPath();
                return path.startsWith("/daniei-chen/Xiao-An/releases/");
            }

            return (
                "kaogong.art".equals(host) ||
                host.endsWith(".kaogong.art") ||
                "objects.githubusercontent.com".equals(host) ||
                "release-assets.githubusercontent.com".equals(host) ||
                "github-releases.githubusercontent.com".equals(host)
            );
        } catch (Throwable ignored) {
            return false;
        }
    }

    @SuppressWarnings("deprecation")
    private boolean verifyApkSignatureMatchesExpected(File apkFile) {
        if (apkFile == null || !apkFile.exists()) return false;
        try {
            PackageManager pm = activity.getPackageManager();
            Signature[] sigs = null;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                PackageInfo info = pm.getPackageArchiveInfo(apkFile.getAbsolutePath(), PackageManager.GET_SIGNING_CERTIFICATES);
                if (info != null && info.signingInfo != null) {
                    SigningInfo signingInfo = info.signingInfo;
                    sigs = signingInfo.hasMultipleSigners()
                        ? signingInfo.getApkContentsSigners()
                        : signingInfo.getSigningCertificateHistory();
                }
            } else {
                PackageInfo info = pm.getPackageArchiveInfo(apkFile.getAbsolutePath(), PackageManager.GET_SIGNATURES);
                if (info != null) {
                    sigs = info.signatures;
                }
            }
            if (sigs == null || sigs.length == 0) return false;
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            for (Signature sig : sigs) {
                if (sig == null) continue;
                byte[] digest = md.digest(sig.toByteArray());
                md.reset();
                StringBuilder hex = new StringBuilder(64);
                for (byte b : digest) {
                    hex.append(String.format("%02x", b & 0xff));
                }
                if (EXPECTED_SIGNER_SHA256.equalsIgnoreCase(hex.toString())) {
                    return true;
                }
            }
            return false;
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
}
