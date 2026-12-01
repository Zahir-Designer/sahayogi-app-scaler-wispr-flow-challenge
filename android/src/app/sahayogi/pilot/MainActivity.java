package app.sahayogi.pilot;

import android.Manifest;
import android.app.Activity;
import android.app.AlertDialog;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.res.AssetFileDescriptor;
import android.location.Location;
import android.location.LocationManager;
import android.media.AudioAttributes;
import android.media.MediaPlayer;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.MediaStore;
import android.provider.Settings;
import android.util.Base64;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import org.json.JSONObject;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.File;
import java.nio.file.Files;
import java.util.Collections;
import java.util.HashMap;
import java.util.Map;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

public final class MainActivity extends Activity {
    private static final String ORIGIN = "https://appassets.androidplatform.net";
    private static final int PICK_PHOTO = 53;
    private static final int LOCATION_PERMISSION = 44;
    private static final Map<String, String> ASSET_HEADERS = new HashMap<>();
    static {
        ASSET_HEADERS.put("Content-Security-Policy", "default-src 'self'; object-src 'none'; frame-src 'none'");
        ASSET_HEADERS.put("X-Content-Type-Options", "nosniff");
    }

    private WebView webView;
    private PilotSpeech speech;
    private MediaPlayer player;
    private File replyFile;
    private final ExecutorService remote = Executors.newSingleThreadExecutor();
    private final ExecutorService images = Executors.newSingleThreadExecutor();
    private int photoRun;
    private boolean locationSettingsPrompted;
    private int pendingNearbyRun = -1;
    private String pendingNearbyType;

    @Override public void onCreate(Bundle savedState) {
        super.onCreate(savedState);
        speech = new PilotSpeech(this, this::voiceEvent);
        webView = new WebView(this);
        webView.getSettings().setJavaScriptEnabled(true);
        webView.getSettings().setAllowFileAccess(false);
        webView.getSettings().setAllowContentAccess(false);
        webView.getSettings().setDomStorageEnabled(true);
        webView.getSettings().setSupportMultipleWindows(false);
        if (Build.VERSION.SDK_INT >= 29) webView.setForceDarkAllowed(false);
        if (Build.VERSION.SDK_INT >= 33) webView.getSettings().setAlgorithmicDarkeningAllowed(false);
        webView.addJavascriptInterface(new AppControls(), "SahayogiAndroid");
        webView.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                if (request.isForMainFrame() && ("tel".equals(uri.getScheme()) || "sms".equals(uri.getScheme()) || official(uri))) {
                    String action = "tel".equals(uri.getScheme()) ? Intent.ACTION_DIAL : Intent.ACTION_VIEW;
                    try { startActivity(new Intent(action, uri)); }
                    catch (ActivityNotFoundException ignored) {
                        if ("sms".equals(uri.getScheme())) {
                            try { startActivity(new Intent(Intent.ACTION_SENDTO, uri)); }
                            catch (ActivityNotFoundException ignoredToo) { }
                        }
                    }
                }
                return true;
            }

            @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                Uri url = request.getUrl();
                if (!"https".equals(url.getScheme()) || !"appassets.androidplatform.net".equals(url.getAuthority()) ||
                        !"GET".equals(request.getMethod())) return notFound();
                String path = url.getPath();
                if (path == null) return notFound();
                String type;
                switch (path) {
                    case "/index.html": type = "text/html"; break;
                    case "/styles.css": type = "text/css"; break;
                    case "/app.js":
                    case "/copy.js":
                    case "/assist.js":
                    case "/dialogue.js":
                    case "/interface.js":
                    case "/library.js":
                    case "/odisha-tehsils.js": type = "text/javascript"; break;
                    case "/NotoSansOriya.ttf": type = "font/ttf"; break;
                    default:
                        if (!path.matches("/(?:documents|videos)/[a-z-]+\\.jpg")) return notFound();
                        type = "image/jpeg";
                }
                try {
                    return new WebResourceResponse(type, type.startsWith("text/") ? "utf-8" : null, 200, "OK",
                        ASSET_HEADERS, getAssets().open("web" + path));
                } catch (IOException ignored) {
                    return notFound();
                }
            }
        });
        setContentView(webView);
        webView.loadUrl(ORIGIN + "/index.html");
        ensureLocationEnabled();
    }

    private boolean hasLocationPermission() {
        return checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED
            || checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED;
    }

    private boolean isDeviceLocationEnabled() {
        LocationManager lm = (LocationManager) getSystemService(LOCATION_SERVICE);
        if (lm == null) return false;
        if (Build.VERSION.SDK_INT >= 28) return lm.isLocationEnabled();
        return lm.isProviderEnabled(LocationManager.GPS_PROVIDER)
            || lm.isProviderEnabled(LocationManager.NETWORK_PROVIDER);
    }

    private void ensureLocationEnabled() {
        if (!hasLocationPermission()) {
            requestPermissions(new String[] {
                Manifest.permission.ACCESS_COARSE_LOCATION,
                Manifest.permission.ACCESS_FINE_LOCATION
            }, LOCATION_PERMISSION);
            return;
        }
        if (!isDeviceLocationEnabled() && !locationSettingsPrompted) {
            locationSettingsPrompted = true;
            new AlertDialog.Builder(this)
                .setTitle("Enable Location")
                .setMessage("Sahayogi uses your location to find nearby Odisha Tehsil offices and banks. Please turn on Location.")
                .setPositiveButton("Enable", (d, w) -> {
                    try {
                        startActivity(new Intent(Settings.ACTION_LOCATION_SOURCE_SETTINGS));
                    } catch (ActivityNotFoundException ignored) { }
                })
                .setNegativeButton("Not now", null)
                .show();
        }
    }

    private static boolean official(Uri url) {
        if (!"https".equals(url.getScheme()) || url.getHost() == null) return false;
        switch (url.getHost()) {
            case "edistrict.odisha.gov.in":
            case "bhulekh.ori.nic.in":
            case "odisharevenueservices.nic.in":
            case "odishalandrevenue.nic.in":
            case "igrodisha.gov.in":
            case "www.igrodisha.gov.in":
            case "wa.me":
            case "www.google.com":
            case "maps.google.com":
            case "sbi.co.in":
            case "www.sbi.co.in":
            case "www.rbi.org.in":
            case "rbi.org.in":
            case "rbidocs.rbi.org.in":
            case "investor.sebi.gov.in": return true;
            default: return false;
        }
    }

    private static WebResourceResponse notFound() {
        return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", Collections.emptyMap(), new ByteArrayInputStream(new byte[0]));
    }

    private void voiceEvent(int run, String event, String value) {
        if (webView == null) return;
        webView.evaluateJavascript("window.onSahayogiVoice(" + run + "," + JSONObject.quote(event) + "," +
            JSONObject.quote(value) + ")", null);
    }

    @Override public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] results) {
        super.onRequestPermissionsResult(requestCode, permissions, results);
        if (requestCode == PilotSpeech.MIC_PERMISSION) speech.onPermissionResult(results);
        else if (requestCode == LOCATION_PERMISSION) {
            if (hasLocationPermission()) {
                ensureLocationEnabled();
                int run = pendingNearbyRun >= 0 ? pendingNearbyRun : 0;
                String type = pendingNearbyType != null ? pendingNearbyType : "all";
                pendingNearbyRun = -1;
                pendingNearbyType = null;
                new AppControls().findNearby(run, type);
            } else {
                pendingNearbyRun = -1;
                pendingNearbyType = null;
                if (webView != null) webView.evaluateJavascript("window.onSahayogiNearby(0," + JSONObject.quote("{\"status\":\"no_permission\",\"places\":[]}") + ")", null);
            }
        }
    }

    @Override protected void onPause() {
        if (webView != null) webView.onPause();
        super.onPause();
    }

    @Override protected void onResume() {
        super.onResume();
        if (webView != null) {
            webView.onResume();
            if (hasLocationPermission()) new AppControls().findNearby(0, "all");
        }
    }

    @Override protected void onStop() {
        speech.interrupt();
        stopReply();
        super.onStop();
    }

    @Override protected void onDestroy() {
        speech.close();
        remote.shutdownNow();
        images.shutdown();
        webView.destroy();
        webView = null;
        super.onDestroy();
    }

    private void stopReply() {
        if (player != null) {
            try { if (player.isPlaying()) player.stop(); } catch (IllegalStateException ignored) { }
            player.release();
            player = null;
        }
        if (replyFile != null) {
            replyFile.delete();
            replyFile = null;
        }
    }

    private void preparePlayer(int run) {
        player.setAudioAttributes(new AudioAttributes.Builder()
                .setUsage(AudioAttributes.USAGE_MEDIA)
                .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
                .build());
        player.setOnCompletionListener(done -> { if (done == player) stopReply(); });
        player.setOnErrorListener((failed, what, extra) -> {
            if (failed == player) {
                stopReply();
                voiceEvent(run, "playbackError", "");
            }
            return true;
        });
        player.setOnPreparedListener(ready -> { if (ready == player) ready.start(); });
        player.prepareAsync();
    }

    private void showPhotoResult(int run, String value, String state) {
        if (webView == null) return;
        webView.evaluateJavascript("window.onSahayogiPhoto(" + run + "," + JSONObject.quote(value) + "," + JSONObject.quote(state) + ")", null);
    }

    @Override protected void onActivityResult(int code, int result, Intent data) {
        super.onActivityResult(code, result, data);
        if (code == PilotSpeech.VOICE_ACTIVITY) {
            speech.onActivityResult(result, data);
            return;
        }
        if (code != PICK_PHOTO) return;
        int run = photoRun;
        if (result != RESULT_OK || data == null || data.getData() == null) {
            showPhotoResult(run, "", "cancel");
            return;
        }
        Uri uri = data.getData();
        if (!"content".equals(uri.getScheme())) {
            showPhotoResult(run, "", "ready");
            return;
        }
        showPhotoResult(run, "", "reading");
        images.execute(() -> {
            String value;
            try { value = CertificatePhoto.read(this, uri); }
            catch (Exception | LinkageError failure) { value = ""; }
            String title = value;
            runOnUiThread(() -> showPhotoResult(run, title, "ready"));
        });
    }

    public final class AppControls {
        @JavascriptInterface public void startVoice(int run, String language) {
            String bcp47 = "or".equals(language) ? "or-IN" : "hi".equals(language) ? "hi-IN" : "en-IN";
            runOnUiThread(() -> speech.start(run, bcp47));
        }

        @JavascriptInterface public void stopVoice(int run, boolean cancel) {
            runOnUiThread(() -> speech.stop(run, cancel));
        }

        @JavascriptInterface public void stopReply() {
            runOnUiThread(MainActivity.this::stopReply);
        }

        @JavascriptInterface public void playReply(int run, String reply, String lang, String voice) {
            if (reply == null || !reply.matches("[A-Za-z-]{1,36}")) return;
            String code = "en".equals(lang) ? "en" : "hi".equals(lang) ? "hi" : "or";
            String file = code + "-" + ("male".equals(voice) ? "male" : "female") + "-" + reply;
            runOnUiThread(() -> {
                stopReply();
                try (AssetFileDescriptor clip = getAssets().openFd("voice/" + file + ".m4a")) {
                    player = new MediaPlayer();
                    player.setDataSource(clip.getFileDescriptor(), clip.getStartOffset(), clip.getLength());
                    preparePlayer(run);
                } catch (IOException | IllegalStateException ex) {
                    stopReply();
                    voiceEvent(run, "playbackError", "");
                }
            });
        }

        @JavascriptInterface public void playLiveReply(int run, String encoded) {
            if (encoded == null || encoded.length() > 500_000) return;
            runOnUiThread(() -> {
                stopReply();
                try {
                    replyFile = File.createTempFile("sahayogi-reply-", ".mp3", getCacheDir());
                    Files.write(replyFile.toPath(), Base64.decode(encoded, Base64.DEFAULT));
                    player = new MediaPlayer();
                    player.setDataSource(replyFile.getPath());
                    preparePlayer(run);
                } catch (IOException | RuntimeException ex) {
                    stopReply();
                    voiceEvent(run, "playbackError", "");
                }
            });
        }

        @JavascriptInterface public void pickPhoto(int run) {
            runOnUiThread(() -> {
                photoRun = run;
                Intent pick = Build.VERSION.SDK_INT >= 33
                        ? new Intent(MediaStore.ACTION_PICK_IMAGES).setType("image/*")
                        : new Intent(Intent.ACTION_OPEN_DOCUMENT).setType("image/*").addCategory(Intent.CATEGORY_OPENABLE);
                try {
                    startActivityForResult(pick, PICK_PHOTO);
                } catch (ActivityNotFoundException failure) {
                    Intent fallback = new Intent(Intent.ACTION_GET_CONTENT).setType("image/*").addCategory(Intent.CATEGORY_OPENABLE);
                    try { startActivityForResult(fallback, PICK_PHOTO); }
                    catch (ActivityNotFoundException ignored) { showPhotoResult(run, "", "cancel"); }
                }
            });
        }

        @JavascriptInterface public void checkGuide() {
            remote.execute(() -> {
                boolean result;
                try { result = PilotSpeech.backend("/api/config", null, null).optBoolean("speech"); }
                catch (Exception failure) { result = false; }
                boolean ready = result;
                runOnUiThread(() -> {
                    if (webView != null) webView.evaluateJavascript("window.onSahayogiCloud(" + ready + ")", null);
                });
            });
        }

        @JavascriptInterface public void askGuide(int run, String json) {
            if (json == null || json.length() > 4_000) return;
            remote.execute(() -> {
                String reply;
                try { reply = PilotSpeech.backend("/api/guide", null, json).toString(); }
                catch (Exception failure) { reply = "{}"; }
                String data = reply;
                runOnUiThread(() -> {
                    if (webView != null) webView.evaluateJavascript("window.onSahayogiGuide(" + run + "," + JSONObject.quote(data) + ")", null);
                });
            });
        }

        @JavascriptInterface public void findNearby(int run, String type) {
            remote.execute(() -> {
                JSONObject res = new JSONObject();
                try {
                    res.put("places", new org.json.JSONArray());
                    if (!hasLocationPermission()) {
                        res.put("status", "no_permission");
                        if (run > 0) {
                            pendingNearbyRun = run;
                            pendingNearbyType = type;
                            runOnUiThread(MainActivity.this::ensureLocationEnabled);
                        }
                    } else if (!isDeviceLocationEnabled()) {
                        res.put("status", "gps_off");
                        if (run > 0) runOnUiThread(MainActivity.this::ensureLocationEnabled);
                    } else {
                        LocationManager lm = (LocationManager) getSystemService(LOCATION_SERVICE);
                        Location loc = null;
                        if (lm != null) {
                            loc = lm.getLastKnownLocation(LocationManager.NETWORK_PROVIDER);
                            if (loc == null) loc = lm.getLastKnownLocation(LocationManager.GPS_PROVIDER);
                            if (loc == null) loc = lm.getLastKnownLocation(LocationManager.PASSIVE_PROVIDER);
                            if (loc == null && Build.VERSION.SDK_INT >= 30) {
                                final Location[] fresh = new Location[1];
                                final java.util.concurrent.CountDownLatch latch = new java.util.concurrent.CountDownLatch(1);
                                String prov = lm.isProviderEnabled(LocationManager.NETWORK_PROVIDER) ? LocationManager.NETWORK_PROVIDER : LocationManager.GPS_PROVIDER;
                                try {
                                    lm.getCurrentLocation(prov, null, getMainExecutor(), result -> {
                                        fresh[0] = result;
                                        latch.countDown();
                                    });
                                    latch.await(4, java.util.concurrent.TimeUnit.SECONDS);
                                    loc = fresh[0];
                                } catch (Exception ignored) { }
                            }
                        }
                        if (loc == null) {
                            res.put("status", "no_fix");
                        } else {
                            double lat = loc.getLatitude();
                            double lon = loc.getLongitude();
                            boolean inOdisha = lat >= 17.75 && lat <= 22.60 && lon >= 81.35 && lon <= 87.55;
                            res.put("lat", lat);
                            res.put("lon", lon);
                            res.put("inOdisha", inOdisha);
                            res.put("status", inOdisha ? "inside_odisha" : "outside_odisha");
                            if (inOdisha) {
                                try {
                                    String kind = "tehsil".equals(type) ? "tehsil" : "all".equals(type) ? "all" : "bank";
                                    String q = "/api/nearby?lat=" + lat + "&lon=" + lon + "&type=" + kind;
                                    JSONObject net = PilotSpeech.backend(q, null, null);
                                    if (net.has("places")) res.put("places", net.getJSONArray("places"));
                                } catch (Exception ignored) { }
                            }
                        }
                    }
                } catch (Exception ignored) { }
                String out = res.toString();
                runOnUiThread(() -> {
                    if (webView != null) webView.evaluateJavascript("window.onSahayogiNearby(" + run + "," + JSONObject.quote(out) + ")", null);
                });
            });
        }

        @JavascriptInterface public void minimize() {
            runOnUiThread(() -> moveTaskToBack(true));
        }
    }

    @Override public void onBackPressed() {
        if (webView == null) { super.onBackPressed(); return; }
        webView.evaluateJavascript("typeof window.sahayogiBack === 'function' ? (window.sahayogiBack(), 'ok') : 'exit'", value -> {
            if ("\"exit\"".equals(value)) finish();
        });
    }
}
