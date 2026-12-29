package in.sarathi.studio;

import android.app.Activity;
import android.app.AlertDialog;
import android.app.DatePickerDialog;
import android.app.Dialog;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.TimePickerDialog;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.ContentResolver;
import android.content.Context;
import android.content.Intent;
import android.content.res.Configuration;
import android.database.Cursor;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Color;
import android.graphics.drawable.ColorDrawable;
import android.hardware.usb.UsbManager;
import android.net.ConnectivityManager;
import android.net.Network;
import android.net.NetworkCapabilities;
import android.net.Uri;
import android.os.BatteryManager;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.os.PowerManager;
import android.provider.OpenableColumns;
import android.text.InputType;
import android.util.Base64;
import android.util.Log;
import android.view.Gravity;
import android.view.HapticFeedbackConstants;
import android.view.View;
import android.view.ViewGroup;
import android.view.Window;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import android.widget.EditText;
import android.widget.FrameLayout;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.TextView;
import android.widget.Toast;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Calendar;
import java.util.List;
import java.util.Locale;

/**
 * Native side of the AntiGem mini-app SDK protocol used by Sarathi Studio's web app.
 * One instance serves the visible page; background task runners get their own instance (isBg = true).
 */
public final class NativeBridge {
    private static final String TAG = "SarathiBridge";
    private static final Object ASYNC = new Object();
    private static final String NOTIFY_PREFS = "sarathi_notify";

    public interface BgListener {
        void onBgDone(boolean ok, String error);
    }

    private final Context ctx;
    private final WebView webView;
    private final MainActivity activity;
    private final boolean isBg;
    private final JSONObject task;
    private final Handler main = new Handler(Looper.getMainLooper());
    private volatile BgListener bgListener;
    private int pendingPickId = -1;

    NativeBridge(Context ctx, WebView webView, MainActivity activity, boolean isBg, JSONObject task) {
        this.ctx = ctx.getApplicationContext();
        this.webView = webView;
        this.activity = activity;
        this.isBg = isBg;
        this.task = task;
    }

    void setBgListener(BgListener l) {
        this.bgListener = l;
    }

    // ------------------------------------------------------------------ boot / protocol

    @JavascriptInterface
    public String boot() {
        try {
            return buildBoot().toString();
        } catch (Exception e) {
            Log.w(TAG, "boot failed", e);
            return "{}";
        }
    }

    private JSONObject buildBoot() throws Exception {
        JSONObject b = new JSONObject();
        b.put("sdk", 1);
        JSONObject app = new JSONObject();
        app.put("id", "in.sarathi.studio");
        app.put("name", "Sarathi Studio");
        app.put("version", "1.0.0");
        app.put("versionCode", 1);
        app.put("origin", AssetServer.BASE);
        b.put("app", app);
        JSONObject page = new JSONObject();
        page.put("id", isBg ? "background" : "main");
        page.put("path", isBg ? "bg.html" : "index.html");
        page.put("params", new JSONObject());
        page.put("root", false);
        page.put("background", isBg);
        b.put("page", page);
        b.put("theme", ThemeKit.theme(ctx));
        b.put("kv", isBg ? StorageStore.snapshot(ctx) : StorageStore.mainSnapshot(ctx));
        b.put("ss", StorageStore.sessionSnapshot());
        JSONObject perms = new JSONObject();
        perms.put("network", "granted");
        perms.put("localhost", "granted");
        perms.put("notifications", "granted");
        perms.put("background", "granted");
        b.put("perms", perms);
        if (isBg && task != null) b.put("task", task);
        return b;
    }

    @JavascriptInterface
    public void postMessage(String json) {
        try {
            JSONObject msg = new JSONObject(json);
            String m = msg.optString("m", "");
            JSONObject p = msg.optJSONObject("p");
            if (p == null) p = new JSONObject();
            Integer id = (msg.has("i") && !msg.isNull("i")) ? msg.optInt("i") : null;
            if (m == null || m.isEmpty()) return;
            Object out;
            try {
                out = handle(m, p, id);
            } catch (FsStore.FsError fe) {
                replyError(id, fe.name, fe.getMessage());
                return;
            } catch (Exception e) {
                Log.w(TAG, "method " + m + " failed: " + e);
                replyError(id, "OperationError", e.getMessage() == null ? "Operation failed" : e.getMessage());
                return;
            }
            if (out != ASYNC) replyValue(id, out);
        } catch (Exception e) {
            Log.w(TAG, "bad message: " + e);
        }
    }

    private void deliver(JSONObject msg) {
        final String payload = msg.toString();
        final String js = "(function(){try{if(window.__antigemNative&&window.__antigemNative.onmessage){window.__antigemNative.onmessage({data:" + JSONObject.quote(payload) + "});}}catch(e){}})()";
        if (webView == null) return;
        webView.post(new Runnable() {
            @Override
            public void run() {
                try {
                    webView.evaluateJavascript(js, null);
                } catch (Exception e) {
                    Log.w(TAG, "deliver failed", e);
                }
            }
        });
    }

    private void replyValue(Integer id, Object value) {
        if (id == null) return;
        try {
            JSONObject msg = new JSONObject();
            msg.put("i", id);
            msg.put("r", value == null ? JSONObject.NULL : value);
            deliver(msg);
        } catch (Exception e) {
            Log.w(TAG, "reply failed", e);
        }
    }

    private void replyError(Integer id, String name, String message) {
        if (id == null) return;
        try {
            JSONObject msg = new JSONObject();
            msg.put("i", id);
            JSONObject err = new JSONObject();
            err.put("name", name == null || name.isEmpty() ? "Error" : name);
            err.put("message", message == null ? "Unknown error" : message);
            msg.put("e", err);
            deliver(msg);
        } catch (Exception e) {
            Log.w(TAG, "replyError failed", e);
        }
    }

    // ------------------------------------------------------------------ dispatch

    private Object handle(String m, JSONObject p, Integer id) throws Exception {
        switch (m) {
            case "hello":
                return new JSONObject();
            case "kv":
                StorageStore.applyOps(ctx, p.optJSONArray("ops"), isBg);
                return JSONObject.NULL;
            case "perm.request": {
                String name = p.optString("name", "");
                if ("network".equals(name) || "localhost".equals(name) || "notifications".equals(name) || "background".equals(name)) return "granted";
                return "undeclared";
            }
            case "ui.toast":
                toast(p.optString("text", ""), p.optBoolean("long", false));
                return JSONObject.NULL;
            case "ui.alert":
            case "ui.confirm":
            case "ui.prompt":
                return dialog(m, p, id);
            case "ui.sheet":
                return sheet(p, id);
            case "ui.date":
                return pickDate(p, id);
            case "ui.time":
                return pickTime(p, id);
            case "ui.viewMedia":
                return viewMedia(p, id);
            case "ui.statusBar": {
                final String hex = p.optString("color", "");
                if (activity != null) {
                    main.post(new Runnable() {
                        @Override
                        public void run() {
                            activity.setStatusBarColor(hex);
                        }
                    });
                }
                return JSONObject.NULL;
            }
            case "device.haptic":
                haptic(p.optString("kind", "light"));
                return JSONObject.NULL;
            case "device.share":
            case "intent.send":
                return share(m, p);
            case "device.copy": {
                ClipboardManager cm = (ClipboardManager) ctx.getSystemService(Context.CLIPBOARD_SERVICE);
                if (cm != null) {
                    try {
                        cm.setPrimaryClip(ClipData.newPlainText("Sarathi Studio", p.optString("text", "")));
                    } catch (Exception e) {
                        throw new FsStore.FsError("OperationError", "Clipboard is not available");
                    }
                }
                return JSONObject.NULL;
            }
            case "device.paste": {
                ClipboardManager cm = (ClipboardManager) ctx.getSystemService(Context.CLIPBOARD_SERVICE);
                if (cm == null || cm.getPrimaryClip() == null || cm.getPrimaryClip().getItemCount() == 0) return "";
                CharSequence cs = cm.getPrimaryClip().getItemAt(0).coerceToText(ctx);
                return cs == null ? "" : cs.toString();
            }
            case "device.openUrl":
                return openUrl(p.optString("url", ""));
            case "device.info":
                return deviceInfo();
            case "device.status":
                return deviceStatus();
            case "notify.channel":
                ensureChannel(p.optString("id", "sarathi-default"), p.optString("name", "Sarathi alerts"), p.optString("description", ""), p.optString("importance", "default"));
                return JSONObject.NULL;
            case "notify.deleteChannel":
                deleteChannel(p.optString("id", ""));
                return JSONObject.NULL;
            case "notify.show":
                return notifyShow(p);
            case "notify.active":
                return notifyActive();
            case "notify.dismiss":
                notifyDismiss(p.optString("id", ""));
                return JSONObject.NULL;
            case "notify.schedule": {
                JSONObject o = new JSONObject();
                o.put("id", p.has("id") && !p.isNull("id") ? p.optString("id") : "rem-" + System.currentTimeMillis());
                return o;
            }
            case "notify.list":
                return new JSONArray();
            case "notify.cancel":
            case "notify.cancelAll":
                return JSONObject.NULL;
            case "cookies.list":
                return new JSONArray();
            case "cookies.set":
            case "cookies.import":
            case "cookies.delete":
            case "cookies.clear":
                return JSONObject.NULL;
            case "background.register":
            case "bg.register": {
                String name = p.optString("name", "");
                if (name.isEmpty()) throw new FsStore.FsError("TypeError", "Task name required");
                JSONObject opts = p.optJSONObject("opts");
                return BgScheduler.register(ctx, name, opts);
            }
            case "background.cancel":
            case "bg.cancel":
                BgScheduler.cancel(ctx, p.optString("name", ""));
                return JSONObject.NULL;
            case "background.list":
            case "bg.list":
                return BgScheduler.list(ctx);
            case "background.run":
            case "bg.run": {
                String name = p.optString("name", "");
                if (!name.isEmpty() && !isBg) BgScheduler.startJob(ctx, name, "manual", 0);
                return JSONObject.NULL;
            }
            case "bg.done": {
                BgListener l = bgListener;
                if (l != null) l.onBgDone(p.optBoolean("ok", false), p.optString("error", ""));
                return JSONObject.NULL;
            }
            case "app.reload": {
                if (activity != null) {
                    main.post(new Runnable() {
                        @Override
                        public void run() {
                            activity.reloadApp();
                        }
                    });
                }
                return JSONObject.NULL;
            }
            case "net.fetch":
                return netFetch(p, id);
            case "net.abort":
            case "net.drop":
                NetClient.abort(p.optString("rid", p.optString("sid", "")));
                return JSONObject.NULL;
            case "fs.read":
                return fsRead(p);
            case "fs.write":
                return fsWrite(p);
            case "fs.list":
                return FsStore.list(ctx, FsStore.resolve(ctx, p.optString("path", null)));
            case "fs.stat": {
                File f = FsStore.resolve(ctx, p.optString("path", null));
                if (!f.exists()) throw new FsStore.FsError("NotFoundError", "No such file or folder");
                return FsStore.entry(ctx, f);
            }
            case "fs.exists":
                return FsStore.resolve(ctx, p.optString("path", null)).exists();
            case "fs.mkdir": {
                File f = FsStore.resolve(ctx, p.optString("path", null));
                if (f.exists() && !f.isDirectory()) throw new FsStore.FsError("InvalidStateError", "A file with that name exists");
                if (!f.exists() && !f.mkdirs() && !f.isDirectory()) throw new FsStore.FsError("OperationError", "Could not create folder");
                return JSONObject.NULL;
            }
            case "fs.delete": {
                File f = FsStore.resolve(ctx, p.optString("path", null));
                if (f.equals(FsStore.root(ctx))) throw new FsStore.FsError("NotAllowedError", "Refusing to delete the app folder");
                FsStore.delete(f, p.optBoolean("recursive", false));
                return JSONObject.NULL;
            }
            case "fs.move":
                FsStore.move(FsStore.resolve(ctx, p.optString("from", null)), FsStore.resolve(ctx, p.optString("to", null)));
                return JSONObject.NULL;
            case "fs.pick":
                return pickFile(p, id);
            case "fs.pickFolder":
                return JSONObject.NULL;
            case "fs.folders":
                return new JSONArray();
            case "fs.forgetFolder":
                return JSONObject.NULL;
            case "dev.console":
            case "dev.devtools":
            case "nav.push":
            case "nav.back":
            case "nav.close":
                return JSONObject.NULL;
            case "mcp.list":
            case "mcp.call":
                throw new FsStore.FsError("NotSupportedError", "MCP is not available in the standalone app");
            default:
                throw new FsStore.FsError("NotSupportedError", "Unknown method: " + m);
        }
    }

    // ------------------------------------------------------------------ ui helpers

    private void toast(final String text, final boolean longToast) {
        if (activity == null) return;
        main.post(new Runnable() {
            @Override
            public void run() {
                try {
                    Toast.makeText(activity, text, longToast ? Toast.LENGTH_LONG : Toast.LENGTH_SHORT).show();
                } catch (Exception ignored) {
                }
            }
        });
    }

    private void haptic(final String kind) {
        if (activity == null) return;
        main.post(new Runnable() {
            @Override
            public void run() {
                try {
                    int effect;
                    switch (kind == null ? "light" : kind) {
                        case "medium": effect = HapticFeedbackConstants.VIRTUAL_KEY; break;
                        case "heavy": effect = HapticFeedbackConstants.LONG_PRESS; break;
                        case "selection": effect = HapticFeedbackConstants.CLOCK_TICK; break;
                        case "success": effect = Build.VERSION.SDK_INT >= 30 ? HapticFeedbackConstants.CONFIRM : HapticFeedbackConstants.LONG_PRESS; break;
                        case "warning": effect = HapticFeedbackConstants.LONG_PRESS; break;
                        case "error": effect = Build.VERSION.SDK_INT >= 30 ? HapticFeedbackConstants.REJECT : HapticFeedbackConstants.LONG_PRESS; break;
                        default: effect = HapticFeedbackConstants.KEYBOARD_TAP; break;
                    }
                    activity.haptic(effect);
                } catch (Exception ignored) {
                }
            }
        });
    }

    private Object dialog(final String kind, final JSONObject p, final Integer id) throws Exception {
        if (activity == null) throw new FsStore.FsError("NotSupportedError", "Dialogs are not available here");
        main.post(new Runnable() {
            @Override
            public void run() {
                try {
                    AlertDialog.Builder b = new AlertDialog.Builder(activity);
                    String title = p.optString("title", "");
                    String message = p.optString("message", "");
                    if (!title.isEmpty()) b.setTitle(title);
                    if (!message.isEmpty()) b.setMessage(message);
                    if ("ui.alert".equals(kind)) {
                        b.setPositiveButton(p.optString("ok", "OK"), (d, w) -> replyValue(id, JSONObject.NULL));
                        b.setOnCancelListener(d -> replyValue(id, JSONObject.NULL));
                        b.create().show();
                    } else if ("ui.confirm".equals(kind)) {
                        b.setPositiveButton(p.optString("ok", "OK"), (d, w) -> replyValue(id, true));
                        b.setNegativeButton(p.optString("cancel", "Cancel"), (d, w) -> replyValue(id, false));
                        b.setOnCancelListener(d -> replyValue(id, false));
                        b.create().show();
                    } else {
                        final EditText et = new EditText(activity);
                        et.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_FLAG_MULTI_LINE | InputType.TYPE_TEXT_FLAG_CAP_SENTENCES);
                        et.setText(p.optString("value", ""));
                        et.setHint(p.optString("placeholder", ""));
                        et.setSelection(et.getText().length());
                        int pad = (int) (20 * activity.getResources().getDisplayMetrics().density);
                        FrameLayout fl = new FrameLayout(activity);
                        fl.setPadding(pad, pad / 3, pad, 0);
                        fl.addView(et, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));
                        b.setView(fl);
                        b.setPositiveButton(p.optString("ok", "OK"), (d, w) -> replyValue(id, et.getText().toString()));
                        if (p.has("cancel") && !p.optBoolean("cancel", true)) {
                            // no negative button requested
                        } else {
                            b.setNegativeButton(p.optString("cancel", "Cancel"), (d, w) -> replyValue(id, JSONObject.NULL));
                        }
                        b.setOnCancelListener(d -> replyValue(id, JSONObject.NULL));
                        b.create().show();
                    }
                } catch (Exception e) {
                    replyError(id, "OperationError", "Dialog failed");
                }
            }
        });
        return ASYNC;
    }

    private Object sheet(final JSONObject p, final Integer id) throws Exception {
        if (activity == null) throw new FsStore.FsError("NotSupportedError", "Sheets are not available here");
        main.post(new Runnable() {
            @Override
            public void run() {
                try {
                    JSONArray items = p.optJSONArray("items");
                    if (items == null) items = new JSONArray();
                    final List<String> ids = new ArrayList<>();
                    final List<String> labels = new ArrayList<>();
                    for (int i = 0; i < items.length(); i++) {
                        Object it = items.opt(i);
                        if (it instanceof JSONObject) {
                            JSONObject o = (JSONObject) it;
                            String iid = o.optString("id", String.valueOf(i));
                            ids.add(iid);
                            labels.add(o.optString("label", o.optString("title", iid)));
                        } else {
                            ids.add(String.valueOf(it));
                            labels.add(String.valueOf(it));
                        }
                    }
                    AlertDialog.Builder b = new AlertDialog.Builder(activity);
                    String title = p.optString("title", "");
                    if (!title.isEmpty()) b.setTitle(title);
                    b.setItems(labels.toArray(new String[0]), (d, which) -> replyValue(id, ids.get(which)));
                    b.setNegativeButton("Cancel", (d, w) -> replyValue(id, JSONObject.NULL));
                    b.setOnCancelListener(d -> replyValue(id, JSONObject.NULL));
                    b.create().show();
                } catch (Exception e) {
                    replyError(id, "OperationError", "Sheet failed");
                }
            }
        });
        return ASYNC;
    }

    private Object pickDate(final JSONObject p, final Integer id) throws Exception {
        if (activity == null) throw new FsStore.FsError("NotSupportedError", "Date picker is not available here");
        main.post(new Runnable() {
            @Override
            public void run() {
                try {
                    Calendar c = Calendar.getInstance();
                    String value = p.optString("value", "");
                    if (value.matches("\\d{4}-\\d{2}-\\d{2}")) {
                        String[] ymd = value.split("-");
                        c.set(Integer.parseInt(ymd[0]), Integer.parseInt(ymd[1]) - 1, Integer.parseInt(ymd[2]));
                    }
                    final boolean[] answered = {false};
                    DatePickerDialog d = new DatePickerDialog(activity, (view, y, mo, da) -> {
                        answered[0] = true;
                        replyValue(id, String.format(Locale.US, "%04d-%02d-%02d", y, mo + 1, da));
                    }, c.get(Calendar.YEAR), c.get(Calendar.MONTH), c.get(Calendar.DAY_OF_MONTH));
                    String title = p.optString("title", "");
                    if (!title.isEmpty()) d.setTitle(title);
                    d.setOnCancelListener(x -> replyValue(id, JSONObject.NULL));
                    d.setOnDismissListener(x -> {
                        if (!answered[0]) replyValue(id, JSONObject.NULL);
                    });
                    d.show();
                } catch (Exception e) {
                    replyError(id, "OperationError", "Date picker failed");
                }
            }
        });
        return ASYNC;
    }

    private Object pickTime(final JSONObject p, final Integer id) throws Exception {
        if (activity == null) throw new FsStore.FsError("NotSupportedError", "Time picker is not available here");
        main.post(new Runnable() {
            @Override
            public void run() {
                try {
                    int hh = 9, mm = 0;
                    String value = p.optString("value", "");
                    if (value.matches("\\d{1,2}:\\d{2}")) {
                        String[] hm = value.split(":");
                        hh = Math.min(23, Math.max(0, Integer.parseInt(hm[0])));
                        mm = Math.min(59, Math.max(0, Integer.parseInt(hm[1])));
                    }
                    final boolean[] answered = {false};
                    TimePickerDialog d = new TimePickerDialog(activity, (view, h, mi) -> {
                        answered[0] = true;
                        replyValue(id, String.format(Locale.US, "%02d:%02d", h, mi));
                    }, hh, mm, true);
                    d.setOnCancelListener(x -> replyValue(id, JSONObject.NULL));
                    d.setOnDismissListener(x -> {
                        if (!answered[0]) replyValue(id, JSONObject.NULL);
                    });
                    d.show();
                } catch (Exception e) {
                    replyError(id, "OperationError", "Time picker failed");
                }
            }
        });
        return ASYNC;
    }

    private Object viewMedia(final JSONObject p, final Integer id) throws Exception {
        if (activity == null) throw new FsStore.FsError("NotSupportedError", "Media viewer is not available here");
        final JSONArray items = p.optJSONArray("items");
        final int index = p.optInt("index", 0);
        if (items == null || items.length() == 0) {
            JSONObject r = new JSONObject();
            r.put("index", 0);
            return r;
        }
        main.post(new Runnable() {
            @Override
            public void run() {
                showMedia(items, index, id);
            }
        });
        return ASYNC;
    }

    private void showMedia(final JSONArray items, final int index, final Integer id) {
        try {
            final Dialog dialog = new Dialog(activity, android.R.style.Theme_Black_NoTitleBar_Fullscreen);
            FrameLayout root = new FrameLayout(activity);
            root.setBackgroundColor(Color.BLACK);
            final ImageView iv = new ImageView(activity);
            iv.setScaleType(ImageView.ScaleType.FIT_CENTER);
            root.addView(iv, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
            TextView close = new TextView(activity);
            close.setText("✕");
            close.setTextColor(Color.WHITE);
            close.setTextSize(22);
            close.setGravity(Gravity.CENTER);
            close.setBackgroundColor(0x88000000);
            int sz = (int) (44 * activity.getResources().getDisplayMetrics().density);
            FrameLayout.LayoutParams clp = new FrameLayout.LayoutParams(sz, sz);
            clp.gravity = Gravity.TOP | Gravity.END;
            int m = (int) (14 * activity.getResources().getDisplayMetrics().density);
            clp.setMargins(0, m, m, 0);
            root.addView(close, clp);
            close.setOnClickListener(v -> dialog.dismiss());
            dialog.setContentView(root);
            final int[] current = {Math.max(0, Math.min(index, items.length() - 1))};
            Window w = dialog.getWindow();
            if (w != null) {
                w.setLayout(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT);
                w.setBackgroundDrawable(new ColorDrawable(Color.BLACK));
                w.addFlags(WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS);
            }
            dialog.setOnDismissListener(d -> {
                JSONObject r = new JSONObject();
                try {
                    r.put("index", current[0]);
                } catch (Exception ignored) {
                }
                replyValue(id, r);
            });

            Object it = items.opt(current[0]);
            String src;
            if (it instanceof JSONObject) src = ((JSONObject) it).optString("src", "");
            else src = it == null ? "" : String.valueOf(it);
            final String source = src;
            new Thread(() -> {
                final Bitmap bmp = decodeSource(source);
                main.post(() -> {
                    try {
                        if (!dialog.isShowing()) return;
                        if (bmp != null) {
                            iv.setImageBitmap(bmp);
                        } else {
                            toast("Preview unavailable", false);
                            dialog.dismiss();
                        }
                    } catch (Exception ignored) {
                    }
                });
            }, "sarathi-media").start();
            dialog.show();
        } catch (Exception e) {
            replyError(id, "OperationError", "Media viewer failed");
        }
    }

    private Bitmap decodeSource(String src) {
        try {
            if (src == null || src.isEmpty()) return null;
            byte[] data = null;
            if (src.startsWith("data:")) {
                int comma = src.indexOf(',');
                if (comma < 0) return null;
                data = Base64.decode(src.substring(comma + 1), Base64.DEFAULT);
            } else if (src.startsWith("http://") || src.startsWith("https://")) {
                HttpURLConnection c = (HttpURLConnection) new URL(src).openConnection();
                c.setConnectTimeout(15000);
                c.setReadTimeout(30000);
                try (InputStream in = c.getInputStream()) {
                    java.io.ByteArrayOutputStream bos = new java.io.ByteArrayOutputStream();
                    byte[] buf = new byte[16384];
                    int n;
                    while ((n = in.read(buf)) > 0) bos.write(buf, 0, n);
                    data = bos.toByteArray();
                }
            } else {
                File f = FsStore.resolve(ctx, src);
                if (!f.exists() || !f.isFile()) return null;
                BitmapFactory.Options bounds = new BitmapFactory.Options();
                bounds.inJustDecodeBounds = true;
                BitmapFactory.decodeFile(f.getAbsolutePath(), bounds);
                int sample = 1;
                int maxSide = Math.max(bounds.outWidth, bounds.outHeight);
                while (maxSide / sample > 2048) sample *= 2;
                BitmapFactory.Options opts = new BitmapFactory.Options();
                opts.inSampleSize = sample;
                return BitmapFactory.decodeFile(f.getAbsolutePath(), opts);
            }
            if (data == null) return null;
            BitmapFactory.Options bounds = new BitmapFactory.Options();
            bounds.inJustDecodeBounds = true;
            BitmapFactory.decodeByteArray(data, 0, data.length, bounds);
            int sample = 1;
            int maxSide = Math.max(bounds.outWidth, bounds.outHeight);
            while (maxSide / sample > 2048) sample *= 2;
            BitmapFactory.Options opts = new BitmapFactory.Options();
            opts.inSampleSize = sample;
            return BitmapFactory.decodeByteArray(data, 0, data.length, opts);
        } catch (Exception e) {
            Log.w(TAG, "decodeSource failed", e);
            return null;
        }
    }

    // ------------------------------------------------------------------ share / intents

    private Object share(String method, JSONObject p) throws Exception {
        String action = p.optString("action", "share");
        String type = p.optString("type", "");
        String title = p.optString("title", "");
        String text = p.optString("text", "");
        String path = p.optString("path", "");
        String url = p.optString("url", "");
        Intent send;
        if (path != null && !path.isEmpty()) {
            File f = FsStore.resolve(ctx, path);
            if (!f.exists() || !f.isFile()) throw new FsStore.FsError("NotFoundError", "No such file");
            String display = FsStore.displayPath(ctx, f);
            Uri uri = SarathiFilesProvider.uriFor(display);
            if (type.isEmpty()) type = AssetServer.mime(f.getName());
            boolean view = "open".equals(action) || "view".equals(action);
            send = new Intent(view ? Intent.ACTION_VIEW : Intent.ACTION_SEND);
            send.setType(type);
            if (!view) {
                send.putExtra(Intent.EXTRA_STREAM, uri);
                if (!text.isEmpty()) send.putExtra(Intent.EXTRA_TEXT, text);
                if (!title.isEmpty()) send.putExtra(Intent.EXTRA_SUBJECT, title);
            } else {
                send.setData(uri);
            }
            String clipLabel = title.isEmpty() ? f.getName() : title;
            send.setClipData(ClipData.newUri(ctx.getContentResolver(), clipLabel, uri));
            send.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
        } else {
            send = new Intent(Intent.ACTION_SEND);
            send.setType(type.isEmpty() ? "text/plain" : type);
            String body = !text.isEmpty() ? text : url;
            send.putExtra(Intent.EXTRA_TEXT, body);
            if (!title.isEmpty()) send.putExtra(Intent.EXTRA_SUBJECT, title);
        }
        try {
            Intent chooser = Intent.createChooser(send, title == null || title.isEmpty() ? null : title);
            chooser.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            if (activity != null) {
                activity.startActivity(chooser);
            } else {
                chooser.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                ctx.startActivity(chooser);
            }
        } catch (Exception e) {
            throw new FsStore.FsError("NotFoundError", "No app can handle this");
        }
        JSONObject r = new JSONObject();
        r.put("to", "android");
        return r;
    }

    private Object openUrl(String url) throws Exception {
        if (url == null) url = "";
        String lower = url.toLowerCase(Locale.US);
        if (!(lower.startsWith("http://") || lower.startsWith("https://") || lower.startsWith("mailto:") || lower.startsWith("tel:"))) {
            throw new FsStore.FsError("NotAllowedError", "Unsupported link");
        }
        try {
            Intent i = new Intent(Intent.ACTION_VIEW, Uri.parse(url));
            if (activity != null) activity.startActivity(i);
            else {
                i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                ctx.startActivity(i);
            }
        } catch (Exception e) {
            throw new FsStore.FsError("NotFoundError", "No app can open this link");
        }
        return JSONObject.NULL;
    }

    private JSONObject deviceInfo() throws Exception {
        JSONObject o = new JSONObject();
        o.put("model", Build.MODEL);
        o.put("manufacturer", Build.MANUFACTURER);
        o.put("brand", Build.BRAND);
        o.put("os", "Android " + Build.VERSION.RELEASE);
        o.put("sdk", Build.VERSION.SDK_INT);
        o.put("device", Build.DEVICE);
        return o;
    }

    JSONObject deviceStatus() throws Exception {
        JSONObject battery = new JSONObject();
        int pct = -1;
        boolean charging = false;
        boolean saver = false;
        try {
            Intent b = ctx.registerReceiver(null, new android.content.IntentFilter(Intent.ACTION_BATTERY_CHANGED));
            if (b != null) {
                int level = b.getIntExtra(BatteryManager.EXTRA_LEVEL, -1);
                int scale = b.getIntExtra(BatteryManager.EXTRA_SCALE, 100);
                if (level >= 0 && scale > 0) pct = Math.round(level * 100f / scale);
                int status = b.getIntExtra(BatteryManager.EXTRA_STATUS, -1);
                int plug = b.getIntExtra(BatteryManager.EXTRA_PLUGGED, 0);
                charging = status == BatteryManager.BATTERY_STATUS_CHARGING || status == BatteryManager.BATTERY_STATUS_FULL || plug != 0;
            }
            PowerManager pm = (PowerManager) ctx.getSystemService(Context.POWER_SERVICE);
            if (pm != null) saver = pm.isPowerSaveMode();
        } catch (Exception ignored) {
        }
        battery.put("level", pct);
        battery.put("charging", charging);
        battery.put("saver", saver);

        JSONObject net = new JSONObject();
        boolean online = false;
        String type = "unknown";
        boolean metered = false;
        try {
            ConnectivityManager cm = (ConnectivityManager) ctx.getSystemService(Context.CONNECTIVITY_SERVICE);
            if (cm != null) {
                Network n = cm.getActiveNetwork();
                NetworkCapabilities caps = n == null ? null : cm.getNetworkCapabilities(n);
                if (caps != null && caps.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET)) {
                    online = true;
                    metered = !caps.hasCapability(NetworkCapabilities.NET_CAPABILITY_NOT_METERED);
                    if (caps.hasTransport(NetworkCapabilities.TRANSPORT_WIFI)) type = "wifi";
                    else if (caps.hasTransport(NetworkCapabilities.TRANSPORT_CELLULAR)) type = "cellular";
                    else if (caps.hasTransport(NetworkCapabilities.TRANSPORT_ETHERNET)) type = "ethernet";
                    else type = "other";
                } else if (n != null) {
                    online = true;
                    if (caps != null) {
                        metered = !caps.hasCapability(NetworkCapabilities.NET_CAPABILITY_NOT_METERED);
                        if (caps.hasTransport(NetworkCapabilities.TRANSPORT_WIFI)) type = "wifi";
                        else if (caps.hasTransport(NetworkCapabilities.TRANSPORT_CELLULAR)) type = "cellular";
                        else if (caps.hasTransport(NetworkCapabilities.TRANSPORT_ETHERNET)) type = "ethernet";
                        else type = "other";
                    }
                }
            }
        } catch (Exception ignored) {
        }
        net.put("online", online);
        net.put("type", type);
        net.put("metered", metered);

        JSONObject out = new JSONObject();
        out.put("battery", battery);
        out.put("network", net);
        return out;
    }

    // ------------------------------------------------------------------ notifications

    private static int importanceOf(String s) {
        String v = s == null ? "" : s.toLowerCase(Locale.US);
        if (v.equals("high")) return NotificationManager.IMPORTANCE_HIGH;
        if (v.equals("low")) return NotificationManager.IMPORTANCE_LOW;
        if (v.equals("min") || v.equals("minimal")) return NotificationManager.IMPORTANCE_MIN;
        if (v.equals("none")) return NotificationManager.IMPORTANCE_NONE;
        return NotificationManager.IMPORTANCE_DEFAULT;
    }

    private void ensureChannel(String id, String name, String description, String importance) {
        if (id == null || id.isEmpty()) id = "sarathi-default";
        try {
            NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm == null) return;
            if (nm.getNotificationChannel(id) != null && !"sarathi-default".equals(id)) return;
            NotificationChannel ch = new NotificationChannel(id, name == null || name.isEmpty() ? "Sarathi alerts" : name, importanceOf(importance));
            if (description != null && !description.isEmpty()) ch.setDescription(description);
            nm.createNotificationChannel(ch);
        } catch (Exception e) {
            Log.w(TAG, "ensureChannel failed", e);
        }
    }

    private void deleteChannel(String id) {
        try {
            NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm != null && id != null && !id.isEmpty()) nm.deleteNotificationChannel(id);
        } catch (Exception ignored) {
        }
    }

    private int notificationId(String idStr) {
        if (idStr == null || idStr.isEmpty()) return 3000 + (int) (System.currentTimeMillis() % 50000);
        int nid = idStr.hashCode() & 0x7fffffff;
        if (nid < 1000) nid += 1000;
        try {
            ctx.getSharedPreferences(NOTIFY_PREFS, Context.MODE_PRIVATE).edit().putInt("id:" + idStr, nid).apply();
        } catch (Exception ignored) {
        }
        return nid;
    }

    private Object notifyShow(JSONObject p) throws Exception {
        String channelId = p.optString("channel", "");
        if (channelId == null || channelId.isEmpty()) channelId = "sarathi-default";
        ensureChannel(channelId, "Sarathi alerts", "", "default");

        String title = p.optString("title", "Sarathi Studio");
        String body = p.optString("body", "");
        String idStr = p.has("id") && !p.isNull("id") ? p.optString("id", "") : "";
        int nid = notificationId(idStr);

        int color = 0xFF0B5E57;
        String colorStr = p.optString("color", "");
        if (!colorStr.isEmpty()) {
            try {
                color = Color.parseColor(colorStr);
            } catch (Exception ignored) {
            }
        }
        NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm != null) {
            Intent open = new Intent(ctx, MainActivity.class);
            open.setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
            int piFlags = PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 23 ? PendingIntent.FLAG_IMMUTABLE : 0);
            PendingIntent pi = PendingIntent.getActivity(ctx, 100, open, piFlags);
            Notification.Builder b = new Notification.Builder(ctx, channelId)
                .setSmallIcon(R.drawable.ic_stat_sarathi)
                .setContentTitle(title)
                .setContentText(body)
                .setStyle(new Notification.BigTextStyle().bigText(body))
                .setAutoCancel(true)
                .setColor(color)
                .setContentIntent(pi)
                .setShowWhen(true)
                .setWhen(System.currentTimeMillis());
            try {
                nm.notify(nid, b.build());
            } catch (SecurityException se) {
                Log.w(TAG, "notify permission missing", se);
            } catch (Exception e) {
                Log.w(TAG, "notify failed", e);
            }
        }
        JSONObject r = new JSONObject();
        r.put("id", idStr.isEmpty() ? String.valueOf(nid) : idStr);
        return r;
    }

    private void notifyDismiss(String idStr) {
        try {
            NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm == null) return;
            if (idStr == null || idStr.isEmpty()) {
                nm.cancelAll();
                return;
            }
            int nid = ctx.getSharedPreferences(NOTIFY_PREFS, Context.MODE_PRIVATE).getInt("id:" + idStr, Integer.MIN_VALUE);
            if (nid == Integer.MIN_VALUE) nid = notificationId(idStr);
            nm.cancel(nid);
        } catch (Exception ignored) {
        }
    }

    private JSONArray notifyActive() {
        JSONArray arr = new JSONArray();
        try {
            NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm == null) return arr;
            android.service.notification.StatusBarNotification[] list = nm.getActiveNotifications();
            if (list == null) return arr;
            for (android.service.notification.StatusBarNotification s : list) {
                Notification n = s.getNotification();
                JSONObject o = new JSONObject();
                o.put("id", String.valueOf(s.getId()));
                CharSequence t = n.extras.getCharSequence(Notification.EXTRA_TITLE);
                CharSequence b = n.extras.getCharSequence(Notification.EXTRA_TEXT);
                o.put("title", t == null ? "" : t.toString());
                o.put("body", b == null ? "" : b.toString());
                arr.put(o);
            }
        } catch (Exception ignored) {
        }
        return arr;
    }

    // ------------------------------------------------------------------ files

    private Object fsRead(JSONObject p) throws Exception {
        File f = FsStore.resolve(ctx, p.optString("path", null));
        if (!f.exists()) throw new FsStore.FsError("NotFoundError", "No such file");
        if (f.isDirectory()) throw new FsStore.FsError("InvalidStateError", "Is a folder");
        byte[] data = FsStore.readBytes(f);
        if ("base64".equals(p.optString("enc", "utf8"))) return Base64.encodeToString(data, Base64.NO_WRAP);
        return new String(data, StandardCharsets.UTF_8);
    }

    private Object fsWrite(JSONObject p) throws Exception {
        File f = FsStore.resolve(ctx, p.optString("path", null));
        byte[] data;
        if (p.has("b64") && !p.isNull("b64")) data = Base64.decode(p.optString("b64", ""), Base64.DEFAULT);
        else data = p.optString("text", "").getBytes(StandardCharsets.UTF_8);
        FsStore.writeBytes(f, data, p.optBoolean("append", false));
        return JSONObject.NULL;
    }

    private Object pickFile(JSONObject p, final Integer id) throws Exception {
        if (activity == null) throw new FsStore.FsError("NotSupportedError", "File picker is not available here");
        final String accept = p.optString("accept", "*/*");
        final boolean multiple = p.optBoolean("multiple", false);
        main.post(new Runnable() {
            @Override
            public void run() {
                try {
                    Intent i = new Intent(Intent.ACTION_OPEN_DOCUMENT);
                    i.addCategory(Intent.CATEGORY_OPENABLE);
                    i.setType(accept == null || accept.isEmpty() ? "*/*" : accept);
                    if (multiple) i.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);
                    i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                    pendingPickId = id == null ? -1 : id;
                    activity.startActivityForResult(i, MainActivity.REQ_PICK);
                } catch (Exception e) {
                    pendingPickId = -1;
                    replyError(id, "NotSupportedError", "No file picker available");
                }
            }
        });
        return ASYNC;
    }

    void onPickResult(final int resultCode, final Intent data) {
        final int id = pendingPickId;
        pendingPickId = -1;
        if (id < 0) return;
        final JSONArray arr = new JSONArray();
        if (resultCode != Activity.RESULT_OK || data == null) {
            replyValue(id, arr);
            return;
        }
        final List<Uri> uris = new ArrayList<>();
        try {
            ClipData cd = data.getClipData();
            if (cd != null) {
                for (int i = 0; i < cd.getItemCount(); i++) {
                    if (cd.getItemAt(i).getUri() != null) uris.add(cd.getItemAt(i).getUri());
                }
            } else if (data.getData() != null) {
                uris.add(data.getData());
            }
        } catch (Exception ignored) {
        }
        if (uris.isEmpty()) {
            replyValue(id, arr);
            return;
        }
        new Thread(new Runnable() {
            @Override
            public void run() {
                try {
                    for (Uri u : uris) {
                        try {
                            arr.put(importUri(u));
                        } catch (Exception e) {
                            Log.w(TAG, "import failed for " + u, e);
                        }
                    }
                } finally {
                    replyValue(id, arr);
                }
            }
        }, "sarathi-pick").start();
    }

    private JSONObject importUri(Uri u) throws Exception {
        ContentResolver cr = ctx.getContentResolver();
        String name = null;
        try (Cursor c = cr.query(u, new String[] {OpenableColumns.DISPLAY_NAME}, null, null, null)) {
            if (c != null && c.moveToFirst()) {
                int idx = c.getColumnIndex(OpenableColumns.DISPLAY_NAME);
                if (idx >= 0) name = c.getString(idx);
            }
        } catch (Exception ignored) {
        }
        if (name == null || name.isEmpty()) {
            name = u.getLastPathSegment();
            if (name != null) {
                int slash = name.lastIndexOf('/');
                if (slash >= 0) name = name.substring(slash + 1);
            }
        }
        File dir = FsStore.importsDir(ctx);
        String unique = FsStore.uniqueName(dir, name == null ? "import" : name);
        File out = new File(dir, unique);
        try (InputStream in = cr.openInputStream(u); OutputStream os = new FileOutputStream(out)) {
            if (in == null) throw new java.io.IOException("Cannot open picked file");
            byte[] buf = new byte[16384];
            int n;
            while ((n = in.read(buf)) > 0) os.write(buf, 0, n);
            os.flush();
        }
        return FsStore.entry(ctx, out);
    }

    // ------------------------------------------------------------------ network

    private Object netFetch(final JSONObject p, final Integer id) {
        final String rid = p.optString("rid", "r" + System.currentTimeMillis());
        final String url = p.optString("url", "");
        final String method = p.optString("method", "GET");
        final JSONArray headers = p.optJSONArray("headers");
        final String bodyB64 = p.optString("body", "");
        final String redirect = p.optString("redirect", "follow");
        final String credentials = p.optString("credentials", "");
        new Thread(new Runnable() {
            @Override
            public void run() {
                try {
                    byte[] body = (bodyB64 == null || bodyB64.isEmpty()) ? null : Base64.decode(bodyB64, Base64.DEFAULT);
                    NetClient.Result r = NetClient.fetch(rid, url, method, headers, body, redirect);
                    JSONObject res = new JSONObject();
                    res.put("status", r.status);
                    res.put("statusText", r.statusText == null ? "" : r.statusText);
                    res.put("url", r.url);
                    res.put("redirected", r.redirected);
                    JSONArray hs = new JSONArray();
                    for (String[] h : r.headers) hs.put(new JSONArray().put(h[0]).put(h[1]));
                    res.put("headers", hs);
                    res.put("body", r.body != null && r.body.length > 0 ? Base64.encodeToString(r.body, Base64.NO_WRAP) : "");
                    replyValue(id, res);
                } catch (NetClient.Aborted e) {
                    replyError(id, "AbortError", "The operation was aborted.");
                } catch (Exception e) {
                    String msg = e.getMessage();
                    replyError(id, "TypeError", msg == null || msg.isEmpty() ? "Failed to fetch" : msg);
                }
            }
        }, "sarathi-net-" + rid).start();
        return ASYNC;
    }
}
