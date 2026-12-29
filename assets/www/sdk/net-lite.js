/*
 * Sarathi Studio standalone shell: native fetch (no CORS) on top of the Android bridge.
 * Mirrors the AntiGem SDK behaviour: external http(s) requests go through the native HTTP stack;
 * own-origin / data / blob URLs keep using the WebView's built-in fetch.
 */
(function () {
  'use strict';
  var G = window;
  var AG = G.__AG;
  if (!AG || AG._netLite) return;
  AG._netLite = true;

  var origFetch = G.fetch.bind(G);
  var NULL_BODY = { 101: 1, 204: 1, 205: 1, 304: 1 };

  function abortError() {
    try { return new DOMException('The operation was aborted.', 'AbortError'); }
    catch (e) { var err = new Error('The operation was aborted.'); err.name = 'AbortError'; return err; }
  }
  function rid() { return Math.random().toString(36).slice(2) + Date.now().toString(36); }
  function isOwn(u) { return u.origin === location.origin || u.protocol === 'data:' || u.protocol === 'blob:'; }
  function toHeaders(list) {
    var h = new Headers();
    (list || []).forEach(function (p) { try { h.append(p[0], p[1]); } catch (e) {} });
    return h;
  }

  async function nativeFetch(input, init) {
    init = init || {};
    var req = new Request(input, init);
    var url = new URL(req.url);
    if (isOwn(url)) return origFetch(input, init);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') throw new TypeError('Failed to fetch: unsupported scheme ' + url.protocol);
    var signal = req.signal;
    if (signal && signal.aborted) throw abortError();

    var headers = [];
    req.headers.forEach(function (v, k) { headers.push([k, v]); });
    if (init.headers) {
      try { new Headers(init.headers).forEach(function (v, k) { if (!req.headers.has(k)) headers.push([k, v]); }); } catch (e) {}
    }
    var body = '';
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      var buf = await req.arrayBuffer();
      if (buf.byteLength) body = AG.b64encode(buf);
    }

    var id = rid();
    var onAbort = function () { AG.send('net.abort', { rid: id }); };
    if (signal) signal.addEventListener('abort', onAbort);
    var meta;
    try {
      meta = await AG.call('net.fetch', {
        rid: id, url: url.href, method: req.method, headers: headers, body: body,
        redirect: req.redirect, credentials: req.credentials
      });
    } catch (e) {
      if (signal) signal.removeEventListener('abort', onAbort);
      if (e && e.name === 'AbortError') throw abortError();
      throw new TypeError(e && e.message ? e.message : 'Failed to fetch');
    }
    if (signal) signal.removeEventListener('abort', onAbort);
    if (signal && signal.aborted) throw abortError();

    var bytes = meta.body ? AG.b64decode(meta.body) : new Uint8Array(0);
    var status = meta.status;
    var resp = new Response(NULL_BODY[status] ? null : bytes, {
      status: status >= 200 && status <= 599 ? status : 200,
      statusText: meta.statusText || '',
      headers: toHeaders(meta.headers)
    });
    try {
      Object.defineProperty(resp, 'url', { value: meta.url || url.href });
      Object.defineProperty(resp, 'redirected', { value: !!meta.redirected });
    } catch (e) {}
    return resp;
  }

  AG.define(G, 'fetch', nativeFetch);
})();
