package in.sarathi.studio;

import android.content.Context;
import android.os.Handler;
import android.os.Looper;
import android.util.Log;
import android.view.ViewGroup;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import org.json.JSONObject;

/** Runs one background task from background.js inside an invisible WebView (BOOT.task tells the SDK what to run). */
final class BgRunner {
    private static final String TAG = "SarathiBg";
    private static final long TIMEOUT_MS = 120000L;
    private static boolean running = false;

    interface Callback {
        void done(boolean ok, String error);
    }

    private BgRunner() {}

    static void run(final Context ctx, final String name, final String reason, final Callback cb) {
        final Handler main = new Handler(Looper.getMainLooper());
        main.post(new Runnable() {
            @Override
            public void run() {
                if (running) {
                    cb.done(false, "Another background task is still running");
                    return;
                }
                running = true;
                start(ctx.getApplicationContext(), name, reason, cb, main);
            }
        });
    }

    private static void start(final Context ctx, final String name, final String reason, final Callback cb, final Handler main) {
        final boolean[] finished = {false};
        final WebView[] wvRef = {null};
        final Runnable[] timeoutRef = new Runnable[1];
        final Runnable finish = new Runnable() {
            @Override
            public void run() {
                if (finished[0]) return;
                finished[0] = true;
                running = false;
                try {
                    main.removeCallbacks(timeoutRef[0]);
                } catch (Exception ignored) {
                }
                WebView wv = wvRef[0];
                wvRef[0] = null;
                if (wv != null) {
                    try {
                        wv.stopLoading();
                        wv.destroy();
                    } catch (Exception ignored) {
                    }
                }
                MainActivity.onBgFinished();
            }
        };
        try {
            final long runId = System.currentTimeMillis();
            JSONObject task = new JSONObject();
            task.put("name", name);
            task.put("reason", reason == null ? "job" : reason);
            task.put("runId", runId);
            task.put("data", JSONObject.NULL);

            final WebView wv = new WebView(ctx);
            wvRef[0] = wv;
            WebSettings s = wv.getSettings();
            s.setJavaScriptEnabled(true);
            s.setDomStorageEnabled(true);
            s.setAllowFileAccess(false);
            s.setAllowContentAccess(false);
            s.setUserAgentString(s.getUserAgentString() + " SarathiStudio/1.0 Bg");

            final NativeBridge bridge = new NativeBridge(ctx, wv, null, true, task);
            wv.addJavascriptInterface(bridge, "SarathiNative");
            wv.setWebViewClient(new WebViewClient() {
                @Override
                public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                    try {
                        WebResourceResponse r = AssetServer.intercept(ctx, request.getUrl());
                        if (r != null) return r;
                    } catch (Exception ignored) {
                    }
                    return super.shouldInterceptRequest(view, request);
                }
            });

            bridge.setBgListener(new NativeBridge.BgListener() {
                @Override
                public void onBgDone(final boolean ok, final String error) {
                    if (finished[0]) return;
                    finished[0] = true;
                    running = false;
                    try {
                        main.removeCallbacks(timeoutRef[0]);
                    } catch (Exception ignored) {
                    }
                    Log.i(TAG, "task " + name + " finished ok=" + ok + (error == null || error.isEmpty() ? "" : " err=" + error));
                    try {
                        BgScheduler.onTaskFinished(ctx, name, ok);
                    } catch (Exception ignored) {
                    }
                    WebView v = wvRef[0];
                    wvRef[0] = null;
                    if (v != null) {
                        try {
                            v.stopLoading();
                            v.destroy();
                        } catch (Exception ignored) {
                        }
                    }
                    MainActivity.onBgFinished();
                    cb.done(ok, error);
                }
            });

            timeoutRef[0] = new Runnable() {
                @Override
                public void run() {
                    if (finished[0]) return;
                    finished[0] = true;
                    running = false;
                    Log.w(TAG, "task " + name + " timed out");
                    try {
                        BgScheduler.onTaskFinished(ctx, name, false);
                    } catch (Exception ignored) {
                    }
                    WebView v = wvRef[0];
                    wvRef[0] = null;
                    if (v != null) {
                        try {
                            v.stopLoading();
                            v.destroy();
                        } catch (Exception ignored) {
                        }
                    }
                    MainActivity.onBgFinished();
                    cb.done(false, "timeout");
                }
            };
            main.postDelayed(timeoutRef[0], TIMEOUT_MS);

            wv.loadUrl(AssetServer.BASE + "bg.html");
        } catch (Exception e) {
            Log.w(TAG, "bg runner failed", e);
            if (!finished[0]) {
                finished[0] = true;
                running = false;
                try {
                    BgScheduler.onTaskFinished(ctx, name, false);
                } catch (Exception ignored) {
                }
                cb.done(false, e.getMessage() == null ? "failed to start" : e.getMessage());
            }
        }
    }
}
