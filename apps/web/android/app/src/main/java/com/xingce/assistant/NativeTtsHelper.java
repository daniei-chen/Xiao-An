package com.xingce.assistant;

import android.content.Context;
import android.os.Bundle;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import java.util.Locale;

/**
 * Android 原生中文 TTS 辅助类：
 * - 统一管理初始化、语速与生命周期释放；
 * - 启动时探活中文语言包（Locale.CHINA / SIMPLIFIED_CHINESE / CHINESE），缺失即触发 JS 兜底回调，避免死等超时。
 */
public final class NativeTtsHelper {

    public interface Listener {
        void onDone();
        void onUnavailable();
    }

    private final Context appContext;
    private final Listener listener;
    private TextToSpeech tts = null;
    private volatile boolean ready = false;
    private volatile boolean unavailable = false;
    private volatile String pendingText = null;
    private volatile float pendingRate = 1.0f;

    public NativeTtsHelper(Context appContext, Listener listener) {
        this.appContext = appContext;
        this.listener = listener;
    }

    private void ensureInit() {
        if (tts != null || unavailable) return;
        try {
            tts = new TextToSpeech(appContext, status -> {
                if (status != TextToSpeech.SUCCESS || tts == null) {
                    unavailable = true;
                    pendingText = null;
                    listener.onUnavailable();
                    return;
                }
                Locale chosen = pickChineseLocale(tts);
                if (chosen == null) {
                    unavailable = true;
                    pendingText = null;
                    listener.onUnavailable();
                    return;
                }
                int langRes = tts.setLanguage(chosen);
                if (langRes == TextToSpeech.LANG_MISSING_DATA || langRes == TextToSpeech.LANG_NOT_SUPPORTED) {
                    unavailable = true;
                    pendingText = null;
                    listener.onUnavailable();
                    return;
                }
                ready = true;
                tts.setOnUtteranceProgressListener(new UtteranceProgressListener() {
                    @Override
                    public void onStart(String utteranceId) {}

                    @Override
                    public void onDone(String utteranceId) {
                        listener.onDone();
                    }

                    @Override
                    public void onError(String utteranceId) {
                        listener.onDone();
                    }
                });
                String queued = pendingText;
                if (queued != null) {
                    pendingText = null;
                    speakNow(queued, pendingRate);
                }
            });
        } catch (Throwable t) {
            unavailable = true;
            pendingText = null;
            listener.onUnavailable();
        }
    }

    private Locale pickChineseLocale(TextToSpeech engine) {
        Locale[] candidates = new Locale[]{Locale.CHINA, Locale.SIMPLIFIED_CHINESE, Locale.CHINESE};
        for (Locale loc : candidates) {
            try {
                int avail = engine.isLanguageAvailable(loc);
                if (avail >= TextToSpeech.LANG_AVAILABLE) {
                    return loc;
                }
            } catch (Throwable ignored) {}
        }
        return null;
    }

    private void speakNow(String text, float rate) {
        if (tts == null || !ready || unavailable) return;
        tts.setSpeechRate(Math.max(0.7f, Math.min(2.0f, rate)));
        Bundle params = new Bundle();
        String uid = "xiaoan_" + System.currentTimeMillis();
        tts.speak(text, TextToSpeech.QUEUE_FLUSH, params, uid);
    }

    public boolean speak(String text, float rate) {
        if (unavailable || text == null || text.trim().isEmpty()) return false;
        String clean = text.trim();
        ensureInit();
        if (unavailable) return false;
        if (ready) {
            speakNow(clean, rate);
        } else {
            pendingText = clean;
            pendingRate = rate;
        }
        return true;
    }

    public void stop() {
        pendingText = null;
        try {
            if (tts != null) tts.stop();
        } catch (Throwable ignored) {}
    }

    public void shutdown() {
        pendingText = null;
        ready = false;
        if (tts != null) {
            try {
                tts.stop();
                tts.shutdown();
            } catch (Throwable ignored) {}
            tts = null;
        }
    }
}
