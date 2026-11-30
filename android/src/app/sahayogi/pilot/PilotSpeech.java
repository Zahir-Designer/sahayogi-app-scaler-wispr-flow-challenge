package app.sahayogi.pilot;

import android.Manifest;
import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.media.MediaRecorder;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.speech.RecognitionListener;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;
import org.json.JSONObject;
import java.io.File;
import java.io.IOException;
import java.io.InputStream;
import java.io.ByteArrayOutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.util.ArrayList;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

final class PilotSpeech {
    interface Events { void send(int run, String event, String value); }

    static final int MIC_PERMISSION = 42;
    static final int VOICE_ACTIVITY = 43;
    static final String[] BACKENDS = { "http://127.0.0.1:3010", "https://foam-strike-replied-ensemble.trycloudflare.com", "http://192.168.1.103:3010", "http://127.0.0.1:3000" };
    private static volatile String activeBackend = BACKENDS[0];
    private static final int MAX_RECORDING_MS = 18_000;

    private final Activity activity;
    private final Events events;
    private final OfflineSpeech offline;
    private final Handler ui = new Handler(Looper.getMainLooper());
    private final ExecutorService network = Executors.newSingleThreadExecutor();
    private int run = -1;
    private volatile boolean stopRequested = false;
    private final Runnable recordingLimit = () -> stop(run, false);
    private final Runnable recognitionLimit = () -> finish(run, "retry", "");
    private String locale;
    private SpeechRecognizer recognizer;
    private boolean readyForSpeech;
    private boolean awaitingVoiceActivity;
    private MediaRecorder recorder;
    private File audio;
    private boolean usingOffline;

    PilotSpeech(Activity activity, Events events) {
        this.activity = activity;
        this.events = events;
        this.offline = new OfflineSpeech(activity);
    }

    void start(int id, String language) {
        reset();
        run = id;
        stopRequested = false;
        locale = language;
        if (activity.checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED) {
            listen(id);
        } else {
            activity.requestPermissions(new String[] { Manifest.permission.RECORD_AUDIO }, MIC_PERMISSION);
        }
    }

    void onPermissionResult(int[] results) {
        if (run < 0) return;
        if (results.length > 0 && results[0] == PackageManager.PERMISSION_GRANTED) listen(run);
        else finish(run, "denied", "");
    }

    private void listen(int id) {
        network.execute(() -> {
            boolean connected;
            try { connected = backend("/api/config", null, null).optBoolean("speech"); }
            catch (Exception failure) { connected = false; }
            boolean hasBackend = connected;
            ui.post(() -> {
                if (run != id) return;
                if (hasBackend) record(id);
                else if ("hi-IN".equals(locale)) listenOnPhone(id);
                else listenOffline(id);
                if (stopRequested && run == id) stop(id, false);
            });
        });
    }

    private void listenOffline(int id) {
        usingOffline = true;
        offline.listen(id, "or-IN".equals(locale), (activeId, event, value) -> ui.post(() -> {
            if (run != activeId) return;
            if ("fallback".equals(event)) {
                usingOffline = false;
                listenOnPhone(id);
            } else if ("active".equals(event)) {
                events.send(id, "active", "");
                scheduleLimit();
            } else {
                finish(id, event, value);
            }
        }));
    }

    private void listenOnPhone(int id) {
        if (!SpeechRecognizer.isRecognitionAvailable(activity)) {
            launchVoiceActivity(id);
            return;
        }
        readyForSpeech = false;
        try {
            recognizer = SpeechRecognizer.createSpeechRecognizer(activity);
            recognizer.setRecognitionListener(new RecognitionListener() {
                @Override public void onReadyForSpeech(Bundle data) {
                    if (id != run) return;
                    readyForSpeech = true;
                    events.send(id, "active", "");
                    scheduleLimit();
                    if (stopRequested) stop(id, false);
                }
                @Override public void onBeginningOfSpeech() { }
                @Override public void onRmsChanged(float rms) { }
                @Override public void onBufferReceived(byte[] buffer) { }
                @Override public void onEndOfSpeech() {
                    if (id == run) waitForRecognition(id);
                }
                @Override public void onError(int error) {
                    if (id != run) return;
                    if (error == SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS) {
                        finish(id, "denied", "");
                        return;
                    }
                    if (error == SpeechRecognizer.ERROR_LANGUAGE_NOT_SUPPORTED
                            || error == SpeechRecognizer.ERROR_LANGUAGE_UNAVAILABLE
                            || error == SpeechRecognizer.ERROR_CLIENT
                            || (!readyForSpeech && error == SpeechRecognizer.ERROR_SERVER)) {
                        if (recognizer != null) {
                            try { recognizer.cancel(); } catch (RuntimeException ignored) { }
                            recognizer.destroy();
                            recognizer = null;
                        }
                        launchVoiceActivity(id);
                        return;
                    }
                    finish(id, "retry", "");
                }
                @Override public void onResults(Bundle results) {
                    ArrayList<String> matches = results.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
                    if (matches == null || matches.isEmpty()) finish(id, "retry", "");
                    else finish(id, "result", matches.get(0));
                }
                @Override public void onPartialResults(Bundle results) {
                    ArrayList<String> matches = results.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
                    if (matches != null && !matches.isEmpty() && id == run) {
                        events.send(id, "partial", matches.get(0));
                    }
                }
                @Override public void onEvent(int event, Bundle data) { }
            });
            Intent intent = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
            intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
            intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE, locale);
            intent.putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 1);
            intent.putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true);
            intent.putExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_COMPLETE_SILENCE_LENGTH_MILLIS, 2500L);
            intent.putExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_POSSIBLY_COMPLETE_SILENCE_LENGTH_MILLIS, 2000L);
            recognizer.startListening(intent);
        } catch (RuntimeException failure) {
            launchVoiceActivity(id);
        }
    }

    private void launchVoiceActivity(int id) {
        if (id != run) return;
        Intent intent = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
        intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
        intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE, locale);
        intent.putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 1);
        if (intent.resolveActivity(activity.getPackageManager()) == null) {
            finish(id, "unavailable", "");
            return;
        }
        try {
            awaitingVoiceActivity = true;
            ui.removeCallbacks(recordingLimit);
            ui.removeCallbacks(recognitionLimit);
            activity.startActivityForResult(intent, VOICE_ACTIVITY);
        } catch (RuntimeException failure) {
            awaitingVoiceActivity = false;
            finish(id, "unavailable", "");
        }
    }

    void onActivityResult(int resultCode, Intent data) {
        awaitingVoiceActivity = false;
        int id = run;
        if (id < 0) return;
        if (resultCode == Activity.RESULT_OK && data != null) {
            ArrayList<String> matches = data.getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS);
            if (matches != null && !matches.isEmpty()) {
                finish(id, "result", matches.get(0));
                return;
            }
        }
        finish(id, "retry", "");
    }

    private void record(int id) {
        int[] sources = { MediaRecorder.AudioSource.VOICE_RECOGNITION, MediaRecorder.AudioSource.MIC };
        for (int source : sources) {
            MediaRecorder candidate = null;
            try {
                if (audio != null) audio.delete();
                audio = File.createTempFile("sahayogi-speech-", ".m4a", activity.getCacheDir());
                candidate = android.os.Build.VERSION.SDK_INT >= 31
                        ? new MediaRecorder(activity)
                        : new MediaRecorder();
                candidate.setAudioSource(source);
                candidate.setOutputFormat(MediaRecorder.OutputFormat.MPEG_4);
                candidate.setAudioEncoder(MediaRecorder.AudioEncoder.AAC);
                candidate.setAudioChannels(1);
                candidate.setAudioSamplingRate(16_000);
                candidate.setAudioEncodingBitRate(32_000);
                candidate.setOutputFile(audio.getAbsolutePath());
                candidate.prepare();
                candidate.start();
                recorder = candidate;
                events.send(id, "active", "");
                scheduleLimit();
                return;
            } catch (IOException | RuntimeException failure) {
                if (candidate != null) candidate.release();
            }
        }
        finish(id, "retry", "");
    }

    private void scheduleLimit() {
        ui.postDelayed(recordingLimit, MAX_RECORDING_MS);
    }

    private void waitForRecognition(int id) {
        ui.removeCallbacks(recordingLimit);
        ui.removeCallbacks(recognitionLimit);
        events.send(id, "processing", "");
        ui.postDelayed(recognitionLimit, usingOffline ? 17_000 : 8_000);
    }

    void stop(int id, boolean cancel) {
        if (id != run) return;
        ui.removeCallbacks(recordingLimit);
        if (cancel) {
            reset();
            return;
        }
        if (usingOffline) {
            waitForRecognition(id);
            offline.stop(false);
            return;
        }
        if (recorder == null) {
            if (recognizer != null) {
                waitForRecognition(id);
                recognizer.stopListening();
            } else {
                stopRequested = true;
            }
            return;
        }
        events.send(id, "processing", "");
        try { recorder.stop(); }
        catch (RuntimeException failure) {
            finish(id, "retry", "");
            return;
        }
        recorder.release();
        recorder = null;
        File clip = audio;
        audio = null;
        String selectedLanguage = locale;
        network.execute(() -> {
            try {
                String langCode = "or-IN".equals(selectedLanguage) ? "or" : "hi-IN".equals(selectedLanguage) ? "hi" : "en";
                String text = backend("/api/transcribe?language=" + langCode, clip, null).optString("transcript").trim();
                ui.post(() -> finish(id, text.isEmpty() ? "retry" : "result", text));
            } catch (Exception failure) {
                ui.post(() -> finish(id, "retry", ""));
            } finally {
                clip.delete();
            }
        });
    }

    static JSONObject backend(String path, File clip, String json) throws Exception {
        Exception lastError = null;
        String first = activeBackend;
        for (int i = 0; i < BACKENDS.length + 1; i++) {
            String base = (i == 0) ? first : BACKENDS[i - 1];
            if (i > 0 && base.equals(first)) continue;
            try {
                JSONObject res = requestBackend(base + path, clip, json);
                activeBackend = base;
                return res;
            } catch (Exception ex) {
                lastError = ex;
            }
        }
        throw lastError != null ? lastError : new IOException("No backend reachable");
    }

    private static JSONObject requestBackend(String targetUrl, File clip, String json) throws Exception {
        HttpURLConnection request = (HttpURLConnection) new URL(targetUrl).openConnection();
        try {
            request.setInstanceFollowRedirects(false);
            request.setConnectTimeout(1000);
            request.setReadTimeout(json != null ? 35_000 : clip != null ? 20_000 : 1000);
            if (clip != null) {
                request.setRequestMethod("POST");
                request.setRequestProperty("Content-Type", "audio/mp4");
                request.setFixedLengthStreamingMode(clip.length());
                request.setDoOutput(true);
                try (java.io.OutputStream out = request.getOutputStream()) {
                    Files.copy(clip.toPath(), out);
                }
            } else if (json != null) {
                byte[] bytes = json.getBytes(StandardCharsets.UTF_8);
                request.setRequestMethod("POST");
                request.setRequestProperty("Content-Type", "application/json");
                request.setFixedLengthStreamingMode(bytes.length);
                request.setDoOutput(true);
                try (java.io.OutputStream out = request.getOutputStream()) { out.write(bytes); }
            }
            if (request.getResponseCode() != 200) throw new IOException("Speech request failed");
            try (InputStream in = request.getInputStream()) {
                ByteArrayOutputStream data = new ByteArrayOutputStream();
                byte[] buffer = new byte[1024];
                for (int count; (count = in.read(buffer)) != -1;) {
                    if (data.size() + count > 540_000) throw new IOException("Speech response exceeded limit");
                    data.write(buffer, 0, count);
                }
                return new JSONObject(new String(data.toByteArray(), StandardCharsets.UTF_8));
            }
        } finally {
            request.disconnect();
        }
    }

    private void finish(int id, String event, String value) {
        if (id != run) return;
        reset();
        events.send(id, event, value);
    }

    private void reset() {
        run = -1;
        ui.removeCallbacks(recordingLimit);
        ui.removeCallbacks(recognitionLimit);
        if (usingOffline) {
            offline.stop(true);
            usingOffline = false;
        }
        if (recognizer != null) {
            try { recognizer.cancel(); } catch (RuntimeException ignored) { }
            recognizer.destroy();
            recognizer = null;
        }
        readyForSpeech = false;
        awaitingVoiceActivity = false;
        if (recorder != null) {
            recorder.release();
            recorder = null;
        }
        if (audio != null) {
            audio.delete();
            audio = null;
        }
    }

    void interrupt() {
        if (run >= 0 && !awaitingVoiceActivity) finish(run, "retry", "");
    }

    void close() {
        reset();
        offline.close();
        network.shutdown();
    }
}
