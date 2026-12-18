package app.luzdapalavra.biblia;

import android.Manifest;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.graphics.Insets;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.Settings;
import android.view.WindowInsets;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.Toast;

import org.json.JSONException;
import org.json.JSONObject;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.Collections;
import java.util.HashMap;
import java.util.Map;

public final class BibleActivity extends Activity {
    private static final int PAPER = Color.rgb(255, 254, 250);
    private static final String ASSET_HOST = "appassets.androidplatform.net";
    private static final String SITE_PATH = "/assets/biblia/";
    private static final String START_URL = "https://" + ASSET_HOST + SITE_PATH;
    private static final String NOTIFICATION_PATH = SITE_PATH + "ativar-notificacoes";
    private static final String SHARE_PATH = SITE_PATH + "compartilhar/";
    private static final int DAILY_PERMISSION_REQUEST = 23;
    private static final Map<String, String> CONTENT_TYPES = contentTypes();
    private static final String CONTENT_POLICY =
            "default-src 'self'; img-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; "
            + "font-src 'self'; connect-src 'self'; form-action 'none'; object-src 'none'; base-uri 'none'";

    private FrameLayout root;
    private WebView reader;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        root = new FrameLayout(this);
        root.setBackgroundColor(PAPER);
        if (Build.VERSION.SDK_INT >= 35) {
            root.setOnApplyWindowInsetsListener((view, insets) -> {
                int types = WindowInsets.Type.systemBars()
                        | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime();
                Insets padding = insets.getInsets(types);
                view.setPadding(padding.left, padding.top, padding.right, padding.bottom);
                return WindowInsets.CONSUMED;
            });
        }

        reader = new WebView(this);
        reader.setBackgroundColor(PAPER);
        WebSettings settings = reader.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        settings.setSupportMultipleWindows(false);
        settings.setSupportZoom(true);
        settings.setBuiltInZoomControls(true);
        settings.setDisplayZoomControls(false);
        reader.setWebViewClient(new BibleClient());

        root.addView(reader, new FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT));
        setContentView(root);
        root.requestApplyInsets();

        if (state == null || reader.restoreState(state) == null) {
            String destination = notificationUrl(getIntent());
            reader.loadUrl(destination == null ? START_URL : destination);
        }
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        String destination = notificationUrl(intent);
        if (destination != null) reader.loadUrl(destination);
    }

    @Override
    protected void onResume() {
        super.onResume();
        DailyVerseAlarm.refresh(this, false);
        updateNotificationAction();
    }

    @Override
    protected void onSaveInstanceState(Bundle state) {
        reader.saveState(state);
        super.onSaveInstanceState(state);
    }

    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed() {
        reader.evaluateJavascript("(function () {"
                + "var dialog = document.querySelector('dialog[open]');"
                + "if (!dialog || !dialog.open) return false;"
                + "dialog.close(); return true;"
                + "})()", closed -> {
            if (reader != null && !isFinishing() && !"true".equals(closed)) {
                goBackFromReader();
            }
        });
    }

    @SuppressWarnings("deprecation")
    private void goBackFromReader() {
        if (reader.canGoBack()) {
            reader.goBack();
        } else {
            super.onBackPressed();
        }
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] results) {
        super.onRequestPermissionsResult(requestCode, permissions, results);
        if (requestCode != DAILY_PERMISSION_REQUEST) return;
        if (results.length > 0 && results[0] == PackageManager.PERMISSION_GRANTED) {
            activateDailyNotifications();
        } else {
            updateNotificationAction();
        }
    }

    private void handleDailyNotificationAction() {
        boolean configured = DailyVerseAlarm.requested(this);
        boolean allowed = DailyVerseAlarm.systemAllowsNotifications(this);
        DailyVerseAlarm.request(this);
        if (allowed) {
            if (configured) openNotificationSettings(true);
            else activateDailyNotifications();
            return;
        }
        if (Build.VERSION.SDK_INT >= 33
                && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED
                && (!DailyVerseAlarm.prompted(this)
                    || shouldShowRequestPermissionRationale(Manifest.permission.POST_NOTIFICATIONS))) {
            DailyVerseAlarm.markPrompted(this);
            requestPermissions(new String[]{ Manifest.permission.POST_NOTIFICATIONS }, DAILY_PERMISSION_REQUEST);
            return;
        }
        openNotificationSettings(false);
    }

    private void activateDailyNotifications() {
        DailyVerseAlarm.refresh(this, true);
        updateNotificationAction();
        Toast.makeText(this, R.string.daily_notification_enabled, Toast.LENGTH_SHORT).show();
    }

    private void openNotificationSettings(boolean channel) {
        Intent settings;
        if (Build.VERSION.SDK_INT >= 26) {
            settings = new Intent(channel ? Settings.ACTION_CHANNEL_NOTIFICATION_SETTINGS
                    : Settings.ACTION_APP_NOTIFICATION_SETTINGS)
                    .putExtra(Settings.EXTRA_APP_PACKAGE, getPackageName());
            if (channel) settings.putExtra(Settings.EXTRA_CHANNEL_ID, DailyVerseAlarm.CHANNEL);
        } else {
            settings = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
                    Uri.fromParts("package", getPackageName(), null));
        }
        startActivity(settings);
    }

    private void updateNotificationAction() {
        if (reader == null) return;
        boolean enabled = DailyVerseAlarm.requested(this) && DailyVerseAlarm.systemAllowsNotifications(this);
        String label = enabled ? "Gerenciar notificações" : "Ativar notificações";
        reader.evaluateJavascript("(function () { var link = document.getElementById('daily-android-enable');"
                + " if (link) link.textContent = '" + label + "'; })()", null);
    }

    private static String notificationUrl(Intent intent) {
        if (intent == null || !DailyVerseAlarm.OPEN_ACTION.equals(intent.getAction())) return null;
        String passage = intent.getStringExtra(DailyVerseAlarm.EXTRA_PASSAGE);
        long day = intent.getLongExtra(DailyVerseAlarm.EXTRA_DAY, -1);
        if (day < 0 || passage == null || !passage.matches("[0-9]{1,3}(\\.[0-9]{1,3}){3}")) return null;
        return START_URL + "?dia-notificacao=" + day + "#passagem=" + passage;
    }

    private void sharePassage(String platform) {
        reader.evaluateJavascript("sharePayloadForAndroid('" + platform + "')", result -> {
            if (isFinishing() || result == null || "null".equals(result)) return;
            try {
                JSONObject payload = new JSONObject(result);
                Intent share = new Intent(Intent.ACTION_SEND).putExtra(Intent.EXTRA_SUBJECT, payload.getString("title"));
                if ("whatsapp".equals(platform)) {
                    share.setType("text/plain").putExtra(Intent.EXTRA_TEXT, payload.getString("message"));
                    startShare(share, "com.whatsapp", "com.whatsapp.w4b");
                } else {
                    Uri image = VerseShareProvider.createCard(this, payload.getString("card"));
                    share.setType("image/png").putExtra(Intent.EXTRA_STREAM, image);
                    share.setClipData(ClipData.newUri(getContentResolver(), payload.getString("title"), image));
                    share.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                    if ("instagram".equals(platform)) {
                        startShare(share, "com.instagram.android");
                    } else {
                        startShare(share, "com.facebook.katana", "com.facebook.lite");
                    }
                }
            } catch (IOException | JSONException | IllegalArgumentException | ActivityNotFoundException error) {
                Toast.makeText(this, R.string.share_passage_unavailable, Toast.LENGTH_SHORT).show();
            }
        });
    }

    private void startShare(Intent share, String... packages) {
        for (String appPackage : packages) {
            try {
                startActivity(new Intent(share).setPackage(appPackage));
                return;
            } catch (ActivityNotFoundException unavailable) {
                // Try the next edition of the app or the Android sharing menu.
            }
        }
        startActivity(Intent.createChooser(share, getString(R.string.share_passage_title)));
    }

    @Override
    protected void onDestroy() {
        if (reader != null) {
            root.removeView(reader);
            reader.destroy();
            reader = null;
        }
        super.onDestroy();
    }

    private final class BibleClient extends WebViewClient {
        @Override
        public void onPageFinished(WebView view, String url) {
            if (isPackagedUrl(Uri.parse(url))) updateNotificationAction();
        }

        @Override
        public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
            Uri url = request.getUrl();
            if (!isPackagedUrl(url) || !"GET".equals(request.getMethod())) {
                return errorResponse(403, "Forbidden");
            }
            String path = url.getPath().substring(SITE_PATH.length());
            if (path.isEmpty()) path = "index.html";
            if (!isAssetPath(path)) return errorResponse(404, "Not Found");

            String extension = path.substring(path.lastIndexOf('.') + 1);
            String type = CONTENT_TYPES.get(extension);
            if (type == null) return errorResponse(404, "Not Found");

            try {
                InputStream body = getAssets().open("biblia/" + path);
                String encoding = type.startsWith("image/") || type.startsWith("font/") ? null : "UTF-8";
                Map<String, String> headers = new HashMap<>();
                headers.put("Cache-Control", "no-store");
                headers.put("X-Content-Type-Options", "nosniff");
                if ("text/html".equals(type)) headers.put("Content-Security-Policy", CONTENT_POLICY);
                return new WebResourceResponse(type, encoding, 200, "OK", headers, body);
            } catch (IOException missingAsset) {
                return errorResponse(404, "Not Found");
            }
        }

        @Override
        public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
            Uri url = request.getUrl();
            if (isPackagedUrl(url)) {
                String path = url.getPath();
                boolean tapped = request.isForMainFrame() && request.hasGesture();
                if (NOTIFICATION_PATH.equals(path)) {
                    if (tapped) handleDailyNotificationAction();
                    return true;
                }
                if (path.startsWith(SHARE_PATH)) {
                    String platform = path.substring(SHARE_PATH.length());
                    if (tapped && ("whatsapp".equals(platform) || "instagram".equals(platform)
                            || "facebook".equals(platform))) sharePassage(platform);
                    return true;
                }
                return false;
            }
            if (request.isForMainFrame() && request.hasGesture() && "https".equals(url.getScheme())) {
                try {
                    Intent intent = new Intent(Intent.ACTION_VIEW, url);
                    intent.addCategory(Intent.CATEGORY_BROWSABLE);
                    startActivity(intent);
                } catch (ActivityNotFoundException unavailable) {
                    Toast.makeText(BibleActivity.this, R.string.browser_unavailable, Toast.LENGTH_SHORT).show();
                }
            }
            return true;
        }
    }

    private static boolean isPackagedUrl(Uri url) {
        String path = url.getPath();
        return "https".equals(url.getScheme())
                && ASSET_HOST.equals(url.getEncodedAuthority())
                && path != null && path.startsWith(SITE_PATH);
    }

    private static boolean isAssetPath(String path) {
        if (!path.matches("[A-Za-z0-9._/-]+")) return false;
        for (String segment : path.split("/", -1)) {
            if (segment.isEmpty() || ".".equals(segment) || "..".equals(segment)) return false;
        }
        return true;
    }

    private static WebResourceResponse errorResponse(int code, String message) {
        return new WebResourceResponse("text/plain", "UTF-8", code, message, Collections.emptyMap(),
                new ByteArrayInputStream(message.getBytes(StandardCharsets.UTF_8)));
    }

    private static Map<String, String> contentTypes() {
        Map<String, String> types = new HashMap<>();
        types.put("html", "text/html");
        types.put("css", "text/css");
        types.put("js", "text/javascript");
        types.put("json", "application/json");
        types.put("png", "image/png");
        types.put("woff2", "font/woff2");
        types.put("txt", "text/plain");
        return Collections.unmodifiableMap(types);
    }
}
