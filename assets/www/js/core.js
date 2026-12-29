// Sarathi Studio — shared engine (used by the UI and by background.js)
// No UI code in this file: it must run in the invisible background page too.

export const KEY = 'sarathi.v1';
export const APP_VERSION = '1.1.0';
export const ALERT_CHANNEL = 'sarathi-alerts';

export const AI_PROVIDERS = {
  ollama: {
    label: 'Ollama (Local)',
    baseUrl: 'http://127.0.0.1:11434',
    model: 'llama3.2:1b',
    needsKey: false,
  },
  openai: {
    label: 'OpenAI',
    baseUrl: 'https://api.openai.com/v1',
    model: 'gpt-4o-mini',
    needsKey: true,
  },
  openrouter: {
    label: 'OpenRouter',
    baseUrl: 'https://openrouter.ai/api/v1',
    model: 'openai/gpt-4o-mini',
    needsKey: true,
  },
  groq: {
    label: 'Groq',
    baseUrl: 'https://api.groq.com/openai/v1',
    model: 'llama-3.3-70b-versatile',
    needsKey: true,
  },
  gemini: {
    label: 'Google Gemini',
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta',
    model: 'gemini-2.0-flash',
    needsKey: true,
  },
  anthropic: {
    label: 'Anthropic Claude',
    baseUrl: 'https://api.anthropic.com/v1',
    model: 'claude-3-5-haiku-latest',
    needsKey: true,
  },
  custom: {
    label: 'Custom / Local API',
    baseUrl: '',
    model: '',
    needsKey: false,
  },
};

export const OLLAMA_QUICK_MODELS = [
  'llama3.2:1b',
  'qwen2.5:0.5b',
  'gemma2:2b',
  'phi3:mini',
  'tinyllama',
];

export const BUILTIN_PROMPTS = [
  {
    id: 'builtin-script',
    name: '5-beat balanced script',
    category: 'Script',
    content:
      'You are a balanced Hindi news explainer writer for a family-friendly political and policy video page. ' +
      'Topic: {{topic}}. Write a 45-second voiceover script in Hinglish (Devanagari with common English words) with exactly 5 beats: ' +
      'Hook, Fact, Both sides, Public impact, CTA question. Rules: factual, neutral, no personal attacks, no defamation, ' +
      'no unverified claims, no links. Keep each beat 1–2 short sentences. End with a neutral question for comments.',
  },
  {
    id: 'builtin-caption',
    name: 'Hinglish caption + hashtags',
    category: 'Caption',
    content:
      'Topic: {{topic}}. Write a balanced, factual Facebook/Instagram caption in Hinglish (Devanagari with common English words), ' +
      '70–110 words. Structure: relatable opening, why it matters, one line for each side, a constructive closing question. ' +
      'No links, no personal attacks, no unverified numbers. End with exactly 5 relevant Hindi hashtags.',
  },
  {
    id: 'builtin-myth',
    name: 'Myth vs fact checker',
    category: 'Research',
    content:
      'Topic: {{topic}}. List 3 common claims about this topic. For each: mark it "Fact", "Myth" or "Needs verification (no reliable source yet)", ' +
      'give a one-line balanced explanation, and suggest what a citizen should check. Do not invent data, dates or quotes. Output in Hinglish.',
  },
  {
    id: 'builtin-headline',
    name: 'Headline to neutral draft',
    category: 'News',
    content:
      'Rewrite this headline as a neutral, non-clickbait Hinglish caption for a policy news page. Headline: {{topic}}. ' +
      'Add context only if it follows logically from the headline; otherwise say what is still unclear. 3–4 short lines, ' +
      'end with a question, then 5 hashtags. No links.',
  },
];

export function uid(prefix = 'id') {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export function defaultState() {
  return {
    version: 1,
    onboarded: false,
    settings: {
      lang: 'hi',
      demoPublish: true,
      failureAlerts: true,
      destructiveApproval: true,
      pinHash: null,
      voiceProfile: 'piper-hi',
      voiceRate: '+10%',
      email: '',
    },
    studio: {
      topic: '',
      tone: 'balanced',
      caption: '',
      hashtags: '',
      thumbTitle: '',
      thumbSubtitle: '',
      thumbBadge: 'तथ्य · नीति · जनहित',
      thumbStyle: 'saffron',
      lastThumb: '',
      voiceText: '',
      subText: '',
      srt: '',
    },
    ai: { draft: '', lastResponse: '', lastTask: '' },
    posts: [],
    feeds: [],
    feedItems: [],
    prompts: BUILTIN_PROMPTS.map((p) => ({ ...p, builtin: true })),
    macros: [],
    usage: [],
    audit: [],
    allow: { commands: [], domains: [] },
    deny: { commands: [], domains: [] },
    integrations: {
      notionToken: '',
      notionName: '',
      driveToken: '',
      driveName: '',
      githubToken: '',
    },
    githubLast: null,
    aiProvider: 'ollama',
    api: { baseUrl: '', apiKey: '', model: '' },
    activeModel: '',
    ollamaUrl: 'http://127.0.0.1:11434',
    ollamaModels: [],
    recording: null,
    lastReport: '',
    lastDigest: '',
  };
}

function arr(v) {
  return Array.isArray(v) ? v : [];
}

export function normalizeState(raw) {
  const d = defaultState();
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return d;
  const s = { ...d, ...raw, version: 1 };
  s.settings = { ...d.settings, ...(raw.settings && typeof raw.settings === 'object' ? raw.settings : {}) };
  s.studio = { ...d.studio, ...(raw.studio && typeof raw.studio === 'object' ? raw.studio : {}) };
  s.ai = { ...d.ai, ...(raw.ai && typeof raw.ai === 'object' ? raw.ai : {}) };
  s.integrations = {
    ...d.integrations,
    ...(raw.integrations && typeof raw.integrations === 'object' ? raw.integrations : {}),
  };
  s.allow = { commands: arr(raw.allow?.commands), domains: arr(raw.allow?.domains) };
  s.deny = { commands: arr(raw.deny?.commands), domains: arr(raw.deny?.domains) };
  s.posts = arr(raw.posts);
  s.feeds = arr(raw.feeds);
  s.feedItems = arr(raw.feedItems);
  s.prompts = Array.isArray(raw.prompts) ? raw.prompts : d.prompts;
  s.macros = arr(raw.macros);
  s.usage = arr(raw.usage);
  s.audit = arr(raw.audit);
  s.api = { ...d.api, ...(raw.api && typeof raw.api === 'object' ? raw.api : {}) };
  if (!AI_PROVIDERS[s.aiProvider]) s.aiProvider = d.aiProvider;
  s.ollamaModels = arr(raw.ollamaModels);
  if (typeof s.ollamaUrl !== 'string' || !/^https?:\/\//i.test(s.ollamaUrl)) s.ollamaUrl = d.ollamaUrl;
  if (s.settings.lang !== 'en' && s.settings.lang !== 'hi') s.settings.lang = 'hi';
  return s;
}

export function loadState() {
  try {
    return normalizeState(AntiGem.storage.get(KEY, null));
  } catch (e) {
    console.warn('State load failed', e);
    return defaultState();
  }
}

export function saveState(state) {
  try {
    AntiGem.storage.set(KEY, state);
  } catch (e) {
    console.warn('State save failed', e);
  }
}

export function addAudit(state, type, message, meta) {
  if (!Array.isArray(state.audit)) state.audit = [];
  state.audit.unshift({
    id: uid('aud'),
    ts: Date.now(),
    type,
    message,
    meta: meta || null,
  });
  if (state.audit.length > 240) state.audit.length = 240;
}

export function newPost(fields = {}) {
  const now = Date.now();
  return {
    id: uid('post'),
    title: '',
    caption: '',
    hashtags: '',
    platforms: ['facebook'],
    template: '',
    voice: '',
    subtitles: '',
    scheduledAt: null,
    status: 'draft',
    createdAt: now,
    updatedAt: now,
    submittedAt: null,
    approvedAt: null,
    publishedAt: null,
    attempts: 0,
    maxRetries: 3,
    nextAttemptAt: null,
    lastError: '',
    history: [],
    ...fields,
  };
}

export function findPost(state, id) {
  return state.posts.find((p) => p.id === id) || null;
}

// ---------- permissions & notifications ----------

export async function ensurePermission(name) {
  try {
    if (AntiGem.permissions.query(name) === 'granted') return true;
    return (await AntiGem.permissions.request(name)) === 'granted';
  } catch (e) {
    console.warn('Permission check failed', name, e);
    return false;
  }
}

let channelPromise = null;

async function ensureChannel() {
  if (!channelPromise) {
    channelPromise = AntiGem.notify
      .channel({
        id: ALERT_CHANNEL,
        name: 'Sarathi alerts',
        description: 'Publish failures, digests and macro alerts',
        importance: 'high',
      })
      .catch((e) => {
        channelPromise = null;
        throw e;
      });
  }
  return channelPromise;
}

// Tries the app's own channel first, then AntiGem's default channel. Never throws.
export async function showNotification(opts) {
  try {
    await ensureChannel();
    return await AntiGem.notify.show({ channel: ALERT_CHANNEL, ...opts });
  } catch (e) {
    try {
      return await AntiGem.notify.show(opts);
    } catch (e2) {
      console.warn('Notification skipped', e2?.message || e2);
      return null;
    }
  }
}

export async function registerBackgroundTasks() {
  try {
    if (AntiGem.permissions.query('background') !== 'granted') return { ok: false, reason: 'permission' };
    const scheduler = await AntiGem.background.register('sarathi-scheduler', { every: '15m' });
    const macros = await AntiGem.background.register('sarathi-macros', { every: '15m' });
    return { ok: true, tasks: [scheduler, macros] };
  } catch (e) {
    console.warn('Background registration failed', e);
    return { ok: false, reason: 'error', error: e?.message || String(e) };
  }
}

// Exact alarm for the next due post, so a 08:00 / 20:00 IST slot publishes on time
// instead of waiting for the next 15-minute tick. Safe to call after any schedule change.
export async function syncDueAlarm(state) {
  try {
    if (AntiGem.permissions.query('background') !== 'granted') return { ok: false, reason: 'permission' };
    const now = Date.now();
    let next = Infinity;
    for (const p of state.posts) {
      if (p.status !== 'scheduled') continue;
      for (const ts of [p.scheduledAt, p.nextAttemptAt]) {
        const n = Number(ts) || 0;
        if (n > now + 1200 && n < next) next = n;
      }
    }
    if (next === Infinity) {
      await AntiGem.background.cancel('sarathi-due');
      return { ok: true, at: null };
    }
    const task = await AntiGem.background.register('sarathi-due', { at: next });
    return { ok: true, at: next, task };
  } catch (e) {
    console.warn('Due alarm registration failed', e);
    return { ok: false, reason: 'error', error: e?.message || String(e) };
  }
}

export async function cancelAllBackground() {
  try {
    await AntiGem.background.cancel();
  } catch (e) {
    /* no background permission — nothing to cancel */
  }
}

// ---------- safety lists & gate ----------

export function hostOf(url) {
  try {
    return new URL(url).hostname.toLowerCase();
  } catch (e) {
    return '';
  }
}

export function domainMatches(host, rule) {
  let r = String(rule || '').trim().toLowerCase();
  r = r.replace(/^https?:\/\//, '').split('/')[0].split(':')[0];
  if (r.startsWith('*.')) r = r.slice(2);
  if (!r || !host) return false;
  return host === r || host.endsWith('.' + r);
}

export function domainInList(host, list) {
  return arr(list).some((rule) => domainMatches(host, rule));
}

const DESTRUCTIVE_CMD = new RegExp(
  '(^|\\s)(rm\\s+-[a-z]*[rf][a-z]*|rm\\s+--force|mkfs(\\.[a-z0-9]+)?|dd\\s+if=|drop\\s+(table|database)|truncate|shutdown|reboot|format\\s+[a-z]:|git\\s+push\\s+--force|git\\s+reset\\s+--hard|chmod\\s+-R\\s+777)(\\s|$)|\\bdelete\\b.*\\ball\\b|\\bclear\\b.*\\b(all|audit)\\b',
  'i',
);

export function checkGate(state, input) {
  const raw = String(input || '').trim();
  if (!raw) return { decision: 'approval', kind: 'command', target: '' };
  const low = raw.toLowerCase();
  const looksUrl = /^https?:\/\//i.test(raw) || /^(localhost|127\.\d[\d.]*|[\w-]+(\.[\w-]+)+)(:\d+)?(\/|$)/i.test(raw);
  if (looksUrl) {
    const host = hostOf(/^https?:\/\//i.test(raw) ? raw : 'http://' + raw);
    if (domainInList(host, state.deny.domains)) return { decision: 'blocked', kind: 'domain', target: host };
    if (domainInList(host, state.allow.domains)) return { decision: 'allowed', kind: 'domain', target: host };
    return { decision: 'approval', kind: 'domain', target: host };
  }
  const inList = (list) =>
    arr(list).some((rule) => {
      const r = String(rule).trim().toLowerCase();
      return r && (low === r || low.includes(r));
    });
  if (inList(state.deny.commands)) return { decision: 'blocked', kind: 'command', target: raw };
  if (inList(state.allow.commands)) return { decision: 'allowed', kind: 'command', target: raw };
  if (DESTRUCTIVE_CMD.test(raw)) return { decision: 'approval', kind: 'command', target: raw };
  return { decision: 'allowed', kind: 'command', target: raw };
}

// Every remote request made by the app goes through this deny-list check.
export async function safeFetch(state, url, opts) {
  let parsed;
  try {
    parsed = new URL(url);
  } catch (e) {
    const err = new TypeError('Invalid URL');
    throw err;
  }
  const host = parsed.hostname.toLowerCase();
  if (domainInList(host, state.deny.domains)) {
    addAudit(state, 'safety_blocked', `Blocked request to ${host}`);
    saveState(state);
    const err = new Error(`Blocked by deny list: ${host}`);
    err.name = 'NotAllowedError';
    throw err;
  }
  return fetch(url, opts);
}

// ---------- publishing & scheduler ----------

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export function retryDelayMs(attempt) {
  return Math.min(60, 5 * Math.pow(2, Math.max(0, (Number(attempt) || 1) - 1))) * 60000;
}

async function dispatchPublish(state, post) {
  if (state.settings.demoPublish) {
    await wait(180);
    return { demo: true, ref: 'demo-' + Date.now().toString(36) };
  }
  // Phase 1 is deliberately offline-first: no unverified auto-posting.
  // Real adapters (Meta Graph / YouTube Data API) plug in here once OAuth is configured.
  throw new Error('Real publishing adapter is not configured. Turn on Demo publish in Integrations, or connect the platform APIs.');
}

export async function publishPost(state, post, { source = 'manual' } = {}) {
  if (!post || post.status !== 'scheduled') {
    return { ok: false, error: 'Post is not approved/scheduled', notReady: true };
  }
  const maxAttempts = Math.max(1, Number(post.maxRetries) || 3);
  post.attempts = (Number(post.attempts) || 0) + 1;
  post.updatedAt = Date.now();
  if (!Array.isArray(post.history)) post.history = [];
  try {
    const res = await dispatchPublish(state, post);
    post.status = 'published';
    post.publishedAt = Date.now();
    post.nextAttemptAt = null;
    post.lastError = '';
    post.attempts = 0;
    post.history.unshift({ ts: Date.now(), ok: true, demo: !!res.demo, ref: res.ref, source });
    if (post.history.length > 15) post.history.length = 15;
    addAudit(state, 'publish', `Published: ${post.title} (${post.platforms.join(', ')})${res.demo ? ' [demo]' : ''}`);
    saveState(state);
    return { ok: true, demo: !!res.demo, ref: res.ref };
  } catch (e) {
    const msg = e?.message || String(e);
    post.lastError = msg;
    post.history.unshift({ ts: Date.now(), ok: false, error: msg, attempt: post.attempts, source });
    if (post.history.length > 15) post.history.length = 15;
    const terminal = post.attempts >= maxAttempts;
    if (terminal) {
      post.status = 'failed';
      post.nextAttemptAt = null;
      addAudit(state, 'publish_failed', `Publish failed after ${post.attempts} attempts: ${post.title} — ${msg}`);
    } else {
      post.status = 'scheduled';
      post.nextAttemptAt = Date.now() + retryDelayMs(post.attempts);
      addAudit(state, 'publish_failed', `Publish failed: ${post.title} — ${msg}; retry ${post.attempts + 1}/${maxAttempts} scheduled`);
    }
    saveState(state);
    if (state.settings.failureAlerts) {
      const hi = state.settings.lang === 'hi';
      await showNotification({
        id: 'post-fail-' + String(post.id).slice(0, 70),
        title: hi ? 'पब्लिश फेल' : 'Publish failed',
        body: `${post.title}: ${msg}`,
        color: '#B3261E',
      });
    }
    return { ok: false, error: msg, terminal };
  }
}

// Publishes every due, already-approved post. Safe to call from the background page.
export async function runScheduler(state, { source = 'manual', now = Date.now() } = {}) {
  const due = state.posts
    .filter(
      (p) =>
        p.status === 'scheduled' &&
        p.scheduledAt &&
        Number(p.scheduledAt) <= now &&
        (!p.nextAttemptAt || Number(p.nextAttemptAt) <= now),
    )
    .sort((a, b) => Number(a.scheduledAt) - Number(b.scheduledAt));
  let published = 0;
  let failed = 0;
  let retryScheduled = 0;
  let attempted = 0;
  for (const post of due) {
    if (post.status !== 'scheduled') continue;
    const r = await publishPost(state, post, { source });
    attempted++;
    if (r.ok) published++;
    else {
      failed++;
      if (!r.terminal) retryScheduled++;
    }
  }
  saveState(state);
  return { due: due.length, attempted, published, failed, retryScheduled };
}

export async function publishNow(state, post, { source = 'manual' } = {}) {
  return publishPost(state, post, { source });
}

export function approvePost(state, post) {
  if (!post || post.status !== 'pending_approval') return false;
  post.status = 'scheduled';
  post.approvedAt = Date.now();
  post.updatedAt = Date.now();
  post.attempts = 0;
  post.lastError = '';
  post.nextAttemptAt = null;
  addAudit(state, 'approve', `Approved & scheduled: ${post.title}`);
  saveState(state);
  return true;
}

export function submitPost(state, post) {
  if (!post) return false;
  post.status = 'pending_approval';
  post.submittedAt = Date.now();
  post.updatedAt = Date.now();
  post.attempts = 0;
  post.lastError = '';
  post.nextAttemptAt = null;
  addAudit(state, 'submit', `Submitted for approval: ${post.title}`);
  saveState(state);
  return true;
}

export function rejectPost(state, post) {
  if (!post || post.status !== 'pending_approval') return false;
  post.status = 'rejected';
  post.rejectedAt = Date.now();
  post.updatedAt = Date.now();
  addAudit(state, 'reject', `Rejected: ${post.title}`);
  saveState(state);
  return true;
}

export function retryFailedPost(state, post) {
  if (!post || post.status !== 'failed') return false;
  post.status = 'scheduled';
  post.attempts = 0;
  post.lastError = '';
  post.nextAttemptAt = null;
  post.scheduledAt = Date.now();
  post.updatedAt = Date.now();
  addAudit(state, 'retry', `Retry approved: ${post.title}`);
  saveState(state);
  return true;
}

// ---------- RSS & digest ----------

export function parseFeedXml(xml) {
  const doc = new DOMParser().parseFromString(xml, 'application/xml');
  if (doc.querySelector('parsererror')) throw new Error('Invalid feed XML');
  const pick = (el, tags) => {
    for (const tag of tags) {
      const n = el.getElementsByTagName(tag)[0];
      if (n && n.textContent && n.textContent.trim()) return n.textContent.trim();
    }
    return '';
  };
  const out = [];
  const rssItems = [...doc.getElementsByTagName('item')];
  if (rssItems.length) {
    for (const it of rssItems.slice(0, 20)) {
      const title = pick(it, ['title']);
      if (!title) continue;
      const link = pick(it, ['link', 'guid']);
      const date = pick(it, ['pubDate', 'dc:date', 'date']);
      const ts = Date.parse(date);
      out.push({ title, link, publishedAt: Number.isFinite(ts) ? ts : 0 });
    }
    return out;
  }
  const entries = [...doc.getElementsByTagName('entry')];
  for (const ent of entries.slice(0, 20)) {
    const title = pick(ent, ['title']);
    if (!title) continue;
    let link = '';
    const links = [...ent.getElementsByTagName('link')];
    const alt = links.find((l) => l.getAttribute('rel') !== 'self') || links[0];
    if (alt) link = alt.getAttribute('href') || alt.textContent.trim();
    if (!link) link = pick(ent, ['id']);
    const date = pick(ent, ['published', 'updated']);
    const ts = Date.parse(date);
    out.push({ title, link, publishedAt: Number.isFinite(ts) ? ts : 0 });
  }
  return out;
}

function noPermError(message) {
  const e = new Error(message || 'Permission not granted');
  e.name = 'NotAllowedError';
  return e;
}

export async function fetchFeed(state, feed) {
  if (!(await ensurePermission('network'))) throw noPermError('Network permission not granted');
  const res = await safeFetch(state, feed.url, {
    headers: { Accept: 'application/rss+xml, application/atom+xml, application/xml, text/xml, */*' },
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const text = await res.text();
  const items = parseFeedXml(text);
  if (!items.length) throw new Error('No items found in feed');
  return items.map((it) => ({
    id: uid('item'),
    feedId: feed.id,
    feedName: feed.name,
    title: it.title,
    link: it.link || '',
    publishedAt: it.publishedAt || 0,
    fetchedAt: Date.now(),
  }));
}

export async function fetchAllFeeds(state, { feedId = null } = {}) {
  const feeds = state.feeds.filter((f) => !feedId || f.id === feedId);
  if (!feeds.length) return { added: 0, errors: [], items: state.feedItems };
  if (!(await ensurePermission('network'))) throw noPermError('Network permission not granted');
  let added = 0;
  const errors = [];
  const existingKeys = new Set(state.feedItems.map((it) => `${it.feedId}|${it.title}|${it.link || ''}`));
  const fresh = [];
  for (const feed of feeds) {
    try {
      const items = await fetchFeed(state, feed);
      feed.lastFetchedAt = Date.now();
      feed.lastError = '';
      for (const it of items) {
        const k = `${it.feedId}|${it.title}|${it.link || ''}`;
        if (existingKeys.has(k)) continue;
        existingKeys.add(k);
        fresh.push(it);
        added++;
      }
    } catch (e) {
      const msg = e?.message || String(e);
      feed.lastError = msg;
      errors.push({ feedId: feed.id, name: feed.name, error: msg });
    }
  }
  fresh.sort((a, b) => (b.publishedAt || b.fetchedAt) - (a.publishedAt || a.fetchedAt));
  state.feedItems = [...fresh, ...state.feedItems]
    .sort((a, b) => (b.publishedAt || b.fetchedAt) - (a.publishedAt || a.fetchedAt))
    .slice(0, 80);
  addAudit(state, 'rss', `RSS fetch: ${added} new item(s), ${errors.length} feed error(s)`);
  saveState(state);
  return { added, errors, items: state.feedItems };
}

export function buildDigest(state, limit = 5, title = 'News digest') {
  const items = [...state.feedItems]
    .sort((a, b) => (b.publishedAt || b.fetchedAt) - (a.publishedAt || a.fetchedAt))
    .slice(0, limit);
  const lines = [];
  const textLines = [`📰 ${title}`, ''];
  items.forEach((it, i) => {
    lines.push(`${i + 1}. ${it.title}`);
    textLines.push(`${i + 1}. ${it.title}`);
    textLines.push(`   — ${it.feedName}`);
    if (it.link) textLines.push(`   ${it.link}`);
  });
  if (!items.length) textLines.push('—');
  return { title, items, lines, text: textLines.join('\n') };
}

// ---------- local AI (Ollama on the phone) ----------

export function estimateTokens(text) {
  return Math.max(1, Math.ceil(String(text || '').length / 4));
}

function ollamaBase(state) {
  return String(state.ollamaUrl || 'http://127.0.0.1:11434').trim().replace(/\/+$/, '');
}

async function ollamaJson(state, path, init, timeoutMs = 120000) {
  if (!(await ensurePermission('localhost'))) throw noPermError('Localhost permission not granted');
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(ollamaBase(state) + path, { ...init, signal: ctrl.signal });
    if (!res.ok) {
      let detail = '';
      try {
        detail = (await res.text()).slice(0, 160);
      } catch (e) {
        /* ignore */
      }
      throw new Error(`Ollama HTTP ${res.status}${detail ? ': ' + detail : ''}`);
    }
    return await res.json();
  } catch (e) {
    if (e?.name === 'AbortError') throw new Error('Ollama timed out');
    throw e;
  } finally {
    clearTimeout(timer);
  }
}

export async function listOllamaModels(state) {
  const data = await ollamaJson(state, '/api/tags', { method: 'GET' }, 20000);
  const models = (data.models || [])
    .map((m) => m.name || m.model)
    .filter(Boolean)
    .sort((a, b) => a.localeCompare(b));
  state.ollamaModels = models;
  if (!state.activeModel || !models.includes(state.activeModel)) state.activeModel = models[0] || '';
  saveState(state);
  return models;
}

export async function askOllama(state, prompt, { task = 'Quick chat', model = null } = {}) {
  const useModel = model || state.activeModel || state.ollamaModels[0];
  if (!useModel) throw new Error('No Ollama model selected');
  if (!(await ensurePermission('localhost'))) throw noPermError('Localhost permission not granted');
  const data = await ollamaJson(
    state,
    '/api/generate',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: useModel,
        prompt,
        stream: false,
        options: { temperature: 0.6, num_predict: 520 },
      }),
    },
    180000,
  );
  const text = String(data.response || '').trim();
  if (!text) throw new Error('Empty response from model');
  const usage = {
    id: uid('use'),
    ts: Date.now(),
    task,
    model: useModel,
    tokensIn: Number(data.prompt_eval_count) || estimateTokens(prompt),
    tokensOut: Number(data.eval_count) || estimateTokens(text),
    cost: 0,
  };
  state.usage.push(usage);
  if (state.usage.length > 200) state.usage.splice(0, state.usage.length - 200);
  addAudit(state, 'ai', `AI task: ${task} · ${useModel} · ${usage.tokensIn + usage.tokensOut} tokens`);
  saveState(state);
  return { text, usage };
}

// ---------- unified AI engine (Ollama local + saved API) ----------

export function aiProviderInfo(state) {
  return AI_PROVIDERS[state?.aiProvider] || AI_PROVIDERS.ollama;
}

export function aiReady(state) {
  const p = state?.aiProvider || 'ollama';
  if (p === 'ollama') {
    return !!(state.activeModel || (Array.isArray(state.ollamaModels) && state.ollamaModels[0]));
  }
  const info = AI_PROVIDERS[p] || AI_PROVIDERS.custom;
  const base = String(state.api?.baseUrl || info.baseUrl || '').trim();
  const model = String(state.api?.model || '').trim();
  if (!/^https?:\/\/[^\s/]+/i.test(base) || !model) return false;
  return !info.needsKey || !!String(state.api?.apiKey || '').trim();
}

export function aiLabel(state) {
  if (!aiReady(state)) return '';
  if ((state.aiProvider || 'ollama') === 'ollama') {
    return state.activeModel || state.ollamaModels[0] || '';
  }
  return `${aiProviderInfo(state).label} · ${state.api.model}`;
}

function isLocalHost(urlStr) {
  try {
    const h = new URL(urlStr).hostname.toLowerCase();
    return h === 'localhost' || h === '127.0.0.1' || h === '::1' || h === '[::1]';
  } catch (e) {
    return false;
  }
}

async function aiRequest(state, url, init, timeoutMs = 120000) {
  if (isLocalHost(url) && !(await ensurePermission('localhost'))) {
    throw noPermError('Localhost permission not granted');
  }
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, { ...init, signal: ctrl.signal });
    if (!res.ok) {
      let detail = '';
      try {
        detail = (await res.text()).slice(0, 180);
      } catch (e) {
        /* ignore */
      }
      throw new Error(`AI HTTP ${res.status}${detail ? ': ' + detail : ''}`);
    }
    return await res.json();
  } catch (e) {
    if (e?.name === 'AbortError') throw new Error('AI request timed out');
    throw e;
  } finally {
    clearTimeout(timer);
  }
}

export async function askCloudAI(state, prompt, { task = 'Quick chat', test = false } = {}) {
  const provider = state.aiProvider || 'ollama';
  const info = AI_PROVIDERS[provider] || AI_PROVIDERS.custom;
  const base = String(state.api?.baseUrl || info.baseUrl || '').trim().replace(/\/+$/, '');
  const model = String(state.api?.model || info.model || '').trim();
  const key = String(state.api?.apiKey || '').trim();
  if (!/^https?:\/\/[^\s/]+/i.test(base)) throw new Error('API base URL is not set');
  if (!model) throw new Error('API model is not set');
  if (info.needsKey && !key) throw new Error('API key is not saved');

  let data;
  let text = '';
  let tokensIn = estimateTokens(prompt);
  let tokensOut = 0;

  if (provider === 'gemini') {
    data = await aiRequest(
      state,
      `${base}/models/${encodeURIComponent(model)}:generateContent`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { temperature: 0.6, maxOutputTokens: 1024 },
        }),
      },
    );
    text = ((data.candidates || [])[0]?.content?.parts || [])
      .map((p) => p.text || '')
      .join('')
      .trim();
    tokensIn = Number(data.usageMetadata?.promptTokenCount) || tokensIn;
    tokensOut = Number(data.usageMetadata?.candidatesTokenCount) || 0;
  } else if (provider === 'anthropic') {
    data = await aiRequest(
      state,
      `${base}/messages`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': key,
          'anthropic-version': '2023-06-01',
        },
        body: JSON.stringify({
          model,
          max_tokens: 1024,
          messages: [{ role: 'user', content: prompt }],
        }),
      },
    );
    text = (data.content || []).map((b) => b.text || '').join('').trim();
    tokensIn = Number(data.usage?.input_tokens) || tokensIn;
    tokensOut = Number(data.usage?.output_tokens) || 0;
  } else {
    data = await aiRequest(
      state,
      `${base}/chat/completions`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(key ? { Authorization: `Bearer ${key}` } : {}),
        },
        body: JSON.stringify({
          model,
          messages: [{ role: 'user', content: prompt }],
          temperature: 0.6,
          max_tokens: 1024,
        }),
      },
    );
    text = String(data.choices?.[0]?.message?.content || '').trim();
    tokensIn = Number(data.usage?.prompt_tokens) || tokensIn;
    tokensOut = Number(data.usage?.completion_tokens) || 0;
  }

  if (!text) throw new Error('Empty response from AI API');
  const label = `${info.label} · ${model}`;
  if (!test) {
    const usage = {
      id: uid('use'),
      ts: Date.now(),
      task,
      model: label,
      tokensIn,
      tokensOut: tokensOut || estimateTokens(text),
      cost: 0,
    };
    state.usage.push(usage);
    if (state.usage.length > 200) state.usage.splice(0, state.usage.length - 200);
    addAudit(state, 'ai', `AI task: ${task} · ${label} · ${usage.tokensIn + usage.tokensOut} tokens`);
    saveState(state);
  }
  return { text, usage: { model: label, tokensIn, tokensOut } };
}

export async function askAI(state, prompt, opts = {}) {
  if ((state.aiProvider || 'ollama') === 'ollama') return askOllama(state, prompt, opts);
  return askCloudAI(state, prompt, opts);
}

export async function testAI(state) {
  return askAI(state, 'Reply with exactly: OK', { task: 'Test', test: true });
}

export async function pullOllamaModel(state, model, onProgress) {
  const name = String(model || '').trim();
  if (!name) throw new Error('Model name required');
  if (!(await ensurePermission('localhost'))) throw noPermError('Localhost permission not granted');
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 600000);
  try {
    const res = await fetch(ollamaBase(state) + '/api/pull', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, stream: true }),
      signal: ctrl.signal,
    });
    if (!res.ok) {
      let detail = '';
      try {
        detail = (await res.text()).slice(0, 180);
      } catch (e) {
        /* ignore */
      }
      throw new Error(`Ollama HTTP ${res.status}${detail ? ': ' + detail : ''}`);
    }
    let status = '';
    if (res.body && res.body.getReader) {
      const reader = res.body.getReader();
      const dec = new TextDecoder();
      let buf = '';
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        buf += dec.decode(value, { stream: true });
        const lines = buf.split('\n');
        buf = lines.pop() || '';
        for (const line of lines) {
          if (!line.trim()) continue;
          let row;
          try {
            row = JSON.parse(line);
          } catch (e) {
            continue;
          }
          if (row.error) throw new Error(row.error);
          if (row.status) {
            status = row.status;
            if (typeof onProgress === 'function') onProgress(row);
          }
        }
      }
    } else {
      const data = await res.json();
      status = data.status || 'success';
    }
    state.activeModel = name;
    await listOllamaModels(state);
    addAudit(state, 'ai', `Ollama model pulled: ${name}`);
    saveState(state);
    return { model: name, status: status || 'success' };
  } catch (e) {
    if (e?.name === 'AbortError') throw new Error('Model download timed out');
    throw e;
  } finally {
    clearTimeout(timer);
  }
}

export async function detectLocalServers(state) {
  if (!(await ensurePermission('localhost'))) throw noPermError('Localhost permission not granted');
  const candidates = [
    { type: 'ollama', baseUrl: String(state.ollamaUrl || '').trim(), path: '/api/tags' },
    { type: 'ollama', baseUrl: 'http://127.0.0.1:11434', path: '/api/tags' },
    { type: 'custom', baseUrl: 'http://127.0.0.1:8080/v1', path: '/models' },
    { type: 'custom', baseUrl: 'http://127.0.0.1:1234/v1', path: '/models' },
    { type: 'custom', baseUrl: 'http://127.0.0.1:8081/v1', path: '/models' },
  ];
  const seen = new Set();
  for (const c of candidates) {
    if (!/^https?:\/\/[^\s/]+/i.test(c.baseUrl) || seen.has(c.baseUrl)) continue;
    seen.add(c.baseUrl);
    try {
      const data = await aiRequest(state, c.baseUrl.replace(/\/+$/, '') + c.path, { method: 'GET' }, 2500);
      if (c.type === 'ollama') {
        state.ollamaUrl = c.baseUrl.replace(/\/+$/, '');
        state.aiProvider = 'ollama';
        const models = await listOllamaModels(state);
        return { type: 'ollama', baseUrl: state.ollamaUrl, label: 'Ollama', models };
      }
      const first = (data.data || data.models || [])[0];
      const model = first && (first.id || first.name || first.model);
      if (model) {
        state.aiProvider = 'custom';
        state.api = { ...state.api, baseUrl: c.baseUrl.replace(/\/+$/, ''), model, apiKey: '' };
        saveState(state);
        return { type: 'custom', baseUrl: state.api.baseUrl, label: 'Local API', models: [model] };
      }
    } catch (e) {
      /* try next endpoint */
    }
  }
  return null;
}

// ---------- macros / automation ----------

export const MACRO_STEP_TYPES = ['notify', 'create_draft', 'approve', 'run_scheduler', 'fetch_rss', 'ai_chat', 'log'];

export async function runMacro(state, macro) {
  const results = [];
  for (const step of macro.steps || []) {
    try {
      if (step.type === 'notify') {
        const hi = state.settings.lang === 'hi';
        await showNotification({
          id: 'macro-' + String(macro.id).slice(0, 60),
          title: `${hi ? 'सारथी मैक्रो' : 'Sarathi macro'} · ${macro.name}`,
          body: step.param || macro.name,
          color: '#0B5E57',
        });
        results.push({ type: step.type, ok: true });
      } else if (step.type === 'create_draft') {
        const title = step.param || macro.name;
        const post = newPost({
          title,
          caption: `📝 ${title}\n\nYeh draft automation ne banaya hai. Caption edit karke approval ke liye bhejiye.`,
          hashtags: '#जनहित #नीति #सारथी',
          platforms: ['facebook'],
          template: 'macro',
        });
        state.posts.unshift(post);
        addAudit(state, 'post_created', `Macro draft created: ${title} [${macro.name}]`);
        results.push({ type: step.type, ok: true });
      } else if (step.type === 'approve') {
        const list = state.posts.filter((p) => p.status === 'pending_approval' && p.scheduledAt);
        let approved = 0;
        for (const p of list) {
          if (approvePost(state, p)) approved++;
        }
        results.push({ type: step.type, ok: true, approved });
      } else if (step.type === 'run_scheduler') {
        const r = await runScheduler(state, { source: 'macro' });
        results.push({ type: step.type, ok: true, result: r });
      } else if (step.type === 'ai_chat') {
        const r = await askAI(state, step.param || 'आज के एक संतुलित समाचार विषय पर दो लाइन की भूमिका लिखें।', {
          task: 'Macro AI',
        });
        state.ai.lastResponse = r.text;
        state.ai.lastTask = 'Macro AI';
        saveState(state);
        results.push({ type: step.type, ok: true, tokens: r.usage.tokensIn + r.usage.tokensOut });
      } else if (step.type === 'fetch_rss') {
        if (state.feeds.length) {
          const r = await fetchAllFeeds(state);
          results.push({ type: step.type, ok: true, added: r.added });
        } else {
          results.push({ type: step.type, ok: true, skipped: 'no feeds' });
        }
      } else if (step.type === 'log') {
        addAudit(state, 'macro', `${macro.name}: ${step.param || 'step logged'}`);
        results.push({ type: step.type, ok: true });
      } else {
        results.push({ type: step.type, ok: false, error: 'Unknown step' });
      }
    } catch (e) {
      results.push({ type: step.type, ok: false, error: e?.message || String(e) });
    }
  }
  macro.lastRun = Date.now();
  addAudit(state, 'macro', `Macro ran: ${macro.name}`);
  saveState(state);
  return results;
}

export function isMacroDue(macro, now, device) {
  if (!macro.enabled) return false;
  const tr = macro.trigger || { type: 'manual' };
  const last = Number(macro.lastRun) || 0;
  if (tr.type === 'interval') {
    const mins = Math.max(15, Number(tr.interval) || 60);
    return now - last >= mins * 60000;
  }
  if (tr.type === 'daily') {
    const [hh, mm] = String(tr.time || '09:00')
      .split(':')
      .map((n) => Number(n) || 0);
    const sched = new Date(now);
    sched.setHours(hh, mm, 0, 0);
    return now >= sched.getTime() && last < sched.getTime();
  }
  if (tr.type === 'charging') {
    return !!device?.battery?.charging && now - last >= 2 * 60 * 60000;
  }
  if (tr.type === 'network') {
    return !!device?.network?.online && now - last >= 30 * 60000;
  }
  if (tr.type === 'batteryLow') {
    const level = device?.battery?.level;
    const threshold = Math.max(5, Math.min(50, Number(tr.battery) || 20));
    return level != null && level <= threshold && !device?.battery?.charging && now - last >= 3 * 60 * 60000;
  }
  return false;
}

export async function runDueMacros(state, now, device) {
  const ran = [];
  for (const macro of state.macros) {
    if (!isMacroDue(macro, now, device)) continue;
    const results = await runMacro(state, macro);
    ran.push({ id: macro.id, name: macro.name, results });
  }
  if (ran.length) saveState(state);
  return ran;
}

// ---------- PIN hashing ----------

export async function hashPin(pin) {
  const data = new TextEncoder().encode(`sarathi::${pin}::v1`);
  try {
    if (globalThis.crypto?.subtle) {
      const buf = await crypto.subtle.digest('SHA-256', data);
      return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
    }
  } catch (e) {
    /* fall through to the small non-crypto hash */
  }
  let h = 2166136261;
  for (const b of data) {
    h ^= b;
    h = Math.imul(h, 16777619);
  }
  return 'fnv_' + (h >>> 0).toString(16);
}
