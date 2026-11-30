package app.sahayogi.pilot;

import android.content.Context;
import android.media.AudioFormat;
import android.media.AudioRecord;
import android.media.MediaRecorder;
import com.k2fsa.sherpa.onnx.OfflineModelConfig;
import com.k2fsa.sherpa.onnx.OfflineMoonshineModelConfig;
import com.k2fsa.sherpa.onnx.OfflineRecognizer;
import com.k2fsa.sherpa.onnx.OfflineRecognizerConfig;
import com.k2fsa.sherpa.onnx.OfflineStream;
import org.json.JSONObject;
import org.vosk.Model;
import org.vosk.Recognizer;

import java.io.File;
import java.io.IOException;
import java.util.Arrays;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

final class OfflineSpeech {
    private static final int RATE = 16_000;
    private static final int MAX_SAMPLES = RATE * 19;
    private final Context context;
    private final ExecutorService worker = Executors.newSingleThreadExecutor();
    private Model englishModel;
    private OfflineRecognizer odiaModel;
    private volatile Session current;

    private static final class Session {
        volatile boolean stopped;
        volatile boolean canceled;
    }

    OfflineSpeech(Context context) {
        this.context = context;
    }

    void listen(int run, boolean odia, PilotSpeech.Events events) {
        Session session = new Session();
        current = session;
        worker.execute(() -> {
            try {
                if (odia) loadOdia();
                else loadEnglish();
                if (session.canceled) return;
                String words = odia ? listenOdia(run, session, events) : listenEnglish(run, session, events);
                if (!session.canceled) events.send(run, words.isEmpty() ? "retry" : "result", words);
            } catch (Exception | LinkageError error) {
                if (!session.canceled) events.send(run, "fallback", "");
            } finally {
                if (current == session) current = null;
            }
        });
    }

    private AudioRecord openAudioRecord(int source, int bufferSize) {
        AudioRecord mic = new AudioRecord(source, RATE,
                AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT, bufferSize);
        if (mic.getState() != AudioRecord.STATE_INITIALIZED) {
            mic.release();
            return null;
        }
        try {
            mic.startRecording();
            if (mic.getRecordingState() != AudioRecord.RECORDSTATE_RECORDING) {
                mic.release();
                return null;
            }
            return mic;
        } catch (RuntimeException error) {
            mic.release();
            return null;
        }
    }

    private AudioRecord startMicrophone(int run, PilotSpeech.Events events) throws IOException {
        int size = AudioRecord.getMinBufferSize(RATE, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT);
        if (size <= 0) throw new IOException("No microphone");
        int bufferSize = Math.max(size, 6400);
        AudioRecord mic = openAudioRecord(MediaRecorder.AudioSource.VOICE_RECOGNITION, bufferSize);
        if (mic == null) mic = openAudioRecord(MediaRecorder.AudioSource.MIC, bufferSize);
        if (mic == null) throw new IOException("Microphone unavailable");
        events.send(run, "active", "");
        return mic;
    }

    private void loadEnglish() throws IOException {
        if (odiaModel != null) {
            odiaModel.release();
            odiaModel = null;
        }
        if (englishModel == null) {
            File pack = LocalAssets.unpack(context, "english-en-in-0.4", "english");
            englishModel = new Model(pack.getPath());
        }
    }

    private void loadOdia() {
        if (englishModel != null) {
            englishModel.close();
            englishModel = null;
        }
        if (odiaModel != null) return;
        OfflineMoonshineModelConfig moonshine = new OfflineMoonshineModelConfig();
        moonshine.setPreprocessor("shruti/preprocess.onnx");
        moonshine.setEncoder("shruti/encode.onnx");
        moonshine.setCachedDecoder("shruti/cached_decode.onnx");
        moonshine.setUncachedDecoder("shruti/uncached_decode.onnx");
        OfflineModelConfig model = new OfflineModelConfig();
        model.setMoonshine(moonshine);
        model.setTokens("shruti/tokens.txt");
        model.setNumThreads(2);
        OfflineRecognizerConfig config = new OfflineRecognizerConfig();
        config.setModelConfig(model);
        odiaModel = new OfflineRecognizer(context.getAssets(), config);
    }

    private String listenEnglish(int run, Session session, PilotSpeech.Events events) throws Exception {
        try (Recognizer decoder = new Recognizer(englishModel, RATE)) {
            AudioRecord mic = startMicrophone(run, events);
            try {
                short[] samples = new short[1600];
                StringBuilder text = new StringBuilder();
                while (!session.stopped && !session.canceled) {
                    int count = mic.read(samples, 0, samples.length);
                    if (count <= 0) break;
                    if (decoder.acceptWaveForm(samples, count)) append(text, decoder.getResult());
                }
                if (session.canceled) return "";
                append(text, decoder.getFinalResult());
                return text.toString();
            } finally {
                try { mic.stop(); } catch (IllegalStateException ignored) {}
                mic.release();
            }
        }
    }

    private String listenOdia(int run, Session session, PilotSpeech.Events events) throws IOException {
        AudioRecord mic = startMicrophone(run, events);
        float[] samples = new float[MAX_SAMPLES];
        short[] block = new short[1600];
        double energy = 0;
        int pos = 0;
        try {
            while (!session.stopped && !session.canceled && pos < samples.length) {
                int count = mic.read(block, 0, Math.min(block.length, samples.length - pos));
                if (count <= 0) break;
                for (int i = 0; i < count; i++) {
                    float sample = block[i] / 32768f;
                    samples[pos++] = sample;
                    energy += sample * sample;
                }
            }
        } finally {
            mic.release();
        }
        if (session.canceled || pos < RATE / 3 || energy / pos < 0.00000015) return "";
        OfflineStream stream = odiaModel.createStream();
        try {
            stream.acceptWaveform(Arrays.copyOf(samples, pos), RATE);
            odiaModel.decode(stream);
            return odiaModel.getResult(stream).getText().trim();
        } finally {
            stream.release();
        }
    }

    private static void append(StringBuilder text, String json) throws Exception {
        String chunk = new JSONObject(json).optString("text").trim();
        if (!chunk.isEmpty()) {
            if (text.length() != 0) text.append(' ');
            text.append(chunk);
        }
    }

    void stop(boolean cancel) {
        Session session = current;
        if (session == null) return;
        if (cancel) session.canceled = true;
        session.stopped = true;
    }

    void close() {
        stop(true);
        worker.execute(() -> {
            if (englishModel != null) englishModel.close();
            if (odiaModel != null) odiaModel.release();
        });
        worker.shutdown();
    }
}
