package in.sarathi.studio;

import android.content.Context;
import android.net.Uri;
import android.webkit.WebResourceResponse;

import java.io.ByteArrayInputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.util.Locale;

/** Serves bundled web assets and app files for https://appassets.androidplatform.net/ inside the WebView. */
final class AssetServer {
    static final String HOST = "appassets.androidplatform.net";
    static final String BASE = "https://" + HOST + "/";

    private AssetServer() {}

    static WebResourceResponse intercept(Context ctx, Uri uri) {
        if (uri == null || !"https".equals(uri.getScheme()) || !HOST.equals(uri.getHost())) return null;
        String path = uri.getPath();
        if (path == null || path.isEmpty()) path = "/";
        try {
            if (path.equals("/_antigem/ui.css")) {
                InputStream in = ctx.getAssets().open("www/sdk/ui.css");
                return new WebResourceResponse("text/css", "utf-8", in);
            }
            if (path.equals("/_antigem/fs")) {
                String p = uri.getQueryParameter("p");
                if (p == null) return notFound();
                File f = FsStore.resolve(ctx, p);
                if (!f.exists() || !f.isFile()) return notFound();
                return new WebResourceResponse(mime(f.getName()), isText(f.getName()) ? "utf-8" : null, new FileInputStream(f));
            }
            if (path.equals("/")) path = "/index.html";
            if (path.contains("..")) return notFound();
            InputStream in = ctx.getAssets().open("www" + path);
            return new WebResourceResponse(mime(path), isText(path) ? "utf-8" : null, in);
        } catch (Exception e) {
            return notFound();
        }
    }

    private static WebResourceResponse notFound() {
        return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", null, new ByteArrayInputStream(new byte[0]));
    }

    private static boolean isText(String name) {
        String m = mime(name);
        return m.startsWith("text/") || m.equals("application/json") || m.equals("application/javascript") || m.equals("image/svg+xml");
    }

    static String mime(String name) {
        String n = name.toLowerCase(Locale.US);
        int q = n.indexOf('?');
        if (q >= 0) n = n.substring(0, q);
        if (n.endsWith(".html") || n.endsWith(".htm")) return "text/html";
        if (n.endsWith(".js") || n.endsWith(".mjs")) return "text/javascript";
        if (n.endsWith(".css")) return "text/css";
        if (n.endsWith(".json")) return "application/json";
        if (n.endsWith(".png")) return "image/png";
        if (n.endsWith(".jpg") || n.endsWith(".jpeg")) return "image/jpeg";
        if (n.endsWith(".webp")) return "image/webp";
        if (n.endsWith(".gif")) return "image/gif";
        if (n.endsWith(".svg")) return "image/svg+xml";
        if (n.endsWith(".ico")) return "image/x-icon";
        if (n.endsWith(".txt") || n.endsWith(".md")) return "text/plain";
        if (n.endsWith(".mp4")) return "video/mp4";
        if (n.endsWith(".mp3")) return "audio/mpeg";
        if (n.endsWith(".wav")) return "audio/wav";
        if (n.endsWith(".pdf")) return "application/pdf";
        if (n.endsWith(".csv")) return "text/csv";
        if (n.endsWith(".xml")) return "application/xml";
        return "application/octet-stream";
    }

    static byte[] readAll(InputStream in) throws IOException {
        try {
            java.io.ByteArrayOutputStream bos = new java.io.ByteArrayOutputStream();
            byte[] buf = new byte[8192];
            int n;
            while ((n = in.read(buf)) > 0) bos.write(buf, 0, n);
            return bos.toByteArray();
        } finally {
            try {
                in.close();
            } catch (Exception ignored) {
            }
        }
    }
}
