package in.sarathi.studio;

import android.app.Activity;
import android.app.AlertDialog;
import android.app.DownloadManager;
import android.content.Context;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Environment;
import android.text.InputType;
import android.view.Gravity;
import android.view.KeyEvent;
import android.view.View;
import android.view.ViewGroup;
import android.view.inputmethod.EditorInfo;
import android.view.inputmethod.InputMethodManager;
import android.webkit.ConsoleMessage;
import android.webkit.JsPromptResult;
import android.webkit.JsResult;
import android.webkit.URLUtil;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.EditText;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.ProgressBar;
import android.widget.TextView;
import android.widget.Toast;

import org.json.JSONObject;

/** Built-in browser overlay: real WebView with toolbar, history, bookmarks and download support. */
final class BrowserView {
    private static final int TOOL_BG = 0xFF0B5E57;
    private static final int BAR_TEXT = 0xFFFFFFFF;

    private final Activity act;
    private final LinearLayout overlay;
    private final WebView view;
    private final EditText urlField;
    private final TextView btnBack;
    private final TextView btnFwd;
    private final ProgressBar progress;

    private volatile boolean isOpen = false;
    private volatile String currentUrl = "";
    private volatile String currentTitle = "";
    private volatile boolean loading = false;
    private volatile boolean canBack = false;
    private volatile boolean canFwd = false;

    BrowserView(final Activity act, FrameLayout root) {
        this.act = act;
        boolean dark = ThemeKit.isDark(act);
        int bg = dark ? 0xFF141218 : 0xFFFEF7FF;
        int fg = dark ? 0xFFE6E0E9 : 0xFF1E2328;

        overlay = new LinearLayout(act);
        overlay.setOrientation(LinearLayout.VERTICAL);
        overlay.setBackgroundColor(bg);
        overlay.setClickable(true);
        overlay.setVisibility(View.GONE);
        root.addView(overlay, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));

        LinearLayout bar = new LinearLayout(act);
        bar.setOrientation(LinearLayout.HORIZONTAL);
        bar.setGravity(Gravity.CENTER_VERTICAL);
        bar.setBackgroundColor(TOOL_BG);
        bar.setPadding(dp(4), dp(4), dp(4), dp(4));
        overlay.addView(bar, new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));

        btnBack = btn(act, "←", "Back");
        btnFwd = btn(act, "→", "Forward");
        final TextView btnReload = btn(act, "↻", "Reload");
        final TextView btnHome = btn(act, "⌂", "Home");
        final TextView btnClose = btn(act, "✕", "Close browser");

        urlField = new EditText(act);
        urlField.setSingleLine(true);
        urlField.setHint("https://...");
        urlField.setHintTextColor(0x99FFFFFF);
        urlField.setTextColor(BAR_TEXT);
        urlField.setBackgroundColor(0x33FFFFFF);
        urlField.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_URI);
        urlField.setImeOptions(EditorInfo.IME_ACTION_GO);
        urlField.setTextSize(14);
        urlField.setPadding(dp(10), dp(6), dp(10), dp(6));
        urlField.setOnEditorActionListener((v, actionId, event) -> {
            if (actionId == EditorInfo.IME_ACTION_GO
                    || (event != null && event.getKeyCode() == KeyEvent.KEYCODE_ENTER)) {
                open(urlField.getText().toString());
                hideKeyboard();
                return true;
            }
            return false;
        });
        LinearLayout.LayoutParams urlLp = new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f);
        urlLp.setMargins(dp(2), 0, dp(2), 0);

        bar.addView(btnBack);
        bar.addView(btnFwd);
        bar.addView(btnReload);
        bar.addView(btnHome);
        bar.addView(urlField, urlLp);
        bar.addView(btnClose);

        progress = new ProgressBar(act, null, android.R.attr.progressBarStyleHorizontal);
        progress.setMax(100);
        overlay.addView(progress, new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, dp(3)));

        view = new WebView(act);
        view.setBackgroundColor(bg);
        overlay.addView(view, new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f));

        btnBack.setOnClickListener(v -> {
            if (view.canGoBack()) view.goBack();
        });
        btnFwd.setOnClickListener(v -> {
            if (view.canGoForward()) view.goForward();
        });
        btnReload.setOnClickListener(v -> {
            if (currentUrl == null || currentUrl.isEmpty()) showHome();
            else view.reload();
        });
        btnHome.setOnClickListener(v -> showHome());
        btnClose.setOnClickListener(v -> close());

        WebSettings s = view.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setJavaScriptCanOpenWindowsAutomatically(true);
        s.setSupportZoom(true);
        s.setBuiltInZoomControls(true);
        s.setDisplayZoomControls(false);
        s.setLoadWithOverviewMode(false);
        s.setUseWideViewPort(true);

        view.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView w, WebResourceRequest req) {
                Uri u = req.getUrl();
                if (u == null) return true;
                String scheme = u.getScheme() == null ? "" : u.getScheme().toLowerCase(java.util.Locale.US);
                if (scheme.equals("http") || scheme.equals("https")) {
                    updateUrlField(u.toString());
                    return false;
                }
                if (scheme.equals("tel") || scheme.equals("mailto") || scheme.equals("market") || scheme.equals("intent")) {
                    try {
                        act.startActivity(new Intent(Intent.ACTION_VIEW, u));
                    } catch (Exception ignored) {
                    }
                    return true;
                }
                return true;
            }

            @Override
            public void onPageStarted(WebView w, String url, android.graphics.Bitmap favicon) {
                loading = true;
                canBack = w.canGoBack();
                canFwd = w.canGoForward();
                updateUrlField(url);
                updateNavButtons();
                emitState();
            }

            @Override
            public void onPageFinished(WebView w, String url) {
                loading = false;
                currentUrl = url == null ? "" : url;
                currentTitle = w.getTitle() == null ? currentUrl : w.getTitle();
                canBack = w.canGoBack();
                canFwd = w.canGoForward();
                updateUrlField(currentUrl);
                updateNavButtons();
                progress.setVisibility(View.GONE);
                emitState();
            }

            @Override
            public void onReceivedError(WebView w, WebResourceRequest req, WebResourceError err) {
                if (req != null && req.isForMainFrame()) {
                    String target = req.getUrl() == null ? "" : req.getUrl().toString();
                    String msg = err == null ? "" : String.valueOf(err.getDescription());
                    view.loadDataWithBaseURL("https://sarathi.browser/error",
                            errorPage(target, msg), "text/html", "UTF-8", null);
                }
            }
        });

        view.setWebChromeClient(new WebChromeClient() {
            @Override
            public void onProgressChanged(WebView w, int newProgress) {
                progress.setVisibility(newProgress >= 100 ? View.GONE : View.VISIBLE);
                progress.setProgress(newProgress);
            }

            @Override
            public void onReceivedTitle(WebView w, String title) {
                currentTitle = title == null ? "" : title;
                emitState();
            }

            @Override
            public boolean onJsAlert(WebView w, String url, String message, JsResult result) {
                try {
                    new AlertDialog.Builder(act)
                            .setTitle("Sarathi Browser")
                            .setMessage(message)
                            .setPositiveButton(android.R.string.ok, (d, which) -> result.confirm())
                            .setOnCancelListener(d -> result.cancel())
                            .show();
                    return true;
                } catch (Exception e) {
                    return false;
                }
            }

            @Override
            public boolean onJsConfirm(WebView w, String url, String message, JsResult result) {
                try {
                    new AlertDialog.Builder(act)
                            .setTitle("Sarathi Browser")
                            .setMessage(message)
                            .setPositiveButton(android.R.string.ok, (d, which) -> result.confirm())
                            .setNegativeButton(android.R.string.cancel, (d, which) -> result.cancel())
                            .setOnCancelListener(d -> result.cancel())
                            .show();
                    return true;
                } catch (Exception e) {
                    return false;
                }
            }

            @Override
            public boolean onJsPrompt(WebView w, String url, String message, String defaultValue, JsPromptResult result) {
                try {
                    final EditText input = new EditText(act);
                    input.setText(defaultValue == null ? "" : defaultValue);
                    input.setTextColor(fg);
                    new AlertDialog.Builder(act)
                            .setTitle("Sarathi Browser")
                            .setMessage(message)
                            .setView(input)
                            .setPositiveButton(android.R.string.ok, (d, which) -> result.confirm(input.getText().toString()))
                            .setNegativeButton(android.R.string.cancel, (d, which) -> result.cancel())
                            .setOnCancelListener(d -> result.cancel())
                            .show();
                    return true;
                } catch (Exception e) {
                    return false;
                }
            }

            @Override
            public boolean onConsoleMessage(ConsoleMessage m) {
                return true;
            }
        });

        view.setDownloadListener((url, userAgent, contentDisposition, mimetype, contentLength) -> {
            try {
                DownloadManager.Request req = new DownloadManager.Request(Uri.parse(url));
                req.setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED);
                req.setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS,
                        URLUtil.guessFileName(url, contentDisposition, mimetype));
                DownloadManager dm = (DownloadManager) act.getSystemService(Context.DOWNLOAD_SERVICE);
                if (dm != null) {
                    dm.enqueue(req);
                    Toast.makeText(act, "Download started → Downloads", Toast.LENGTH_SHORT).show();
                }
            } catch (Exception e) {
                Toast.makeText(act, "Download failed", Toast.LENGTH_SHORT).show();
            }
        });
    }

    private static TextView btn(Activity act, String label, String desc) {
        TextView t = new TextView(act);
        t.setText(label);
        t.setContentDescription(desc);
        t.setTextColor(BAR_TEXT);
        t.setTextSize(17);
        t.setGravity(Gravity.CENTER);
        t.setPadding(dp(9), dp(6), dp(9), dp(6));
        t.setClickable(true);
        return t;
    }

    private static int dp(int v) {
        return (int) (v * 0.75f + 0.5f);
    }

    private void updateUrlField(String url) {
        try {
            urlField.setText(url == null ? "" : url);
            urlField.setSelection(urlField.getText().length());
        } catch (Exception ignored) {
        }
    }

    private void updateNavButtons() {
        btnBack.setEnabled(view.canGoBack());
        btnBack.setAlpha(view.canGoBack() ? 1f : 0.4f);
        btnFwd.setEnabled(view.canGoForward());
        btnFwd.setAlpha(view.canGoForward() ? 1f : 0.4f);
    }

    private void hideKeyboard() {
        try {
            InputMethodManager imm = (InputMethodManager) act.getSystemService(Context.INPUT_METHOD_SERVICE);
            if (imm != null) imm.hideSoftInputFromWindow(urlField.getWindowToken(), 0);
        } catch (Exception ignored) {
        }
    }

    private static String normalizeUrl(String raw) {
        String s = raw == null ? "" : raw.trim();
        if (s.isEmpty()) return "";
        if (!s.matches("(?i)^[a-z][a-z0-9+.-]*:.*")) s = "https://" + s;
        return s;
    }

    void open(String raw) {
        final String url = normalizeUrl(raw);
        act.runOnUiThread(() -> {
            overlay.setVisibility(View.VISIBLE);
            isOpen = true;
            hideKeyboard();
            if (url.isEmpty()) {
                showHome();
            } else {
                updateUrlField(url);
                view.loadUrl(url);
            }
            emitState();
        });
    }

    void showHome() {
        act.runOnUiThread(() -> {
            view.loadDataWithBaseURL("https://sarathi.browser/home", homePage(), "text/html", "UTF-8", null);
            updateUrlField("");
            emitState();
        });
    }

    void close() {
        act.runOnUiThread(() -> {
            isOpen = false;
            loading = false;
            overlay.setVisibility(View.GONE);
            hideKeyboard();
            emitState();
        });
    }

    boolean handleBack() {
        if (!isOpen) return false;
        if (view.canGoBack()) {
            view.goBack();
            return true;
        }
        close();
        return true;
    }

    void destroy() {
        isOpen = false;
        try {
            view.stopLoading();
            view.destroy();
        } catch (Exception ignored) {
        }
    }

    JSONObject state() {
        JSONObject o = new JSONObject();
        try {
            o.put("open", isOpen);
            o.put("url", currentUrl);
            o.put("title", currentTitle);
            o.put("loading", loading);
            o.put("canGoBack", canBack);
            o.put("canGoForward", canFwd);
        } catch (Exception ignored) {
        }
        return o;
    }

    String stateJson() {
        return state().toString();
    }

    private void emitState() {
        try {
            ((MainActivity) act).emitBrowserState(state());
        } catch (Exception ignored) {
        }
    }

    private static String esc(String s) {
        return s == null ? "" : s.replace("&", "&amp;").replace("<", "&lt;")
                .replace(">", "&gt;").replace("\"", "&quot;");
    }

    private static String homePage() {
        String[][] links = {
            {"🧠", "Ollama", "https://ollama.com"},
            {"📖", "Ollama Docs", "https://docs.ollama.com"},
            {" 📱", "Termux (Play Store)", "https://play.google.com/store/search?q=Termux&c=apps"},
            {"📲", "PocketPal AI", "https://play.google.com/store/search?q=PocketPal%20AI&c=apps"},
            {"🔍", "Google", "https://www.google.com"},
            {"▶️", "YouTube", "https://www.youtube.com"},
            {"🐙", "GitHub", "https://github.com"},
            {"✨", "ChatGPT", "https://chatgpt.com"},
            {"🤖", "Gemini", "https://gemini.google.com"},
            {"📚", "Wikipedia", "https://en.wikipedia.org"},
        };
        StringBuilder cards = new StringBuilder();
        for (String[] l : links) {
            cards.append("<a class='c' href='").append(l[2]).append("'><span class='i'>")
                    .append(l[0].trim()).append("</span><span>").append(esc(l[1])).append("</span></a>");
        }
        return "<!doctype html><html><head><meta charset='utf-8'>"
                + "<meta name='viewport' content='width=device-width,initial-scale=1'>"
                + "<title>Sarathi Browser</title><style>"
                + "*{box-sizing:border-box}body{margin:0;padding:20px 16px;font-family:system-ui,-apple-system,Roboto,sans-serif;"
                + "background:#FEF7FF;color:#1E2328}@media(prefers-color-scheme:dark){body{background:#141218;color:#E6E0E9}}"
                + "h1{font-size:22px;margin:6px 0 2px;color:#0B5E57}@media(prefers-color-scheme:dark){h1{color:#5EEAD4}}"
                + "p{font-size:13px;opacity:.7;margin:0 0 18px}.g{display:grid;grid-template-columns:repeat(2,1fr);gap:10px}"
                + ".c{display:flex;align-items:center;gap:10px;padding:14px 12px;border-radius:14px;text-decoration:none;"
                + "color:inherit;background:#fff;border:1px solid #E7E0EA;font-size:13.5px;font-weight:600}"
                + "@media(prefers-color-scheme:dark){.c{background:#201B24;border-color:#332C38}}"
                + ".i{font-size:20px}.foot{margin-top:20px;font-size:11.5px;opacity:.55;text-align:center}"
                + "</style></head><body><h1>🌐 Sarathi Browser</h1>"
                + "<p>App ke andar hi browse karein — type karein ya neeche se kholein.</p>"
                + "<div class='g'>" + cards + "</div>"
                + "<div class='foot'>Sarathi Studio · Inbuilt Browser</div></body></html>";
    }

    private static String errorPage(String url, String msg) {
        return "<!doctype html><html><head><meta charset='utf-8'>"
                + "<meta name='viewport' content='width=device-width,initial-scale=1'>"
                + "<title>Page load error</title><style>"
                + "body{margin:0;padding:36px 20px;font-family:system-ui,Roboto,sans-serif;background:#FEF7FF;color:#1E2328;text-align:center}"
                + "h1{font-size:20px;color:#B3261E}p{font-size:13px;opacity:.75;word-break:break-word}"
                + "a{display:inline-block;margin-top:16px;padding:11px 20px;border-radius:12px;background:#0B5E57;color:#fff;text-decoration:none;font-weight:600}"
                + "</style></head><body><h1>⚠️ Page load nahi ho paya</h1>"
                + "<p>" + esc(msg) + "</p><p>" + esc(url) + "</p>"
                + "<a href='javascript:history.back()'>← Wapas jayein</a></body></html>";
    }

    /** JS bridge exposed to the main web app as window.SarathiBrowser. */
    final class Bridge {
        @android.webkit.JavascriptInterface
        public void open(final String url) {
            BrowserView.this.open(url);
        }

        @android.webkit.JavascriptInterface
        public void close() {
            BrowserView.this.close();
        }

        @android.webkit.JavascriptInterface
        public void home() {
            BrowserView.this.showHome();
        }

        @android.webkit.JavascriptInterface
        public void back() {
            act.runOnUiThread(() -> {
                if (view.canGoBack()) view.goBack();
            });
        }

        @android.webkit.JavascriptInterface
        public void forward() {
            act.runOnUiThread(() -> {
                if (view.canGoForward()) view.goForward();
            });
        }

        @android.webkit.JavascriptInterface
        public void reload() {
            act.runOnUiThread(() -> {
                if (currentUrl == null || currentUrl.isEmpty()) showHome();
                else view.reload();
            });
        }

        @android.webkit.JavascriptInterface
        public String state() {
            return BrowserView.this.stateJson();
        }
    }
}
