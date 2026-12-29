package in.sarathi.studio;

import android.content.Context;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.Iterator;
import java.util.List;
import java.util.Map;

/**
 * Persistent key-value store backing AntiGem.storage ('s:' keys) and localStorage ('l:' keys).
 * Also keeps a copy of what the visible page knows, so writes made by a background task can be
 * pushed back into the open page as 'kv' ops (see takePageDiff).
 */
final class StorageStore {
    private static JSONObject mem;
    private static JSONObject pageSnap;
    private static final Map<String, String> session = new HashMap<>();

    private StorageStore() {}

    private static File file(Context ctx) {
        return new File(ctx.getFilesDir(), "kv.json");
    }

    private static void ensureLoaded(Context ctx) {
        if (mem != null) return;
        mem = new JSONObject();
        File f = file(ctx);
        if (f.exists()) {
            try (FileInputStream in = new FileInputStream(f)) {
                ByteArrayOutputStream bos = new ByteArrayOutputStream();
                byte[] buf = new byte[8192];
                int n;
                while ((n = in.read(buf)) > 0) bos.write(buf, 0, n);
                mem = new JSONObject(new String(bos.toByteArray(), StandardCharsets.UTF_8));
            } catch (Exception e) {
                mem = new JSONObject();
            }
        }
    }

    private static void persist(Context ctx) {
        File f = file(ctx);
        File tmp = new File(ctx.getFilesDir(), "kv.json.tmp");
        try (FileOutputStream out = new FileOutputStream(tmp)) {
            out.write(mem.toString().getBytes(StandardCharsets.UTF_8));
            out.flush();
            out.getFD().sync();
        } catch (Exception e) {
            return;
        }
        if (!tmp.renameTo(f)) {
            try {
                //noinspection ResultOfMethodCallIgnored
                f.delete();
                //noinspection ResultOfMethodCallIgnored
                tmp.renameTo(f);
            } catch (Exception ignored) {
            }
        }
    }

    private static JSONObject copyOf(JSONObject src) {
        JSONObject out = new JSONObject();
        Iterator<String> it = src.keys();
        while (it.hasNext()) {
            String k = it.next();
            try {
                out.put(k, src.getString(k));
            } catch (Exception ignored) {
            }
        }
        return out;
    }

    /** Snapshot for a background page (does not change what the visible page is believed to know). */
    static synchronized JSONObject snapshot(Context ctx) {
        ensureLoaded(ctx);
        return copyOf(mem);
    }

    /** Snapshot for the visible page; becomes the baseline for later background diffs. */
    static synchronized JSONObject mainSnapshot(Context ctx) {
        ensureLoaded(ctx);
        pageSnap = copyOf(mem);
        return copyOf(pageSnap);
    }

    static synchronized JSONObject sessionSnapshot() {
        JSONObject out = new JSONObject();
        for (Map.Entry<String, String> e : session.entrySet()) {
            try {
                out.put(e.getKey(), e.getValue());
            } catch (Exception ignored) {
            }
        }
        return out;
    }

    private static String prefixFor(String area) {
        if ("l".equals(area)) return "l:";
        if ("ss".equals(area)) return "ss:";
        return "s:";
    }

    static synchronized void applyOps(Context ctx, JSONArray ops, boolean fromBackground) {
        ensureLoaded(ctx);
        if (ops == null) return;
        boolean dirty = false;
        for (int i = 0; i < ops.length(); i++) {
            JSONObject o = ops.optJSONObject(i);
            if (o == null) continue;
            String area = o.optString("a", "s");
            String op = o.optString("op", "");
            String prefix = prefixFor(area);
            boolean sess = "ss".equals(area);
            try {
                if ("set".equals(op)) {
                    String k = prefix + o.getString("k");
                    String v = o.getString("v");
                    if (sess) session.put(k, v);
                    else {
                        mem.put(k, v);
                        if (!fromBackground && pageSnap != null) pageSnap.put(k, v);
                        dirty = true;
                    }
                } else if ("del".equals(op)) {
                    String k = prefix + o.getString("k");
                    if (sess) session.remove(k);
                    else if (mem.has(k)) {
                        mem.remove(k);
                        if (!fromBackground && pageSnap != null) pageSnap.remove(k);
                        dirty = true;
                    }
                } else if ("clear".equals(op)) {
                    if (sess) {
                        List<String> drop = new ArrayList<>();
                        for (String k : session.keySet()) if (k.startsWith(prefix)) drop.add(k);
                        for (String k : drop) session.remove(k);
                    } else {
                        List<String> drop = new ArrayList<>();
                        Iterator<String> it = mem.keys();
                        while (it.hasNext()) {
                            String k = it.next();
                            if (k.startsWith(prefix)) drop.add(k);
                        }
                        for (String k : drop) {
                            mem.remove(k);
                            if (!fromBackground && pageSnap != null) pageSnap.remove(k);
                            dirty = true;
                        }
                    }
                }
            } catch (Exception ignored) {
            }
        }
        if (dirty) persist(ctx);
    }

    /**
     * Ops that bring the visible page up to date after a background task wrote to the store.
     * Returns {"ops":[...]} or null when nothing changed.
     */
    static synchronized JSONObject takePageDiff() {
        if (mem == null) return null;
        if (pageSnap == null) pageSnap = copyOf(mem);
        JSONArray ops = new JSONArray();
        try {
            List<String> drop = new ArrayList<>();
            Iterator<String> old = pageSnap.keys();
            while (old.hasNext()) {
                String k = old.next();
                if (!mem.has(k)) drop.add(k);
            }
            for (String k : drop) {
                JSONObject o = new JSONObject();
                o.put("a", k.startsWith("l:") ? "l" : "s");
                o.put("op", "del");
                o.put("k", k.substring(2));
                ops.put(o);
                pageSnap.remove(k);
            }
            Iterator<String> now = mem.keys();
            while (now.hasNext()) {
                String k = now.next();
                String v = mem.optString(k, null);
                if (v == null) continue;
                if (!pageSnap.has(k) || !v.equals(pageSnap.optString(k, null))) {
                    JSONObject o = new JSONObject();
                    o.put("a", k.startsWith("l:") ? "l" : "s");
                    o.put("op", "set");
                    o.put("k", k.substring(2));
                    o.put("v", v);
                    ops.put(o);
                    pageSnap.put(k, v);
                }
            }
        } catch (Exception ignored) {
        }
        if (ops.length() == 0) return null;
        JSONObject out = new JSONObject();
        try {
            out.put("ops", ops);
        } catch (Exception ignored) {
        }
        return out;
    }
}
