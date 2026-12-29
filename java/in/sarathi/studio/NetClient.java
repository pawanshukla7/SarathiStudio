package in.sarathi.studio;

import android.os.Build;

import org.json.JSONArray;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.zip.GZIPInputStream;

/** Minimal native HTTP client for AntiGem's net.fetch: no CORS, any header, redirects, abort support. */
final class NetClient {
    static final class Result {
        int status;
        String statusText;
        String url;
        boolean redirected;
        List<String[]> headers = new ArrayList<>();
        byte[] body;
    }

    static final class Aborted extends Exception {
        Aborted() {
            super("aborted");
        }
    }

    private static final Map<String, HttpURLConnection> active = new ConcurrentHashMap<>();
    private static final Set<String> aborted = ConcurrentHashMap.newKeySet();

    private NetClient() {}

    static void abort(String rid) {
        if (rid == null) return;
        aborted.add(rid);
        HttpURLConnection c = active.get(rid);
        if (c != null) {
            try {
                c.disconnect();
            } catch (Exception ignored) {
            }
        }
    }

    private static void forget(String rid) {
        active.remove(rid);
        aborted.remove(rid);
    }

    static Result fetch(String rid, String urlStr, String method, JSONArray headers, byte[] body, String redirectMode) throws Exception {
        String currentUrl = urlStr;
        String currentMethod = (method == null || method.isEmpty()) ? "GET" : method.toUpperCase(Locale.US);
        byte[] currentBody = body;
        boolean redirected = false;
        String mode = redirectMode == null ? "follow" : redirectMode;
        try {
            for (int hop = 0; hop <= 6; hop++) {
                if (aborted.contains(rid)) throw new Aborted();
                URL u = new URL(currentUrl);
                String proto = u.getProtocol().toLowerCase(Locale.US);
                if (!proto.equals("http") && !proto.equals("https")) {
                    throw new IOException("Unsupported scheme: " + proto);
                }
                HttpURLConnection c = (HttpURLConnection) u.openConnection();
                active.put(rid, c);
                try {
                    c.setInstanceFollowRedirects(false);
                    c.setConnectTimeout(20000);
                    c.setReadTimeout(300000);
                    c.setUseCaches(false);
                    c.setRequestMethod(currentMethod);
                    boolean hasUA = false;
                    boolean hasAccept = false;
                    if (headers != null) {
                        for (int i = 0; i < headers.length(); i++) {
                            JSONArray pair = headers.optJSONArray(i);
                            if (pair == null || pair.length() < 2) continue;
                            String k = pair.optString(0);
                            String v = pair.optString(1);
                            if (k == null || k.isEmpty()) continue;
                            String kl = k.toLowerCase(Locale.US);
                            if (kl.equals("host") || kl.equals("content-length") || kl.equals("connection") || kl.equals("accept-encoding")) continue;
                            if (kl.equals("user-agent")) hasUA = true;
                            if (kl.equals("accept")) hasAccept = true;
                            try {
                                c.setRequestProperty(k, v);
                            } catch (Exception ignored) {
                            }
                        }
                    }
                    if (!hasUA) c.setRequestProperty("User-Agent", "Mozilla/5.0 (Linux; Android " + Build.VERSION.SDK_INT + "; Mobile) SarathiStudio/1.0");
                    if (!hasAccept) c.setRequestProperty("Accept", "*/*");
                    c.setRequestProperty("Accept-Encoding", "identity");

                    boolean writeBody = currentBody != null && !"GET".equals(currentMethod) && !"HEAD".equals(currentMethod);
                    if (writeBody || "POST".equals(currentMethod) || "PUT".equals(currentMethod) || "PATCH".equals(currentMethod)) {
                        c.setDoOutput(true);
                        try (OutputStream os = c.getOutputStream()) {
                            if (writeBody) os.write(currentBody);
                            os.flush();
                        }
                    }

                    int status = c.getResponseCode();
                    if (aborted.contains(rid)) throw new Aborted();
                    String statusText = c.getResponseMessage() == null ? "" : c.getResponseMessage();
                    List<String[]> outHeaders = new ArrayList<>();
                    Map<String, List<String>> hf = c.getHeaderFields();
                    if (hf != null) {
                        for (Map.Entry<String, List<String>> e : hf.entrySet()) {
                            if (e.getKey() == null || e.getValue() == null) continue;
                            String key = e.getKey().toLowerCase(Locale.US);
                            for (String v : e.getValue()) outHeaders.add(new String[] {key, v});
                        }
                    }

                    boolean isRedirect = status == 301 || status == 302 || status == 303 || status == 307 || status == 308;
                    String location = c.getHeaderField("Location");
                    if (isRedirect && location != null && !location.isEmpty() && !"manual".equals(mode) && !"error".equals(mode)) {
                        if (hop == 6) throw new IOException("Too many redirects");
                        String next = new URL(u, location).toString();
                        String np = new URL(next).getProtocol().toLowerCase(Locale.US);
                        if (!np.equals("http") && !np.equals("https")) throw new IOException("Redirect to unsupported scheme");
                        boolean toGet = status == 303 || ((status == 301 || status == 302) && "POST".equals(currentMethod));
                        if (toGet) {
                            currentMethod = "GET";
                            currentBody = null;
                        }
                        currentUrl = next;
                        redirected = true;
                        continue;
                    }

                    InputStream stream = status >= 400 ? c.getErrorStream() : c.getInputStream();
                    byte[] data;
                    if (stream == null) {
                        data = new byte[0];
                    } else {
                        String enc = c.getContentEncoding();
                        if (enc != null && enc.toLowerCase(Locale.US).contains("gzip")) {
                            stream = new GZIPInputStream(stream);
                        }
                        data = readAll(stream);
                    }
                    if (aborted.contains(rid)) throw new Aborted();
                    Result r = new Result();
                    r.status = status;
                    r.statusText = statusText;
                    r.url = currentUrl;
                    r.redirected = redirected;
                    r.headers = outHeaders;
                    r.body = data;
                    return r;
                } finally {
                    active.remove(rid, c);
                    try {
                        c.disconnect();
                    } catch (Exception ignored) {
                    }
                }
            }
            throw new IOException("Too many redirects");
        } catch (Aborted a) {
            throw a;
        } catch (Exception e) {
            if (aborted.contains(rid)) throw new Aborted();
            throw e;
        } finally {
            forget(rid);
        }
    }

    private static byte[] readAll(InputStream in) throws IOException {
        try (InputStream s = in) {
            ByteArrayOutputStream bos = new ByteArrayOutputStream();
            byte[] buf = new byte[16384];
            int n;
            while ((n = s.read(buf)) > 0) {
                bos.write(buf, 0, n);
            }
            return bos.toByteArray();
        }
    }
}
