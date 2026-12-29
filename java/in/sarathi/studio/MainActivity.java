package in.sarathi.studio;

import android.app.Activity;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.pm.PackageManager;
import android.content.res.Configuration;
import android.graphics.Color;
import android.net.ConnectivityManager;
import android.net.Network;
import android.net.NetworkCapabilities;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.util.Log;
import android.view.View;
import android.view.ViewGroup;
import android.view.Window;
import android.webkit.ConsoleMessage;
import android.webkit.ValueCallback;
import android.webkit.WebView.WebViewTransport;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;

import org.json.JSONObject;

import java.lang.ref.WeakReference;

/** Single-screen host: a WebView running the bundled Sarathi Studio web app on a virtual https origin. */
public class MainActivity extends Activity {
    private static final String TAG = "SarathiMain";
    static final int REQ_PICK = 4101;
    private static final int REQ_NOTIF = 4102;
    private static final int BRAND_TEAL = 0xFF0B5E57;

    private static WeakReference<MainActivity> current;

    private WebView webView;
    private BrowserView browser;
    private NativeBridge bridge;
    private ConnectivityManager.NetworkCallback netCallback;
    private boolean receiversOn = false;

    private final BroadcastReceiver batteryReceiver = new BroadcastReceiver() {
        @Override
        public void onReceive(Context context, Intent intent) {
            emitBattery();
        }
    };

    static void onBgFinished() {
        MainActivity a = current == null ? null : current.get();
        if (a != null) a.syncFromBackground();
    }

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        current = new WeakReference<>(this);
        applySystemBars(ThemeKit.isDark(this));

        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(ThemeKit.isDark(this) ? 0xFF141218 : 0xFFFEF7FF);
        webView = new WebView(this);
        webView.setBackgroundColor(ThemeKit.isDark(this) ? 0xFF141218 : 0xFFFEF7FF);
        root.addView(webView, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        setContentView(root);

        WebSettings s = webView.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setSupportZoom(false);
        s.setBuiltInZoomControls(false);
        s.setDisplayZoomControls(false);
        s.setJavaScriptCanOpenWindowsAutomatically(false);
        s.setUserAgentString(s.getUserAgentString() + " SarathiStudio/1.0");

        browser = new BrowserView(this, root);
        bridge = new NativeBridge(this, webView, this, false, null);
        webView.addJavascriptInterface(bridge, "SarathiNative");
        webView.addJavascriptInterface(browser.new Bridge(), "SarathiBrowser");

        webView.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onConsoleMessage(ConsoleMessage m) {
                try {
                    Log.d("SarathiWeb", m.message() + " @" + m.lineNumber() + " " + m.sourceId());
                } catch (Exception ignored) {
                }
                return true;
            }

            @Override
            public boolean onCreateWindow(WebView view, boolean isDialog, boolean isUserGesture, android.os.Message resultMsg) {
                try {
                    final WebView popup = new WebView(MainActivity.this);
                    popup.setWebViewClient(new WebViewClient() {
                        @Override
                        public boolean shouldOverrideUrlLoading(WebView w, WebResourceRequest req) {
                            if (browser != null && req.getUrl() != null) browser.open(req.getUrl().toString());
                            popup.destroy();
                            return true;
                        }
                    });
                    WebViewTransport transport = (WebViewTransport) resultMsg.obj;
                    transport.setWebView(popup);
                    resultMsg.sendToTarget();
                    return true;
                } catch (Exception ignored) {
                    return false;
                }
            }
        });
        webView.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                try {
                    WebResourceResponse r = AssetServer.intercept(MainActivity.this, request.getUrl());
                    if (r != null) return r;
                } catch (Exception e) {
                    Log.w(TAG, "intercept failed", e);
                }
                return super.shouldInterceptRequest(view, request);
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri u = request.getUrl();
                if (u == null) return false;
                if (AssetServer.HOST.equals(u.getHost())) return false;
                String scheme = u.getScheme() == null ? "" : u.getScheme().toLowerCase(java.util.Locale.US);
                if (("http".equals(scheme) || "https".equals(scheme)) && browser != null) {
                    browser.open(u.toString());
                    return true;
                }
                try {
                    Intent i = new Intent(Intent.ACTION_VIEW, u);
                    startActivity(i);
                } catch (Exception ignored) {
                }
                return true;
            }
        });

        if (savedInstanceState == null) {
            webView.loadUrl(AssetServer.BASE + "index.html");
        } else {
            webView.loadUrl(AssetServer.BASE + "index.html");
        }
        requestNotifPermission();
    }

    private void requestNotifPermission() {
        if (Build.VERSION.SDK_INT >= 33) {
            if (checkSelfPermission("android.permission.POST_NOTIFICATIONS") != PackageManager.PERMISSION_GRANTED) {
                try {
                    requestPermissions(new String[] {"android.permission.POST_NOTIFICATIONS"}, REQ_NOTIF);
                } catch (Exception ignored) {
                }
            }
        }
    }

    // ------------------------------------------------------------------ system bars / theme

    private void applySystemBars(boolean dark) {
        try {
            Window w = getWindow();
            w.setStatusBarColor(BRAND_TEAL);
            w.setNavigationBarColor(dark ? 0xFF141218 : 0xFFFEF7FF);
            int flags = w.getDecorView().getSystemUiVisibility();
            if (dark) flags &= ~View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
            else flags |= View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
            w.getDecorView().setSystemUiVisibility(flags);
        } catch (Exception ignored) {
        }
    }

    void setStatusBarColor(String hex) {
        try {
            int color = BRAND_TEAL;
            if (hex != null && !hex.isEmpty()) {
                try {
                    color = Color.parseColor(hex);
                } catch (Exception ignored) {
                }
            }
            getWindow().setStatusBarColor(color);
        } catch (Exception ignored) {
        }
    }

    @Override
    public void onConfigurationChanged(Configuration newConfig) {
        super.onConfigurationChanged(newConfig);
        boolean dark = ThemeKit.isDark(this);
        applySystemBars(dark);
        if (webView != null) {
            webView.setBackgroundColor(dark ? 0xFF141218 : 0xFFFEF7FF);
        }
        emitEvent("theme", ThemeKit.theme(this));
    }

    void setStatusBarColor(int color) {
        setStatusBarColor(String.format("#%06X", 0xFFFFFF & color));
    }

    void haptic(int effect) {
        if (webView == null) return;
        try {
            webView.performHapticFeedback(effect);
        } catch (Exception ignored) {
        }
    }

    // ------------------------------------------------------------------ events to page

    private void emitRaw(final String js) {
        if (webView == null) return;
        webView.post(new Runnable() {
            @Override
            public void run() {
                try {
                    if (webView != null) webView.evaluateJavascript(js, null);
                } catch (Exception ignored) {
                }
            }
        });
    }

    private void emitEvent(String ev, Object data) {
        String payload = data == null ? "null" : (data instanceof String ? JSONObject.quote((String) data) : String.valueOf(data));
        emitRaw("(function(){try{if(window.__AG)window.__AG.emit(" + JSONObject.quote(ev) + "," + payload + ");}catch(e){}})()");
    }

    private void emitLifecycle(String phase) {
        emitRaw("(function(){try{if(window.__AG)window.__AG.emit('lifecycle'," + JSONObject.quote(phase) + ");}catch(e){}})()");
    }

    private void emitBattery() {
        if (bridge == null) return;
        try {
            JSONObject st = bridge.deviceStatus();
            emitEvent("battery", st.optJSONObject("battery"));
        } catch (Exception ignored) {
        }
    }

    private void emitNetwork() {
        if (bridge == null) return;
        try {
            JSONObject st = bridge.deviceStatus();
            emitEvent("network", st.optJSONObject("network"));
        } catch (Exception ignored) {
        }
    }

    void emitBrowserState(JSONObject state) {
        emitEvent("browser", state);
    }

    void syncFromBackground() {
        if (webView == null) return;
        final JSONObject diff = StorageStore.takePageDiff();
        if (diff == null) return;
        emitRaw("(function(){try{if(window.__AG)window.__AG.emit('kv'," + diff.toString() + ");}catch(e){}})()");
    }

    // ------------------------------------------------------------------ lifecycle

    private void registerReceivers() {
        if (receiversOn) return;
        receiversOn = true;
        try {
            IntentFilter f = new IntentFilter();
            f.addAction(Intent.ACTION_BATTERY_CHANGED);
            f.addAction(Intent.ACTION_BATTERY_LOW);
            f.addAction(Intent.ACTION_BATTERY_OKAY);
            f.addAction(Intent.ACTION_POWER_CONNECTED);
            f.addAction(Intent.ACTION_POWER_DISCONNECTED);
            registerReceiver(batteryReceiver, f);
        } catch (Exception ignored) {
        }
        try {
            ConnectivityManager cm = (ConnectivityManager) getSystemService(Context.CONNECTIVITY_SERVICE);
            if (cm != null) {
                netCallback = new ConnectivityManager.NetworkCallback() {
                    @Override
                    public void onAvailable(Network network) {
                        emitNetwork();
                    }

                    @Override
                    public void onLost(Network network) {
                        emitNetwork();
                    }

                    @Override
                    public void onCapabilitiesChanged(Network network, NetworkCapabilities caps) {
                        emitNetwork();
                    }
                };
                cm.registerDefaultNetworkCallback(netCallback);
            }
        } catch (Exception ignored) {
        }
    }

    private void unregisterReceivers() {
        if (!receiversOn) return;
        receiversOn = false;
        try {
            unregisterReceiver(batteryReceiver);
        } catch (Exception ignored) {
        }
        try {
            ConnectivityManager cm = (ConnectivityManager) getSystemService(Context.CONNECTIVITY_SERVICE);
            if (cm != null && netCallback != null) cm.unregisterNetworkCallback(netCallback);
        } catch (Exception ignored) {
        }
        netCallback = null;
    }

    @Override
    protected void onResume() {
        super.onResume();
        current = new WeakReference<>(this);
        registerReceivers();
        syncFromBackground();
        emitLifecycle("resume");
    }

    @Override
    protected void onPause() {
        emitLifecycle("pause");
        unregisterReceivers();
        super.onPause();
    }

    @Override
    protected void onDestroy() {
        try {
            if (bridge != null) bridge.setBgListener(null);
        } catch (Exception ignored) {
        }
        if (browser != null) {
            try {
                browser.destroy();
            } catch (Exception ignored) {
            }
            browser = null;
        }
        if (webView != null) {
            try {
                webView.stopLoading();
                webView.destroy();
            } catch (Exception ignored) {
            }
            webView = null;
        }
        if (current != null && current.get() == this) current = null;
        super.onDestroy();
    }

    void reloadApp() {
        if (webView == null) return;
        webView.loadUrl(AssetServer.BASE + "index.html");
    }

    // ------------------------------------------------------------------ back / results

    @Override
    public void onBackPressed() {
        if (browser != null && browser.handleBack()) return;
        if (webView == null) {
            super.onBackPressed();
            return;
        }
        webView.evaluateJavascript("(function(){try{return !!(window.__AG && window.__AG._back());}catch(e){return false;}})()", new ValueCallback<String>() {
            @Override
            public void onReceiveValue(String value) {
                if (!"true".equals(value)) {
                    moveTaskToBack(true);
                }
            }
        });
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode == REQ_PICK && bridge != null) {
            bridge.onPickResult(resultCode, data);
        }
    }
}
