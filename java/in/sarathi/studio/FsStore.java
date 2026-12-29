package in.sarathi.studio;

import android.content.Context;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Comparator;
import java.util.List;

/** File helpers for the AntiGem.fs bridge. "data/..." maps to the app's private files dir. */
final class FsStore {
    private FsStore() {}

    static final class FsError extends Exception {
        final String name;

        FsError(String name, String message) {
            super(message);
            this.name = name;
        }
    }

    static File root(Context ctx) {
        return ctx.getFilesDir();
    }

    static File resolve(Context ctx, String path) throws FsError {
        if (path == null) throw new FsError("TypeError", "Invalid path");
        String p = path.trim().replace('\\', '/');
        if (p.isEmpty()) throw new FsError("TypeError", "Invalid path");
        File root = root(ctx);
        File target;
        if (p.equals("data")) {
            target = root;
        } else if (p.startsWith("data/")) {
            target = new File(root, p.substring(5));
        } else if (p.equals("~")) {
            target = root;
        } else if (p.startsWith("~/")) {
            target = new File(root, p.substring(2));
        } else if (p.startsWith("/")) {
            target = new File(p);
        } else {
            target = new File(root, p);
        }
        try {
            String canonRoot = root.getCanonicalPath();
            String canon = target.getCanonicalPath();
            if (!canon.equals(canonRoot) && !canon.startsWith(canonRoot + File.separator)) {
                File ext = ctx.getExternalFilesDir(null);
                boolean inExt = false;
                if (ext != null) {
                    String canonExt = ext.getCanonicalPath();
                    inExt = canon.equals(canonExt) || canon.startsWith(canonExt + File.separator);
                }
                if (!inExt) throw new FsError("NotAllowedError", "Path outside the app folder: " + path);
            }
            return new File(canon);
        } catch (IOException e) {
            throw new FsError("TypeError", "Invalid path: " + path);
        }
    }

    static String displayPath(Context ctx, File f) {
        try {
            String rootPath = root(ctx).getCanonicalPath();
            String p = f.getCanonicalPath();
            if (p.equals(rootPath)) return "data";
            if (p.startsWith(rootPath + File.separator)) return "data/" + p.substring(rootPath.length() + 1).replace(File.separatorChar, '/');
        } catch (IOException ignored) {
        }
        return f.getAbsolutePath();
    }

    static JSONObject entry(Context ctx, File f) throws Exception {
        JSONObject o = new JSONObject();
        o.put("name", f.getName());
        o.put("path", displayPath(ctx, f));
        o.put("type", f.isDirectory() ? "dir" : "file");
        o.put("size", f.isDirectory() ? 0 : f.length());
        o.put("mtime", f.lastModified());
        return o;
    }

    static byte[] readBytes(File f) throws IOException {
        try (FileInputStream in = new FileInputStream(f)) {
            ByteArrayOutputStream bos = new ByteArrayOutputStream();
            byte[] buf = new byte[16384];
            int n;
            while ((n = in.read(buf)) > 0) bos.write(buf, 0, n);
            return bos.toByteArray();
        }
    }

    static void writeBytes(File f, byte[] data, boolean append) throws FsError {
        File parent = f.getParentFile();
        if (parent != null && !parent.exists() && !parent.mkdirs() && !parent.isDirectory()) {
            throw new FsError("OperationError", "Cannot create folder: " + parent.getName());
        }
        if (f.isDirectory()) throw new FsError("InvalidStateError", "Is a directory");
        try (FileOutputStream out = new FileOutputStream(f, append)) {
            out.write(data);
            out.flush();
        } catch (IOException e) {
            throw new FsError("OperationError", e.getMessage() == null ? "Write failed" : e.getMessage());
        }
    }

    static JSONArray list(Context ctx, File dir) throws Exception {
        JSONArray arr = new JSONArray();
        if (!dir.exists() || !dir.isDirectory()) throw new FsError("NotFoundError", "No such folder");
        File[] files = dir.listFiles();
        if (files == null) return arr;
        Arrays.sort(files, new Comparator<File>() {
            @Override
            public int compare(File a, File b) {
                return a.getName().compareToIgnoreCase(b.getName());
            }
        });
        for (File f : files) arr.put(entry(ctx, f));
        return arr;
    }

    static void delete(File f, boolean recursive) throws FsError {
        if (!f.exists()) throw new FsError("NotFoundError", "No such file or folder");
        if (f.isDirectory()) {
            File[] kids = f.listFiles();
            if (kids != null && kids.length > 0 && !recursive) throw new FsError("InvalidStateError", "Folder is not empty");
            if (kids != null) {
                for (File k : kids) delete(k, true);
            }
        }
        if (!f.delete()) throw new FsError("OperationError", "Could not delete");
    }

    static void move(File from, File to) throws FsError {
        if (!from.exists()) throw new FsError("NotFoundError", "No such file or folder");
        File parent = to.getParentFile();
        if (parent != null && !parent.exists() && !parent.mkdirs() && !parent.isDirectory()) {
            throw new FsError("OperationError", "Cannot create destination folder");
        }
        if (from.renameTo(to)) return;
        try {
            if (from.isDirectory()) {
                throw new FsError("OperationError", "Could not move folder");
            }
            writeBytes(to, readBytes(from), false);
            //noinspection ResultOfMethodCallIgnored
            from.delete();
        } catch (IOException e) {
            throw new FsError("OperationError", "Could not move");
        }
    }

    static File importsDir(Context ctx) {
        File d = new File(ctx.getFilesDir(), "imports");
        //noinspection ResultOfMethodCallIgnored
        d.mkdirs();
        return d;
    }

    static String uniqueName(File dir, String name) {
        String clean = name == null ? "file" : name.replaceAll("[^A-Za-z0-9._-]", "_");
        if (clean.isEmpty() || clean.equals(".") || clean.equals("..")) clean = "file";
        if (!new File(dir, clean).exists()) return clean;
        int dot = clean.lastIndexOf('.');
        String base = dot > 0 ? clean.substring(0, dot) : clean;
        String ext = dot > 0 ? clean.substring(dot) : "";
        for (int i = 1; i < 10000; i++) {
            String cand = base + "-" + i + ext;
            if (!new File(dir, cand).exists()) return cand;
        }
        return "file-" + System.currentTimeMillis();
    }

    static List<File> unusedList() {
        return new ArrayList<>();
    }
}
