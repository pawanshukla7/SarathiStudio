// Sarathi Studio — app shell, views and actions (UI page).
// Engine logic lives in js/core.js so background.js can reuse it.
import { setLang, getLang, t } from './js/i18n.js';
import {
  KEY, uid, defaultState, normalizeState, loadState, saveState, addAudit, newPost, findPost,
  ensurePermission, showNotification, registerBackgroundTasks, cancelAllBackground, syncDueAlarm,
  checkGate, safeFetch, runScheduler, publishNow, approvePost, submitPost, rejectPost,
  retryFailedPost, fetchAllFeeds, buildDigest, listOllamaModels, askOllama,
  AI_PROVIDERS, OLLAMA_QUICK_MODELS, aiReady, aiLabel, askAI, testAI, pullOllamaModel, detectLocalServers,
  runMacro, runDueMacros, hashPin, MACRO_STEP_TYPES,
} from './js/core.js';

// ---------------------------------------------------------------------------
// constants
// ---------------------------------------------------------------------------
const TABS = [
  ['home', 'nav.home', '🏠'],
  ['studio', 'nav.studio', '🎬'],
  ['queue', 'nav.queue', '📅'],
  ['ai', 'nav.ai', '🧠'],
  ['skills', 'nav.skills', '🧩'],
  ['browser', 'nav.browser', '🌐'],
  ['more', 'nav.more', '⚙️'],
];

const SUBS = {
  automation: { title: 'auto.title', sub: 'auto.sub' },
  safety: { title: 'safety.title', sub: 'safety.sub' },
  integrations: { title: 'int.title', sub: 'int.sub' },
  settings: { title: 'settings.title', sub: 'settings.sub' },
};

const STUDIO_TABS = [
  ['templates', 'studio.templates'],
  ['captions', 'studio.captions'],
  ['thumbnail', 'studio.thumbnail'],
  ['voice', 'studio.voice'],
  ['subtitles', 'studio.subtitles'],
];

const QUEUE_TABS = [
  ['pending', 'queue.pending'],
  ['scheduled', 'queue.scheduled'],
  ['drafts', 'queue.drafts'],
  ['history', 'queue.history'],
  ['calendar', 'queue.calendar'],
];

const TEMPLATES = [
  {
    id: 'policy-explainer',
    icon: '🧭',
    name: ['Policy Explainer', 'पॉलिसी एक्सप्लेनर'],
    desc: ['What the policy is, who benefits, what questions remain', 'नीति क्या है, किसे फायदा, क्या सवाल बाकी हैं'],
    beats: [['Hook', 'हुक'], ['What & why', 'क्या और क्यों'], ['Both sides', 'दोनों पक्ष'], ['Public impact', 'जनता पर असर'], ['Question', 'सवाल']],
    tone: 'explainer',
    starter: ['🧭 समझिए: ', '', '1️⃣ क्या है मामला: ', '2️⃣ क्यों जरूरी है: ', '3️⃣ दोनों पक्ष: ', '4️⃣ आम आदमी पर असर: ', '', '💬 आपकी राय: '],
  },
  {
    id: 'daily-news',
    icon: '📰',
    name: ['Daily News Brief', 'डेली न्यूज़ ब्रीफ'],
    desc: ['Fast 5-beat brief of the day’s political or policy story', 'दिन की राजनीतिक या नीति खबर का 5-बीट सार'],
    beats: [['Headline', 'हेडलाइन'], ['Key facts', 'मुख्य तथ्य'], ['Both sides', 'दोनों पक्ष'], ['What next', 'आगे क्या'], ['Question', 'सवाल']],
    tone: 'balanced',
    starter: ['📰 आज की बड़ी खबर: ', '', '🔹 तथ्य: ', '🔹 पक्ष: ', '🔹 दूसरा पक्ष: ', '🔹 आगे क्या: ', '', '💬 आप क्या सोचते हैं?'],
  },
  {
    id: 'myth-vs-fact',
    icon: '✅',
    name: ['Myth vs Fact', 'मिथक बनाम तथ्य'],
    desc: ['Check a viral claim without inventing data or quotes', 'वायरल दावे की जांच, बिना मनगढ़ंत आँकड़े या कोट'],
    beats: [['Viral claim', 'वायरल दावा'], ['Myth or fact', 'मिथक या तथ्य'], ['What to check', 'क्या जांचें'], ['Neutral note', 'संतुलित नोट'], ['Question', 'सवाल']],
    tone: 'explainer',
    starter: ['✅ मिथक बनाम तथ्य', '', '🔸 दावा: ', '🔸 स्थिति (तथ्य / मिथक / जांच बाकी): ', '🔸 नागरिक क्या जांचें: ', '🔸 संतुलित नोट: ', '', '💬 आपने यह दावा कहाँ सुना? कमेंट में बताइए।'],
  },
  {
    id: 'question-of-day',
    icon: '💬',
    name: ['Question of the Day', 'आज का सवाल'],
    desc: ['One policy question to spark a healthy comment debate', 'स्वस्थ कमेंट चर्चा शुरू करने के लिए एक नीति सवाल'],
    beats: [['Question', 'सवाल'], ['Context', 'संदर्भ'], ['Both views', 'दोनों नज़रिया'], ['Ground rule', 'बातचीत का नियम'], ['Invite', 'कमेंट आमंत्रण']],
    tone: 'satire',
    starter: ['💬 आज का सवाल: ', '', '📌 संदर्भ: ', '👈 एक नज़रिया: ', '👉 दूसरा नज़रिया: ', '', '🤝 नियम: कोई व्यक्तिगत टिप्पणी नहीं, सिर्फ नीति पर बात।', '💬 अपनी राय कमेंट में लिखिए।'],
  },
];

const TONES = [
  ['balanced', 'studio.toneBalanced'],
  ['satire', 'studio.toneSatire'],
  ['explainer', 'studio.toneExplainer'],
];

const VOICE_PROFILES = [
  ['piper-hi', 'Piper · hi_IN (offline)'],
  ['edge-hi', 'Edge TTS · hi-IN-SwaraNeural'],
  ['system', 'System TTS · WebView'],
];
const VOICE_RATES = ['-10%', '+0%', '+10%', '+25%'];

const PLATFORMS = [
  ['facebook', 'int.facebook'],
  ['instagram', 'int.instagram'],
  ['youtube', 'int.youtube'],
];

const STEP_LABEL = {
  notify: 'auto.stepNotify',
  create_draft: 'auto.stepDraft',
  approve: 'auto.stepApprove',
  run_scheduler: 'auto.stepScheduler',
  fetch_rss: 'auto.stepRss',
  ai_chat: 'auto.stepAI',
  log: 'auto.stepLog',
};

const TRIGGER_TYPES = ['manual', 'interval', 'daily', 'charging', 'batteryLow', 'network'];
const TRIGGER_LABEL = {
  manual: 'auto.triggerManual',
  interval: 'auto.triggerInterval',
  daily: 'auto.triggerDaily',
  charging: 'auto.triggerCharging',
  batteryLow: 'auto.triggerBatteryLow',
  network: 'auto.triggerNetwork',
};

// ---------------------------------------------------------------------------
// runtime state
// ---------------------------------------------------------------------------
let S = loadState();
setLang(S.settings.lang);

const now0 = new Date();
let route = {
  tab: 'home',
  sub: null,
  returnTab: 'more',
  studioTab: 'templates',
  queueTab: 'pending',
  calY: now0.getFullYear(),
  calM: now0.getMonth(),
  calDay: '',
};
route.calDay = ymd(now0);

let onboarding = !S.onboarded;
let onboardStep = 0;
let locked = !!S.settings.pinHash;

let device = {
  battery: { level: null, charging: false, saver: false },
  network: { online: true, type: 'unknown', metered: false },
};

const ui = {
  modal: null,           // { kind: 'draft' | 'prompt' | 'macro', id, data, ... }
  aiBusy: false,
  capBusy: false,
  modelsBusy: false,
  detectBusy: false,
  pullBusy: false,
  pullStatus: '',
  pullModel: 'llama3.2:1b',
  apiTestBusy: false,
  apiKeyVisible: false,
  aiHelpOpen: false,
  rssBusy: false,
  repoBusy: false,
  pinInput: '',
  pinError: '',
  gateInput: '',
  gateResult: null,
  auditQuery: '',
  expanded: new Set(),
  rssName: '',
  rssUrl: '',
  repoInput: '',
  lastBackupPath: '',
  skillQuery: '',
  skillCat: 'all',
  skillLimit: 50,
  browserUrl: '',
  browserState: null,
  lastRouteKey: '__init__',
};

let saveTimer = null;
let thumbCanvasEl = null;
let thumbDrawTimer = null;
let ticking = false;

// ---------------------------------------------------------------------------
// small utilities
// ---------------------------------------------------------------------------
function esc(v) {
  return String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function setPath(obj, path, value) {
  const parts = String(path).split('.');
  let cur = obj;
  for (let i = 0; i < parts.length - 1; i++) {
    const k = parts[i];
    if (cur[k] == null || typeof cur[k] !== 'object') cur[k] = {};
    cur = cur[k];
  }
  cur[parts[parts.length - 1]] = value;
}

function getPath(obj, path) {
  return String(path).split('.').reduce((cur, k) => (cur == null ? undefined : cur[k]), obj);
}

function saveSoon() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => saveState(S), 250);
}

function flushSave() {
  clearTimeout(saveTimer);
  saveTimer = null;
  saveState(S);
}

function toast(msg, opts) {
  try {
    AntiGem.ui.toast(String(msg), opts);
  } catch (e) {
    console.log('[toast]', msg);
  }
}

function haptic(kind) {
  try {
    AntiGem.device.haptic(kind || 'light');
  } catch (e) {
    /* haptics unavailable */
  }
}

async function confirmDlg(x) {
  try {
    return await AntiGem.ui.confirm(x);
  } catch (e) {
    return false;
  }
}

async function promptDlg(x) {
  try {
    return await AntiGem.ui.prompt(x);
  } catch (e) {
    return null;
  }
}

async function alertDlg(x) {
  try {
    await AntiGem.ui.alert(x);
  } catch (e) {
    /* dialog unavailable */
  }
}

async function copyText(text, msgKey) {
  try {
    await AntiGem.device.copy(String(text));
    toast(t(msgKey || 'common.copied'));
  } catch (e) {
    toast(t('common.error'));
  }
}

function pad2(n) {
  return String(n).padStart(2, '0');
}

function ymd(d) {
  return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
}

function locale() {
  return getLang() === 'hi' ? 'hi-IN-u-nu-latn' : 'en-IN';
}

function fmt(ts, opts) {
  try {
    return new Intl.DateTimeFormat(locale(), opts).format(new Date(ts));
  } catch (e) {
    return new Date(ts).toLocaleString();
  }
}

function fmtDT(ts) {
  if (!ts) return '—';
  return fmt(ts, { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
}

function fmtDateTime(ts) {
  if (!ts) return '—';
  return fmt(ts, { weekday: 'short', day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
}

function fmtDay(ts) {
  return fmt(ts, { weekday: 'short', day: 'numeric', month: 'short' });
}

function combineDateTime(dateStr, timeStr) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const [hh, mm] = timeStr.split(':').map(Number);
  return new Date(y, (m || 1) - 1, d || 1, hh || 0, mm || 0, 0, 0).getTime();
}

// next occurrence of hh:00 India Standard Time (UTC+5:30), strictly in the future
function nextIstSlot(hour) {
  const now = Date.now();
  const IST = 5.5 * 3600 * 1000;
  const ist = new Date(now + IST);
  let slot = Date.UTC(ist.getUTCFullYear(), ist.getUTCMonth(), ist.getUTCDate(), hour, 0, 0, 0) - IST;
  if (slot <= now + 60 * 1000) slot += 24 * 3600 * 1000;
  return slot;
}

async function refreshDevice() {
  try {
    const st = await AntiGem.device.status();
    device = {
      battery: { ...device.battery, ...(st.battery || {}) },
      network: { ...device.network, ...(st.network || {}) },
    };
  } catch (e) {
    /* device status unavailable */
  }
  return device;
}

function greetingKey() {
  const h = new Date().getHours();
  if (h < 12) return 'home.morning';
  if (h < 17) return 'home.afternoon';
  return 'home.evening';
}

function tplName(x) {
  return x.name[getLang() === 'hi' ? 1 : 0];
}
function tplDesc(x) {
  return x.desc[getLang() === 'hi' ? 1 : 0];
}
function tplBeat(b) {
  return b[getLang() === 'hi' ? 1 : 0];
}
function tplById(id) {
  return TEMPLATES.find((x) => x.id === id) || null;
}

function totalTokens() {
  return S.usage.reduce((n, u) => n + (Number(u.tokensIn) || 0) + (Number(u.tokensOut) || 0), 0);
}

function countStatus(st) {
  return S.posts.filter((p) => p.status === st).length;
}

function statusLabel(st) {
  return t('queue.status.' + st) || st;
}

function triggerLabel(tr) {
  const x = tr || { type: 'manual' };
  const base = t(TRIGGER_LABEL[x.type] || TRIGGER_LABEL.manual);
  if (x.type === 'interval') return base + ' · ' + (Math.max(15, Number(x.interval) || 60)) + ' min';
  if (x.type === 'daily') return base + ' · ' + String(x.time || '09:00');
  if (x.type === 'batteryLow') return base + ' · ≤ ' + (Number(x.battery) || 20) + '%';
  return base;
}

// ---------------------------------------------------------------------------
// offline generators (captions, hashtags, SRT, TTS command, report)
// ---------------------------------------------------------------------------
function cleanTopic(raw) {
  return String(raw || '').replace(/https?:\/\/\S+/gi, '').replace(/\s+/g, ' ').trim();
}

function makeHashtags(topic) {
  const base = ['#जनहित', '#नीति_चर्चा', '#सारथी_स्टूडियो'];
  const stop = new Set([
    'और', 'पर', 'से', 'का', 'की', 'के', 'में', 'है', 'हैं', 'को', 'यह', 'वह', 'एक', 'लिए', 'साथ', 'पर', 'भी', 'तो', 'कि',
    'the', 'and', 'for', 'with', 'of', 'on', 'in', 'to', 'a', 'an', 'is', 'are', 'news',
  ]);
  const words = cleanTopic(topic)
    .replace(/[^\p{L}\p{N}\s_]/gu, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !stop.has(w.toLowerCase()));
  const extra = [...new Set(words)].slice(0, 2).map((w) => '#' + w.replace(/^#/, ''));
  return [...extra, ...base].slice(0, 5).join(' ');
}

function genCaptionOffline(topic, tone) {
  const clean = cleanTopic(topic);
  const short = clean.length > 80 ? clean.slice(0, 80).trim() + '…' : clean;
  let caption = '';
  if (tone === 'satire') {
    caption = [
      '😄 ' + short + ' — ये विषय आज हर चाय की टपरी की हेडलाइन है!',
      '',
      'सुबह अखबार में बड़ी खबर, दोपहर में TV पर बहस, और शाम तक हर किसी के पास एक पक्का समाधान — बस लागू करने की हिम्मत कहीं नहीं दिखती। 😅',
      '',
      'मज़ाक अलग, पर तथ्य यही है कि नीति तभी काम करती है जब उसका ठीक से पालन हो और जवाबदेही तय हो।',
      'हम किसी व्यक्ति पर तंज नहीं कसते, सिर्फ व्यवस्था से सवाल पूछते हैं।',
      '',
      '💬 आपके इलाके में इस पर क्या हाल है? अपना अनुभव कमेंट में शेयर कीजिए।',
    ].join('\n');
  } else if (tone === 'explainer') {
    caption = [
      '🧭 समझिए: ' + short,
      '',
      '1️⃣ क्या है मामला: यह विषय सीधे आम नागरिक की रोजमर्रा की जिंदगी और नीति से जुड़ा है।',
      '2️⃣ क्यों जरूरी है: नीति का मतलब है तय नियम, जवाबदेही और समयबद्ध काम।',
      '3️⃣ दोनों पक्ष: समर्थक इसे जरूरी सुधार बताते हैं, आलोचक क्रियान्वयन और पारदर्शिता पर सवाल उठाते हैं।',
      '4️⃣ आगे क्या देखें: आधिकारिक बयान, समय-सीमा और जमीनी असर।',
      '',
      '💬 आपके हिसाब से इस मुद्दे पर सबसे जरूरी कदम क्या होना चाहिए?',
    ].join('\n');
  } else {
    caption = [
      '📌 ' + short,
      '',
      'आज इस विषय पर हर तरफ चर्चा है, लेकिन सवाल सिर्फ एक है — आम आदमी पर इसका असर क्या पड़ेगा?',
      '',
      '✔️ एक पक्ष: इस मांग या बदलाव के पीछे जनहित की एक साफ मंशा दिखती है।',
      '✔️ दूसरा पक्ष: लागू करने का तरीका, समय-सीमा और संसाधनों की उपलब्धता पर सवाल जरूरी हैं — बिना जांच-परख के कोई फैसला अधूरा रहता है।',
      '',
      'हमारा काम है दोनों तरफ की बात संतुलित तरीके से रखना, किसी पर व्यक्तिगत टिप्पणी नहीं।',
      '',
      '💬 आपकी राय: इस फैसले से आम जनता को सबसे ज्यादा फायदा कैसे मिल सकता है? कमेंट में बताइए।',
    ].join('\n');
  }
  return { caption, hashtags: makeHashtags(clean) };
}

function srtTime(sec) {
  const ms = Math.max(0, Math.round(sec * 1000));
  const h = Math.floor(ms / 3600000);
  const m = Math.floor((ms % 3600000) / 60000);
  const s = Math.floor((ms % 60000) / 1000);
  const r = ms % 1000;
  return pad2(h) + ':' + pad2(m) + ':' + pad2(s) + ',' + String(r).padStart(3, '0');
}

function buildSrt(text) {
  const clean = String(text || '').replace(/\r/g, '').replace(/[ \t]+/g, ' ').trim();
  if (!clean) return '';
  const pieces = [];
  for (const para of clean.split(/\n+/)) {
    const sents = para.match(/[^।.!?;]+[।.!?;]*/g) || [para];
    for (let s of sents) {
      s = s.trim();
      if (!s) continue;
      while (s.length > 80) {
        let cut = s.lastIndexOf(' ', 80);
        if (cut < 30) cut = 80;
        pieces.push(s.slice(0, cut).trim());
        s = s.slice(cut).trim();
      }
      if (s) pieces.push(s);
      if (pieces.length >= 80) break;
    }
    if (pieces.length >= 80) break;
  }
  let t0 = 0;
  const out = [];
  pieces.slice(0, 80).forEach((p, i) => {
    const dur = Math.min(6, Math.max(1.4, p.length * 0.075));
    const start = t0;
    const end = t0 + dur;
    t0 = end + 0.08;
    out.push((i + 1) + '\n' + srtTime(start) + ' --> ' + srtTime(end) + '\n' + p + '\n');
  });
  return out.join('\n');
}

function buildTtsCommand(text, profile, rate) {
  const safe = String(text || '').replace(/\s+/g, ' ').trim().replace(/"/g, '\\"');
  const r = String(rate || '+0%');
  const rn = parseInt(r.replace('%', ''), 10) || 0;
  if (profile === 'edge-hi') {
    return 'edge-tts --voice hi-IN-SwaraNeural --rate=' + r + ' --text "' + safe + '" --write-media sarathi-voice.mp3';
  }
  if (profile === 'system') {
    return 'termux-tts-speak -l hi-IN -r ' + (1 + rn / 100).toFixed(2) + ' "' + safe + '"';
  }
  return 'echo "' + safe + '" | piper --model hi_IN-pratham-medium --length_scale ' + (1 - rn / 100).toFixed(2) + ' --output_file sarathi-voice.wav';
}

function buildReportText() {
  const hi = getLang() === 'hi';
  const now = Date.now();
  const by = (st) => S.posts.filter((p) => p.status === st);
  const pending = by('pending_approval');
  const scheduled = by('scheduled').filter((p) => p.scheduledAt).sort((a, b) => a.scheduledAt - b.scheduledAt);
  const published = by('published');
  const failed = by('failed');
  const drafts = by('draft');
  const lines = [];
  lines.push('📊 ' + t('int.reportTitle'));
  lines.push(fmt(now, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }));
  lines.push('');
  lines.push(
    'Drafts: ' + drafts.length + ' · ' + statusLabel('pending_approval') + ': ' + pending.length +
    ' · ' + statusLabel('scheduled') + ': ' + scheduled.length + ' · ' + statusLabel('published') + ': ' + published.length +
    ' · ' + statusLabel('failed') + ': ' + failed.length,
  );
  lines.push('AI tokens: ' + totalTokens() + ' (' + S.usage.length + ' ' + t('ai.requests') + ')');
  lines.push('');
  lines.push('⏭ ' + t('home.nextPost') + ':');
  if (scheduled.length) lines.push('- ' + fmtDateTime(scheduled[0].scheduledAt) + ' — ' + scheduled[0].title);
  else lines.push('- ' + t('home.noUpcoming'));
  if (pending.length) {
    lines.push('');
    lines.push('⏳ ' + t('queue.pending') + ':');
    pending.slice(0, 5).forEach((p) => {
      lines.push('- ' + p.title + ' (' + (p.scheduledAt ? fmtDT(p.scheduledAt) : t('queue.noSchedule')) + ')');
    });
  }
  if (failed.length) {
    lines.push('');
    lines.push('⚠️ ' + t('queue.failedLabel') + ':');
    failed.slice(0, 5).forEach((p) => lines.push('- ' + p.title + ': ' + (p.lastError || '')));
  }
  const items = [...S.feedItems]
    .sort((a, b) => (b.publishedAt || b.fetchedAt) - (a.publishedAt || a.fetchedAt))
    .slice(0, 5);
  if (items.length) {
    lines.push('');
    lines.push('📰 ' + t('int.latestItems') + ':');
    items.forEach((it, i) => lines.push(i + 1 + '. ' + it.title + ' — ' + it.feedName));
  }
  if (!hi) {
    // same content; hook kept so both UI languages produce the same report
  }
  return lines.join('\n');
}

// ---------------------------------------------------------------------------
// rendering core
// ---------------------------------------------------------------------------
function render() {
  const app = document.getElementById('app');
  const overlay = document.getElementById('overlay');
  const rec = document.getElementById('recBar');
  const pinOn = !!S.settings.pinHash;

  if (onboarding) {
    overlay.hidden = false;
    overlay.className = 'ss-overlay';
    overlay.innerHTML = onboardHTML();
  } else if (locked && pinOn) {
    overlay.hidden = false;
    overlay.className = 'ss-overlay';
    overlay.innerHTML = lockHTML();
  } else if (ui.modal && ui.modal.kind === 'skill') {
    overlay.hidden = false;
    overlay.className = 'ss-overlay';
    overlay.innerHTML = skillDetailHTML();
  } else if (ui.modal) {
    overlay.hidden = false;
    overlay.className = 'ss-overlay sheetmode';
    overlay.innerHTML = sheetHTML();
  } else {
    overlay.hidden = true;
    overlay.className = 'ss-overlay';
    overlay.innerHTML = '';
  }

  if (rec) {
    if (S.recording?.active && !onboarding && !(locked && pinOn)) {
      rec.hidden = false;
      rec.innerHTML = recBarHTML();
    } else {
      rec.hidden = true;
      rec.innerHTML = '';
    }
  }

  app.hidden = false;
  renderAppbar();
  renderNav();
  renderView();
  afterRender();
}

function renderAppbar() {
  const el = document.getElementById('appbar');
  if (!el) return;
  let title = t('home.title');
  let sub = t('app.tagline');
  if (route.sub && SUBS[route.sub]) {
    title = t(SUBS[route.sub].title);
    sub = t(SUBS[route.sub].sub);
  } else {
    const map = {
      home: ['home.title', 'home.subtitle'],
      studio: ['studio.title', 'studio.sub'],
      queue: ['queue.title', 'queue.sub'],
      ai: ['ai.title', 'ai.sub'],
      skills: ['skills.title', 'skills.sub'],
      browser: ['browser.title', 'browser.sub'],
      more: ['more.title', 'more.sub'],
    };
    const pair = map[route.tab] || map.home;
    title = t(pair[0]);
    sub = t(pair[1]);
  }
  const left = route.sub
    ? '<button class="ss-appbar-back" data-act="sub-back" aria-label="' + esc(t('common.back')) + '">‹</button>'
    : '<div class="ss-brandmark" aria-hidden="true">' + (getLang() === 'hi' ? 'स' : 'S') + '</div>';
  el.className = 'ag-appbar ss-appbar';
  el.innerHTML =
    left +
    '<div class="ss-appbar-titles"><h1 class="ss-appbar-title">' + esc(title) + '</h1><p class="ss-appbar-sub">' + esc(sub) + '</p></div>' +
    '<button class="ss-langbtn" data-act="lang-toggle" aria-label="Language">' + (getLang() === 'hi' ? 'EN' : 'हिं') + '</button>';
}

function renderNav() {
  const el = document.getElementById('navbar');
  if (!el) return;
  const pending = countStatus('pending_approval');
  el.innerHTML = TABS.map(([id, key, ico]) => {
    const active = route.tab === id;
    return (
      '<button class="ag-navbar-item' + (active ? ' is-active' : '') + '" data-act="tab" data-v="' + id + '" aria-selected="' + active + '">' +
      '<span class="ag-navbar-icon ss-nav-ico" aria-hidden="true">' + ico + '</span>' +
      '<span class="ag-navbar-label">' + esc(t(key)) + '</span>' +
      (id === 'queue' && pending ? '<span class="ss-nav-badge">' + pending + '</span>' : '') +
      '</button>'
    );
  }).join('');
}

function currentRouteKey() {
  return [
    route.tab,
    route.sub || '',
    route.tab === 'studio' ? route.studioTab : '',
    route.tab === 'queue' ? route.queueTab : '',
    route.tab === 'queue' && route.queueTab === 'calendar' ? route.calY + '-' + route.calM + '-' + route.calDay : '',
    route.tab === 'skills' ? ui.skillCat || 'all' : '',
  ].join('|');
}

function renderView() {
  const view = document.getElementById('view');
  if (!view) return;
  const key = currentRouteKey();
  const keep = key === ui.lastRouteKey;
  const prevTop = view.scrollTop;
  ui.lastRouteKey = key;
  let html = '';
  if (route.sub && SUBS[route.sub]) html = subViewHTML(route.sub);
  else if (route.tab === 'studio') html = studioViewHTML();
  else if (route.tab === 'queue') html = queueViewHTML();
  else if (route.tab === 'ai') html = aiViewHTML();
  else if (route.tab === 'skills') html = skillsViewHTML();
  else if (route.tab === 'browser') html = browserViewHTML();
  else if (route.tab === 'more') html = moreViewHTML();
  else html = homeViewHTML();
  view.innerHTML = html;
  view.scrollTop = keep ? prevTop : 0;
}

function afterRender() {
  const canvas = document.getElementById('thumbCanvas');
  if (canvas) {
    thumbCanvasEl = canvas;
    drawThumb();
  } else {
    thumbCanvasEl = null;
  }
  applyAuditFilter();
}

function applyAuditFilter() {
  const host = document.getElementById('auditList');
  if (!host) return;
  const q = ui.auditQuery.trim().toLowerCase();
  let shown = 0;
  host.querySelectorAll('.ss-audit-item').forEach((el) => {
    const hit = !q || (el.dataset.search || '').includes(q);
    el.hidden = !hit;
    if (hit) shown++;
  });
  const empty = document.getElementById('auditNoMatch');
  if (empty) empty.hidden = shown > 0;
}

function recBarHTML() {
  const n = (S.recording?.steps || []).length;
  return (
    '<span class="dot"></span><span class="txt">' + esc(t('auto.recording')) + ' · ' + esc(t('auto.stepsCount', { n })) + '</span>' +
    '<button class="ss-btn sm saffron" data-act="stop-record">' + esc(t('auto.stopRecord')) + '</button>'
  );
}

// ---------------------------------------------------------------------------
// onboarding overlay
// ---------------------------------------------------------------------------
function onboardHTML() {
  const step = Math.max(0, Math.min(2, onboardStep));
  const dots = [0, 1, 2].map((i) => '<i class="' + (i === step ? 'on' : '') + '"></i>').join('');
  let inner = '';

  if (step === 0) {
    const hi = getLang() === 'hi';
    inner =
      '<div class="ss-onb-brand"><div class="ss-logo">🪶</div><div><div class="ss-onb-title" style="margin:0">' + esc(t('app.name')) + '</div>' +
      '<div class="ss-small ss-muted">' + esc(t('app.tagline')) + '</div></div></div>' +
      '<p class="ss-hero-kicker" style="color:var(--ss-teal-2)">' + esc(t('onb.step', { n: 1 })) + '</p>' +
      '<h2 class="ss-onb-title">' + esc(t('onb.welcomeTitle')) + '</h2>' +
      '<p class="ss-onb-sub">' + esc(t('onb.welcomeSub')) + '</p>' +
      '<div class="ss-label" style="margin:2px 0 8px">' + esc(t('onb.langTitle')) + '</div>' +
      '<div class="ss-col">' +
      '<button class="ss-langcard ' + (hi ? 'on' : '') + '" data-act="onb-lang" data-v="hi"><div><span class="native">हिंदी</span><span class="latin">Hindi · Hinglish captions</span></div><span class="ss-check-ico">✓</span></button>' +
      '<button class="ss-langcard ' + (!hi ? 'on' : '') + '" data-act="onb-lang" data-v="en"><div><span class="native">English</span><span class="latin">English UI, Hinglish content</span></div><span class="ss-check-ico">✓</span></button>' +
      '</div>' +
      '<p class="ss-hint" style="margin-top:10px">' + esc(t('onb.langSub')) + '</p>';
  } else if (step === 1) {
    const mods = [
      ['🎬', 'studio.title', 'studio.sub'],
      ['📅', 'queue.title', 'queue.sub'],
      ['📲', 'int.platforms', 'int.platformsSub'],
      ['🧠', 'ai.title', 'ai.sub'],
      ['🛡️', 'safety.title', 'safety.sub'],
      ['⚡', 'auto.title', 'auto.sub'],
      ['🔌', 'int.title', 'int.sub'],
      ['⚙️', 'settings.title', 'settings.sub'],
    ];
    inner =
      '<p class="ss-hero-kicker" style="color:var(--ss-teal-2)">' + esc(t('onb.step', { n: 2 })) + '</p>' +
      '<h2 class="ss-onb-title">' + esc(t('onb.modulesTitle')) + '</h2>' +
      '<p class="ss-onb-sub">' + esc(t('onb.modulesSub')) + '</p>' +
      '<div class="ss-modgrid">' +
      mods.map(([e, a, b]) => '<div class="ss-mod"><span class="e">' + e + '</span><b>' + esc(t(a)) + '</b><span>' + esc(t(b)) + '</span></div>').join('') +
      '</div>';
  } else {
    inner =
      '<p class="ss-hero-kicker" style="color:var(--ss-teal-2)">' + esc(t('onb.step', { n: 3 })) + '</p>' +
      '<h2 class="ss-onb-title">' + esc(t('onb.safetyTitle')) + '</h2>' +
      '<div class="ss-points">' +
      [1, 2, 3, 4].map((n) => '<div class="ss-point"><span class="n">' + n + '</span><span>' + esc(t('onb.safetyPoint' + n)) + '</span></div>').join('') +
      '</div>' +
      '<div class="ss-banner teal">🔐 ' + esc(t('onb.permNote')) + '</div>';
  }

  let foot = '';
  if (step === 0) {
    foot =
      '<div class="ss-onb-foot"><button class="ss-btn ghost" data-act="onb-skip">' + esc(t('common.skip')) + '</button>' +
      '<button class="ss-btn" style="flex:1" data-act="onb-next">' + esc(t('common.next')) + ' →</button></div>';
  } else if (step === 1) {
    foot =
      '<div class="ss-onb-foot"><button class="ss-btn outline" data-act="onb-prev">← ' + esc(t('common.back')) + '</button>' +
      '<button class="ss-btn" style="flex:1" data-act="onb-next">' + esc(t('common.next')) + ' →</button></div>';
  } else {
    foot =
      '<div class="ss-onb-foot"><button class="ss-btn outline" data-act="onb-prev">← ' + esc(t('common.back')) + '</button>' +
      '<button class="ss-btn" style="flex:1" data-act="onb-start">' + esc(t('onb.start')) + '</button></div>';
  }
  return '<div class="ss-center-wrap">' + inner + '<div class="ss-dots">' + dots + '</div>' + foot + '</div>';
}

// ---------------------------------------------------------------------------
// lock overlay
// ---------------------------------------------------------------------------
function lockHTML() {
  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'del', '0', 'ok'];
  return (
    '<div class="ss-center-wrap"><div class="ss-lock">' +
    '<div class="ss-logo">🔒</div>' +
    '<h2>' + esc(t('app.name')) + '</h2>' +
    '<p>' + esc(t('safety.enterPin')) + '</p>' +
    '<input id="pinInput" class="ss-pin" type="password" inputmode="numeric" autocomplete="off" maxlength="6" value="' + esc(ui.pinInput) + '" aria-label="' + esc(t('safety.enterPin')) + '" />' +
    '<div class="ss-pin-err" id="pinErr">' + esc(ui.pinError || '') + '</div>' +
    '<div class="ss-keys">' +
    keys.map((k) => {
      if (k === 'del') return '<button class="ss-key ghostk" data-act="pin-key" data-v="del" aria-label="Backspace">⌫</button>';
      if (k === 'ok') return '<button class="ss-key ok" data-act="pin-key" data-v="ok">OK</button>';
      return '<button class="ss-key" data-act="pin-key" data-v="' + k + '">' + k + '</button>';
    }).join('') +
    '</div>' +
    '<p class="ss-hint" style="margin-top:14px">' + esc(t('safety.lockSub')) + '</p>' +
    '</div></div>'
  );
}

// ---------------------------------------------------------------------------
// home
// ---------------------------------------------------------------------------
function homeViewHTML() {
  const pending = countStatus('pending_approval');
  const scheduledPosts = S.posts
    .filter((p) => p.status === 'scheduled' && p.scheduledAt)
    .sort((a, b) => Number(a.scheduledAt) - Number(b.scheduledAt));
  const next = scheduledPosts[0] || null;
  const tokens = totalTokens();
  const demo = !!S.settings.demoPublish;
  const dateLine = fmt(Date.now(), { weekday: 'long', day: 'numeric', month: 'long' });

  const hero =
    '<section class="ss-hero">' +
    '<div class="ss-hero-row"><div><p class="ss-hero-kicker">' + esc(dateLine) + '</p><h2>' + esc(t(greetingKey())) + ' 🙏</h2></div>' +
    (S.settings.pinHash ? '<button class="ss-icobtn" data-act="lock-now" aria-label="' + esc(t('home.qa.lock')) + '">🔒</button>' : '') +
    '</div>' +
    '<p>' + esc(t('home.subtitle')) + '</p>' +
    '<div class="ss-pills">' +
    '<span class="ss-pill ' + (demo ? '' : 'warn') + '">' + (demo ? '🧪 ' + esc(t('home.demoOn')) : '⚠️ ' + esc(t('home.demoOff'))) + '</span>' +
    '<span class="ss-pill">🧠 ' + esc(aiLabel(S) || t('ai.notReady')) + '</span>' +
    '</div></section>';

  const stats =
    '<div class="ss-stats">' +
    '<button class="ss-stat" data-act="goto-queue" data-v="pending"><b>' + pending + '</b><span>' + esc(t('home.pending')) + '</span></button>' +
    '<button class="ss-stat" data-act="goto-queue" data-v="scheduled"><b>' + scheduledPosts.length + '</b><span>' + esc(t('home.scheduled')) + '</span></button>' +
    '<button class="ss-stat" data-act="tab" data-v="ai"><b>' + (tokens > 9999 ? Math.round(tokens / 1000) + 'k' : tokens) + '</b><span>' + esc(t('home.tokens')) + '</span></button>' +
    '<button class="ss-stat" data-act="open-sub" data-v="safety"><b>' + S.audit.length + '</b><span>' + esc(t('home.audit')) + '</span></button>' +
    '</div>';

  const nextCard =
    '<section class="ss-card tint">' +
    '<div class="ss-card-h"><h3 class="ss-card-title"><span class="ss-emoji">⏭</span>' + esc(t('home.nextPost')) + '</h3>' +
    (next ? '<span class="ss-badge scheduled">' + esc(fmtDateTime(next.scheduledAt)) + '</span>' : '') + '</div>' +
    (next
      ? '<div class="ss-stack"><div class="ss-strong">' + esc(next.title || '—') + '</div>' +
        '<div class="ss-small ss-muted">' + esc((next.platforms || []).map((p) => t((PLATFORMS.find((x) => x[0] === p) || ['', ''])[1])).filter(Boolean).join(' · ')) + '</div>' +
        '<div><button class="ss-btn sm tonal" data-act="goto-queue" data-v="scheduled">' + esc(t('common.viewAll')) + '</button></div></div>'
      : '<p class="ss-muted" style="margin:0">' + esc(t('home.noUpcoming')) + '</p>') +
    '</section>';

  const qa = [
    ['qa-new-draft', '✏️', 'home.qa.newDraft'],
    ['qa-queue', '📅', 'home.qa.queue'],
    ['qa-run-scheduler', '▶️', 'home.qa.runScheduler'],
    ['qa-rss', '📡', 'home.qa.rss'],
    ['qa-automation', '⚡', 'home.qa.macro'],
    ['qa-lock', '🔒', 'home.qa.lock'],
  ];
  const qaCard =
    '<section class="ss-card"><div class="ss-card-h"><h3 class="ss-card-title"><span class="ss-emoji">⚡</span>' + esc(t('home.quick')) + '</h3></div>' +
    '<div class="ss-qa">' +
    qa.map(([act, e, k]) => '<button class="ss-qa-btn" data-act="' + act + '"><span class="e">' + e + '</span><span>' + esc(t(k)) + '</span></button>').join('') +
    '</div></section>';

  const recent = [...S.posts].sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0)).slice(0, 4);
  const pipeCounts = ['draft', 'pending_approval', 'scheduled', 'published', 'failed'];
  const pipeline =
    '<section class="ss-card">' +
    '<div class="ss-card-h"><h3 class="ss-card-title"><span class="ss-emoji">🧩</span>' + esc(t('home.pipeline')) + '</h3>' +
    '<button class="ss-btn ghost sm" data-act="tab" data-v="queue">' + esc(t('home.viewAll')) + '</button></div>' +
    '<div class="ss-row" style="gap:6px;margin-bottom:10px">' +
    pipeCounts.map((st) => '<span class="ss-badge ' + st + '">' + esc(statusLabel(st)) + ' · ' + countStatus(st) + '</span>').join('') +
    '</div>' +
    (recent.length
      ? recent.map((p) => {
          const ico = p.status === 'published' ? '✅' : p.status === 'failed' ? '⚠️' : p.status === 'scheduled' ? '🗓' : p.status === 'pending_approval' ? '⏳' : '📝';
          return '<div class="ss-rowitem clickable" data-act="post-edit" data-id="' + esc(p.id) + '"><span class="ico">' + ico + '</span>' +
            '<div class="ss-grow"><div class="ss-rowitem-title ss-ellipsis">' + esc(p.title || '—') + '</div>' +
            '<div class="ss-rowitem-sub">' + esc(fmtDT(p.updatedAt || p.createdAt)) + (p.scheduledAt ? ' · ⏰ ' + esc(fmtDT(p.scheduledAt)) : '') + '</div></div>' +
            '<span class="ss-badge ' + esc(p.status) + '">' + esc(statusLabel(p.status)) + '</span></div>';
        }).join('')
      : '<div class="ss-empty"><span class="big">🗂</span>' + esc(t('home.noPosts')) + '</div>') +
    '</section>';

  const bat = device.battery || {};
  const net = device.network || {};
  const batteryTxt = bat.level == null ? t('common.unknown') : bat.level + '% · ' + (bat.charging ? t('home.charging') : t('home.notCharging'));
  const netTxt = (net.online ? t('home.online') : t('home.offline')) + (net.type && net.type !== 'unknown' ? ' · ' + net.type : '');
  const statusCard =
    '<section class="ss-card">' +
    '<div class="ss-card-h"><h3 class="ss-card-title"><span class="ss-emoji">📱</span>' + esc(t('home.device')) + '</h3></div>' +
    '<dl class="ss-kv">' +
    '<dt><span class="ss-dot ' + (bat.level == null ? '' : bat.charging || bat.level > 20 ? 'ok' : 'warn') + '"></span> ' + esc(t('home.battery')) + '</dt><dd>' + esc(batteryTxt) + '</dd>' +
    '<dt><span class="ss-dot ' + (net.online ? 'ok' : 'bad') + '"></span> ' + esc(t('home.network')) + '</dt><dd>' + esc(netTxt) + '</dd>' +
    '<dt><span class="ss-dot ' + (aiReady(S) ? 'ok' : 'warn') + '"></span> ' + esc(t('ai.engine')) + '</dt><dd>' + esc(aiLabel(S) || t('ai.notReady')) + '</dd>' +
    '</dl></section>';

  return hero + stats + nextCard + qaCard + pipeline + statusCard;
}

// ---------------------------------------------------------------------------
// modal sheets
// ---------------------------------------------------------------------------
function sheetHTML() {
  const m = ui.modal;
  if (!m) return '';
  let title = '';
  let body = '';
  let foot = '';
  if (m.kind === 'draft') {
    title = m.id ? t('draft.editTitle') : t('draft.newTitle');
    body = draftModalBody(m.data || {});
    foot =
      '<button class="ss-btn outline" data-act="modal-close">' + esc(t('common.cancel')) + '</button>' +
      '<button class="ss-btn tonal" data-act="draft-save">' + esc(t('common.save')) + '</button>' +
      '<button class="ss-btn" data-act="draft-save-submit">' + esc(t('queue.submit')) + '</button>';
  } else if (m.kind === 'prompt') {
    title = m.id ? t('common.edit') + ' · ' + t('ai.prompts') : t('ai.newPrompt');
    const d = m.data || {};
    body =
      '<div class="ss-field"><label>' + esc(t('ai.promptName')) + '</label><input class="ss-input" data-mfield="name" value="' + esc(d.name || '') + '" placeholder="' + esc(t('ai.promptName')) + '" /></div>' +
      '<div class="ss-field"><label>' + esc(t('ai.promptCategory')) + '</label><input class="ss-input" data-mfield="category" value="' + esc(d.category || '') + '" /></div>' +
      '<div class="ss-field"><label>' + esc(t('ai.promptContent')) + '</label><textarea class="ss-textarea" data-mfield="content" style="min-height:150px">' + esc(d.content || '') + '</textarea></div>' +
      '<p class="ss-hint">' + esc(t('studio.topic')) + ': {{topic}}</p>';
    foot =
      '<button class="ss-btn outline" data-act="modal-close">' + esc(t('common.cancel')) + '</button>' +
      '<button class="ss-btn" data-act="prompt-save">' + esc(t('common.save')) + '</button>';
  } else if (m.kind === 'macro') {
    title = (m.id ? t('common.edit') : t('auto.newMacro')) + ' · ' + t('auto.title');
    body = macroModalBody(m);
    foot =
      '<button class="ss-btn outline" data-act="modal-close">' + esc(t('common.cancel')) + '</button>' +
      '<button class="ss-btn" data-act="macro-save">' + esc(t('common.save')) + '</button>';
  }
  return (
    '<div class="ss-sheet" role="dialog" aria-modal="true">' +
    '<div class="ss-sheet-grip"></div>' +
    '<div class="ss-sheet-head"><h3>' + esc(title) + '</h3><button class="ss-sheet-x" data-act="modal-close" aria-label="' + esc(t('common.close')) + '">✕</button></div>' +
    '<div class="ss-sheet-body">' + body + '</div>' +
    '<div class="ss-sheet-foot">' + foot + '</div>' +
    '</div>'
  );
}

function draftModalBody(d) {
  const sched = d.scheduledAt ? fmtDateTime(d.scheduledAt) : '';
  const tplOptions = [{ id: '', label: '— ' + t('common.none') + ' —' }].concat(TEMPLATES.map((x) => ({ id: x.id, label: tplName(x) })));
  if (d.template && !TEMPLATES.some((x) => x.id === d.template)) tplOptions.push({ id: d.template, label: d.template });
  const platforms = Array.isArray(d.platforms) ? d.platforms : [];
  const tplSelect =
    '<select class="ss-select" data-mfield="template">' +
    tplOptions.map((o) => '<option value="' + esc(o.id) + '"' + (o.id === (d.template || '') ? ' selected' : '') + '>' + esc(o.label) + '</option>').join('') +
    '</select>';
  const voiceSelect =
    '<select class="ss-select" data-mfield="voice">' +
    VOICE_PROFILES.map(([id, label]) => '<option value="' + esc(id) + '"' + (id === (d.voice || S.settings.voiceProfile) ? ' selected' : '') + '>' + esc(label) + '</option>').join('') +
    '</select>';
  return (
    '<div class="ss-field"><label>' + esc(t('draft.title')) + '</label><input class="ss-input" data-mfield="title" value="' + esc(d.title || '') + '" placeholder="' + esc(t('draft.titlePh')) + '" /></div>' +
    '<div class="ss-field"><label>' + esc(t('draft.caption')) + '</label><textarea class="ss-textarea" data-mfield="caption" style="min-height:130px" placeholder="' + esc(t('draft.captionPh')) + '">' + esc(d.caption || '') + '</textarea></div>' +
    '<div class="ss-field"><label>' + esc(t('draft.hashtags')) + '</label><input class="ss-input" data-mfield="hashtags" value="' + esc(d.hashtags || '') + '" placeholder="' + esc(t('draft.hashtagsPh')) + '" /></div>' +
    '<div class="ss-grid2"><div class="ss-field"><label>' + esc(t('draft.template')) + '</label>' + tplSelect + '</div>' +
    '<div class="ss-field"><label>' + esc(t('draft.voice')) + '</label>' + voiceSelect + '</div></div>' +
    '<div class="ss-field"><label>' + esc(t('draft.platforms')) + '</label><div class="ss-row">' +
    PLATFORMS.map(([id, key]) => {
      const on = platforms.includes(id);
      return '<button class="ss-check' + (on ? ' on' : '') + '" data-act="draft-platform" data-v="' + id + '" aria-pressed="' + on + '">' + (on ? '✓' : '') + ' ' + esc(t(key)) + '</button>';
    }).join('') +
    '</div></div>' +
    '<div class="ss-field"><label>' + esc(t('draft.schedule')) + '</label>' +
    (sched
      ? '<div class="ss-sched-row"><span class="ss-sched-chip">⏰ ' + esc(sched) + '</span><button class="ss-btn sm ghost" data-act="draft-sched-clear">' + esc(t('draft.clearSchedule')) + '</button></div>'
      : '<p class="ss-hint" style="margin:0">' + esc(t('draft.needSchedule')) + '</p>') +
    '<div class="ss-sched-row" style="margin-top:6px"><button class="ss-btn sm tonal" data-act="draft-sched-date">📅 ' + esc(t('draft.pickDate')) + '</button>' +
    '<button class="ss-btn sm tonal" data-act="draft-sched-time">🕘 ' + esc(t('draft.pickTime')) + '</button></div>' +
    '<div class="ss-sched-row" style="margin-top:6px"><button class="ss-btn sm outline" data-act="draft-slot" data-v="8">🌅 ' + esc(t('draft.slotMorning')) + '</button>' +
    '<button class="ss-btn sm outline" data-act="draft-slot" data-v="20">🌆 ' + esc(t('draft.slotEvening')) + '</button></div></div>' +
    '<div class="ss-field"><label>' + esc(t('draft.subtitles')) + '</label><textarea class="ss-textarea" data-mfield="subtitles" style="min-height:70px">' + esc(d.subtitles || '') + '</textarea></div>'
  );
}

// ---------------------------------------------------------------------------
// Studio tab
// ---------------------------------------------------------------------------
function studioViewHTML() {
  const chips =
    '<div class="ss-chips">' +
    STUDIO_TABS.map(([id, key]) => '<button class="ss-chip ' + (route.studioTab === id ? 'is-active' : '') + '" data-act="studio-tab" data-v="' + id + '">' + esc(t(key)) + '</button>').join('') +
    '</div>';
  let body = '';
  if (route.studioTab === 'captions') body = studioCaptionsHTML();
  else if (route.studioTab === 'thumbnail') body = studioThumbHTML();
  else if (route.studioTab === 'voice') body = studioVoiceHTML();
  else if (route.studioTab === 'subtitles') body = studioSubsHTML();
  else body = studioTemplatesHTML();
  return chips + body;
}

function studioTemplatesHTML() {
  return (
    '<p class="ss-sub" style="margin:0 2px">' + esc(t('studio.templatesSub')) + '</p>' +
    TEMPLATES.map((x) => {
      return (
        '<section class="ss-card ss-tpl">' +
        '<div class="ss-card-h"><h3 class="ss-card-title"><span class="ss-emoji">' + x.icon + '</span>' + esc(tplName(x)) + '</h3></div>' +
        '<p class="ss-sub">' + esc(tplDesc(x)) + '</p>' +
        '<div class="ss-label">' + esc(t('studio.beats')) + '</div>' +
        '<div class="ss-beats">' + x.beats.map((b, i) => '<span class="ss-beat"><b>' + (i + 1) + '</b>' + esc(tplBeat(b)) + '</span>').join('') + '</div>' +
        '<button class="ss-btn sm" data-act="use-template" data-v="' + x.id + '">' + esc(t('studio.useTemplate')) + ' →</button>' +
        '</section>'
      );
    }).join('')
  );
}

function studioCaptionsHTML() {
  const toneChips =
    '<div class="ss-chips">' +
    TONES.map(([id, key]) => '<button class="ss-chip ' + (S.studio.tone === id ? 'is-active' : '') + '" data-act="tone" data-v="' + id + '">' + esc(t(key)) + '</button>').join('') +
    '</div>';
  const hasOut = !!(S.studio.caption || S.studio.hashtags);
  const outCard = hasOut
    ? '<section class="ss-card tint">' +
      '<div class="ss-card-h"><h3 class="ss-card-title">' + esc(t('studio.captionResult')) + '</h3></div>' +
      '<div class="ss-field"><label>' + esc(t('studio.caption')) + '</label><textarea class="ss-textarea" data-model="studio.caption" style="min-height:190px">' + esc(S.studio.caption || '') + '</textarea></div>' +
      '<div class="ss-field" style="margin-top:10px"><label>' + esc(t('studio.hashtags')) + '</label><input class="ss-input" data-model="studio.hashtags" value="' + esc(S.studio.hashtags || '') + '" placeholder="' + esc(t('draft.hashtagsPh')) + '" /></div>' +
      '<div class="ss-row" style="margin-top:10px">' +
      '<button class="ss-btn sm tonal" data-act="copy-caption">' + esc(t('studio.copyCaption')) + '</button>' +
      '<button class="ss-btn sm tonal" data-act="copy-caption-all">' + esc(t('studio.copyAll')) + '</button>' +
      '<button class="ss-btn sm" data-act="caption-save-draft">' + esc(t('studio.saveDraft')) + '</button>' +
      '</div></section>'
    : '';
  return (
    '<section class="ss-card">' +
    '<p class="ss-sub">' + esc(t('studio.captionsSub')) + '</p>' +
    '<div class="ss-field"><label>' + esc(t('studio.topic')) + '</label><input class="ss-input" data-model="studio.topic" value="' + esc(S.studio.topic || '') + '" placeholder="' + esc(t('studio.topicPh')) + '" /></div>' +
    '<div class="ss-field" style="margin-top:10px"><label>' + esc(t('studio.tone')) + '</label>' + toneChips + '</div>' +
    '<div class="ss-row" style="margin-top:12px">' +
    '<button class="ss-btn" data-act="cap-offline" style="flex:1">✨ ' + esc(t('studio.genCaption')) + '</button>' +
    '<button class="ss-btn tonal" data-act="cap-ai" style="flex:1"' + (ui.capBusy ? ' disabled' : '') + '>' + (ui.capBusy ? esc(t('common.working')) : '🧠 ' + esc(t('studio.genAI'))) + '</button>' +
    '</div>' +
    (aiReady(S) ? '' : '<p class="ss-hint" style="margin:8px 0 0">' + esc(t('ai.offlineNoChat')) + '</p>') +
    '</section>' +
    outCard
  );
}

// ---------------------------------------------------------------------------
// thumbnail generator (canvas, 1080 × 1350)
// ---------------------------------------------------------------------------
const THUMB_STYLES = {
  saffron: { bg1: '#FFF7EA', bg2: '#FFE3BC', ink: '#1E2328', sub: '#5B4630', accent: '#E8752A', badgeBg: '#0B5E57', badgeInk: '#FFFFFF', deco: 'rgba(232,117,42,0.18)', footBg: '#0B5E57', footInk: '#FFFFFF' },
  paper: { bg1: '#F6F1E7', bg2: '#E8DFCF', ink: '#1F2328', sub: '#4A4640', accent: '#C0392B', badgeBg: '#C0392B', badgeInk: '#FFFFFF', deco: 'rgba(192,57,43,0.13)', footBg: '#1F2328', footInk: '#F6F1E7' },
  midnight: { bg1: '#071726', bg2: '#113049', ink: '#F4FBFF', sub: '#B9D2E3', accent: '#38D9E6', badgeBg: '#38D9E6', badgeInk: '#062230', deco: 'rgba(56,217,230,0.16)', footBg: '#38D9E6', footInk: '#062230' },
  green: { bg1: '#063E38', bg2: '#0C6960', ink: '#FFF9EE', sub: '#D5E9E4', accent: '#F2A63C', badgeBg: '#F2A63C', badgeInk: '#3A2400', deco: 'rgba(242,166,60,0.2)', footBg: '#F2A63C', footInk: '#3A2400' },
};

function thumbFont() {
  return '"Noto Sans Devanagari", "Noto Sans", "Noto Sans Symbols 2", system-ui, sans-serif';
}

function roundRectPath(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  if (typeof ctx.roundRect === 'function') {
    ctx.roundRect(x, y, w, h, rr);
    return;
  }
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

function wrapLines(ctx, text, maxWidth) {
  const words = String(text || '').replace(/\s+/g, ' ').trim().split(' ').filter(Boolean);
  const lines = [];
  let cur = '';
  for (const w of words) {
    const test = cur ? cur + ' ' + w : w;
    if (ctx.measureText(test).width <= maxWidth) {
      cur = test;
      continue;
    }
    if (cur) {
      lines.push(cur);
      cur = '';
    }
    if (ctx.measureText(w).width > maxWidth) {
      let chunk = '';
      for (const ch of w) {
        if (chunk && ctx.measureText(chunk + ch).width > maxWidth) {
          lines.push(chunk);
          chunk = ch;
        } else {
          chunk += ch;
        }
      }
      cur = chunk;
    } else {
      cur = w;
    }
  }
  if (cur) lines.push(cur);
  return lines.length ? lines : [''];
}

function drawThumb() {
  const canvas = document.getElementById('thumbCanvas');
  if (!canvas) return;
  thumbCanvasEl = canvas;
  const W = 1080;
  const H = 1350;
  const st = THUMB_STYLES[S.studio.thumbStyle] || THUMB_STYLES.saffron;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, W, H);

  const grad = ctx.createLinearGradient(0, 0, W, H);
  grad.addColorStop(0, st.bg1);
  grad.addColorStop(1, st.bg2);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  ctx.save();
  ctx.fillStyle = st.deco;
  ctx.beginPath();
  ctx.arc(W - 110, 150, 270, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.strokeStyle = st.deco;
  ctx.lineWidth = 38;
  ctx.beginPath();
  ctx.arc(W - 30, H - 250, 230, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  ctx.fillStyle = st.accent;
  ctx.fillRect(0, 0, W, 26);

  // badge pill
  const badge = String(S.studio.thumbBadge || '').trim();
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  let topY = 220;
  if (badge) {
    ctx.font = '700 42px ' + thumbFont();
    const bw = Math.min(W - 160, ctx.measureText(badge).width + 80);
    roundRectPath(ctx, 80, 88, bw, 86, 43);
    ctx.fillStyle = st.badgeBg;
    ctx.fill();
    ctx.fillStyle = st.badgeInk;
    ctx.fillText(badge, 80 + 40, 88 + 45);
    topY = 268;
  }

  // headline
  const title = String(S.studio.thumbTitle || '').trim() || t('studio.thumbTitlePh');
  let titleFont = 800;
  let lineH = 116;
  ctx.font = titleFont + ' 94px ' + thumbFont();
  let titleLines = wrapLines(ctx, title, W - 160);
  if (titleLines.length > 4) {
    lineH = 100;
    ctx.font = '800 82px ' + thumbFont();
    titleLines = wrapLines(ctx, title, W - 160).slice(0, 6);
  } else {
    titleLines = titleLines.slice(0, 4);
  }
  ctx.fillStyle = st.ink;
  ctx.textBaseline = 'top';
  titleLines.forEach((ln, i) => ctx.fillText(ln, 80, topY + i * lineH));

  let cursor = topY + titleLines.length * lineH + 22;

  // accent rule
  ctx.fillStyle = st.accent;
  roundRectPath(ctx, 80, cursor, 190, 14, 7);
  ctx.fill();
  cursor += 54;

  // sub-line
  const sub = String(S.studio.thumbSubtitle || '').trim();
  if (sub) {
    ctx.fillStyle = st.sub;
    ctx.font = '600 52px ' + thumbFont();
    const subLines = wrapLines(ctx, sub, W - 170).slice(0, 4);
    subLines.forEach((ln, i) => {
      const yy = cursor + i * 72;
      if (yy < H - 250) ctx.fillText(ln, 80, yy);
    });
  }

  // footer band
  ctx.fillStyle = st.footBg;
  ctx.fillRect(0, H - 124, W, 124);
  ctx.fillStyle = st.footInk;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.font = '800 40px ' + thumbFont();
  ctx.fillText('SARATHI STUDIO', 80, H - 62);
  ctx.textAlign = 'right';
  ctx.font = '600 30px ' + thumbFont();
  ctx.fillText('✦ ' + t('app.tagline'), W - 70, H - 62);
  ctx.textAlign = 'left';
}

function scheduleThumbRedraw() {
  clearTimeout(thumbDrawTimer);
  thumbDrawTimer = setTimeout(drawThumb, 100);
}

function studioThumbHTML() {
  const styles = [
    ['saffron', 'studio.styleSaffron', '#F2A63C'],
    ['paper', 'studio.stylePaper', '#C0392B'],
    ['midnight', 'studio.styleMidnight', '#38D9E6'],
    ['green', 'studio.styleGreen', '#0F766E'],
  ];
  const sw =
    '<div class="ss-swatches">' +
    styles.map(([id, key, c]) => '<button class="ss-chip ' + (S.studio.thumbStyle === id ? 'is-active' : '') + '" data-act="thumb-style" data-v="' + id + '"><i style="width:10px;height:10px;border-radius:50%;background:' + c + ';display:inline-block"></i>' + esc(t(key)) + '</button>').join('') +
    '</div>';
  const last = S.studio.lastThumb;
  return (
    '<section class="ss-card tint">' +
    '<p class="ss-sub" style="margin-bottom:10px">' + esc(t('studio.thumbnailSub')) + '</p>' +
    '<div class="ss-thumb-wrap"><canvas id="thumbCanvas" width="1080" height="1350" aria-label="Thumbnail preview"></canvas></div>' +
    '<div class="ss-row" style="margin-top:10px">' +
    '<button class="ss-btn sm tonal" data-act="thumb-save">💾 ' + esc(t('studio.thumbSave')) + '</button>' +
    '<button class="ss-btn sm tonal" data-act="thumb-share">📤 ' + esc(t('studio.thumbShare')) + '</button>' +
    (last ? '<button class="ss-btn sm outline" data-act="thumb-view">🔍 ' + esc(t('studio.thumbView')) + '</button>' : '') +
    '</div>' +
    (last ? '<p class="ss-thumb-file" style="margin:8px 0 0">' + esc(last) + '</p>' : '') +
    '<p class="ss-hint" style="margin:6px 0 0">' + esc(t('studio.thumbHint')) + '</p>' +
    '</section>' +
    '<section class="ss-card">' +
    '<div class="ss-field"><label>' + esc(t('studio.thumbTitle')) + '</label><input class="ss-input" data-model="studio.thumbTitle" value="' + esc(S.studio.thumbTitle || '') + '" placeholder="' + esc(t('studio.thumbTitlePh')) + '" /></div>' +
    '<div class="ss-field" style="margin-top:10px"><label>' + esc(t('studio.thumbSubtitle')) + '</label><input class="ss-input" data-model="studio.thumbSubtitle" value="' + esc(S.studio.thumbSubtitle || '') + '" placeholder="' + esc(t('studio.thumbSubtitlePh')) + '" /></div>' +
    '<div class="ss-field" style="margin-top:10px"><label>' + esc(t('studio.thumbBadge')) + '</label><input class="ss-input" data-model="studio.thumbBadge" value="' + esc(S.studio.thumbBadge || '') + '" placeholder="' + esc(t('studio.thumbBadgePh')) + '" /></div>' +
    '<div class="ss-field" style="margin-top:10px"><label>' + esc(t('studio.thumbStyle')) + '</label>' + sw + '</div>' +
    '<button class="ss-btn block" style="margin-top:12px" data-act="thumb-generate">🎨 ' + esc(t('studio.thumbGenerate')) + '</button>' +
    '</section>'
  );
}

function studioVoiceHTML() {
  const profileOpts = VOICE_PROFILES.map(([id, label]) => '<option value="' + esc(id) + '"' + (id === S.settings.voiceProfile ? ' selected' : '') + '>' + esc(label) + '</option>').join('');
  const rateOpts = VOICE_RATES.map((r) => '<option value="' + r + '"' + (r === S.settings.voiceRate ? ' selected' : '') + '>' + r + '</option>').join('');
  return (
    '<section class="ss-card">' +
    '<p class="ss-sub">' + esc(t('studio.voiceSub')) + '</p>' +
    '<div class="ss-field"><label>' + esc(t('studio.voiceText')) + '</label><textarea class="ss-textarea" data-model="studio.voiceText" style="min-height:160px" placeholder="' + esc(t('studio.voiceTextPh')) + '">' + esc(S.studio.voiceText || '') + '</textarea></div>' +
    '<div class="ss-grid2" style="margin-top:10px">' +
    '<div class="ss-field"><label>' + esc(t('studio.voiceProfile')) + '</label><select class="ss-select" data-model="settings.voiceProfile">' + profileOpts + '</select></div>' +
    '<div class="ss-field"><label>' + esc(t('studio.voiceRate')) + '</label><select class="ss-select" data-model="settings.voiceRate">' + rateOpts + '</select></div>' +
    '</div>' +
    '<div class="ss-row" style="margin-top:12px">' +
    '<button class="ss-btn" data-act="voice-speak" style="flex:1">🔊 ' + esc(t('studio.speak')) + '</button>' +
    '<button class="ss-btn tonal" data-act="voice-copy-cmd" style="flex:1">📋 ' + esc(t('studio.copyScript')) + '</button>' +
    '</div>' +
    '<p class="ss-hint" style="margin:10px 0 0">' + esc(t('studio.voiceHint')) + '</p>' +
    '</section>'
  );
}

function studioSubsHTML() {
  return (
    '<section class="ss-card">' +
    '<p class="ss-sub">' + esc(t('studio.subtitlesSub')) + '</p>' +
    '<div class="ss-field"><label>' + esc(t('studio.subText')) + '</label><textarea class="ss-textarea" data-model="studio.subText" style="min-height:150px" placeholder="' + esc(t('studio.subTextPh')) + '">' + esc(S.studio.subText || '') + '</textarea></div>' +
    '<button class="ss-btn block" style="margin-top:12px" data-act="sub-generate">📝 ' + esc(t('studio.subGenerate')) + '</button>' +
    '</section>' +
    '<section class="ss-card">' +
    '<div class="ss-card-h"><h3 class="ss-card-title">' + esc(t('studio.subLines')) + '</h3>' +
    (S.studio.srt ? '<button class="ss-btn sm tonal" data-act="sub-copy">' + esc(t('studio.subCopySrt')) + '</button>' : '') +
    '</div>' +
    (S.studio.srt
      ? '<pre class="ss-pre" id="srtPreview">' + esc(S.studio.srt) + '</pre>'
      : '<div class="ss-empty"><span class="big">💬</span>' + esc(t('studio.subTextPh')) + '</div>') +
    '</section>'
  );
}

// ---------------------------------------------------------------------------
// Queue tab
// ---------------------------------------------------------------------------
function inQueueTab(p, tab) {
  if (tab === 'pending') return p.status === 'pending_approval';
  if (tab === 'scheduled') return p.status === 'scheduled';
  if (tab === 'drafts') return p.status === 'draft' || p.status === 'rejected';
  if (tab === 'history') return p.status === 'published' || p.status === 'failed';
  return false;
}

function queueEmptyKey(tab) {
  if (tab === 'pending') return 'queue.emptyApprovals';
  if (tab === 'scheduled') return 'queue.emptyScheduled';
  if (tab === 'drafts') return 'queue.emptyDrafts';
  return 'queue.emptyHistory';
}

function platformLabel(id) {
  const hit = PLATFORMS.find((x) => x[0] === id);
  return hit ? t(hit[1]) : id;
}

function queueViewHTML() {
  const all = S.posts;
  const count = (tab) => all.filter((p) => inQueueTab(p, tab)).length;
  const chips =
    '<div class="ss-chips">' +
    QUEUE_TABS.map(([id, key]) => {
      const c = id === 'calendar' ? '' : '<span class="cnt">' + count(id) + '</span>';
      return '<button class="ss-chip ' + (route.queueTab === id ? 'is-active' : '') + '" data-act="queue-tab" data-v="' + id + '">' + esc(t(key)) + c + '</button>';
    }).join('') +
    '</div>';

  const banner = S.settings.demoPublish
    ? '<div class="ss-banner">🧪 ' + esc(t('queue.demoBanner')) + '</div>'
    : '<div class="ss-banner off">⚠️ ' + esc(t('queue.demoBannerOff')) + '</div>';

  if (route.queueTab === 'calendar') return chips + banner + queueCalendarHTML();

  const tab = route.queueTab;
  let list = all.filter((p) => inQueueTab(p, tab));
  if (tab === 'pending' || tab === 'scheduled') {
    list = list.slice().sort((a, b) => {
      const av = Number(a.scheduledAt) || Number.MAX_SAFE_INTEGER;
      const bv = Number(b.scheduledAt) || Number.MAX_SAFE_INTEGER;
      return av - bv;
    });
  } else {
    list = list.slice().sort((a, b) => (b.updatedAt || b.createdAt || 0) - (a.updatedAt || a.createdAt || 0));
  }

  const top =
    '<div class="ss-row">' +
    '<button class="ss-btn" data-act="new-draft" style="flex:1">✏️ ' + esc(t('queue.newDraft')) + '</button>' +
    '<button class="ss-btn tonal" data-act="run-due-now" style="flex:1">▶️ ' + esc(t('queue.runDue')) + '</button>' +
    '</div>';

  const listHTML = list.length
    ? list.map((p) => postCardHTML(p, tab)).join('')
    : '<div class="ss-card"><div class="ss-empty"><span class="big">🗂</span>' + esc(t(queueEmptyKey(tab))) + '</div></div>';

  return chips + banner + top + listHTML;
}

function postCardHTML(p, tab) {
  const open = ui.expanded.has(p.id);
  const caption = String(p.caption || '');
  const longCap = caption.length > 260 || caption.split('\n').length > 6;
  const demo = !!S.settings.demoPublish;
  const actions = [];

  if (p.status === 'draft' || p.status === 'rejected') {
    actions.push(['post-edit', '✏️', t('queue.edit'), 'outline']);
    actions.push(['post-submit', '📤', t('queue.submit'), '']);
    actions.push(['post-delete', '🗑', t('queue.delete'), 'danger-soft']);
  } else if (p.status === 'pending_approval') {
    actions.push(['post-approve', '✅', t('queue.approve'), '']);
    actions.push(['post-edit', '✏️', t('queue.edit'), 'outline']);
    actions.push(['post-reject', '↩️', t('queue.reject'), 'tonal']);
    actions.push(['post-delete', '🗑', t('queue.delete'), 'danger-soft']);
  } else if (p.status === 'scheduled') {
    actions.push(['post-publish', '🚀', t('queue.publishNow'), '']);
    actions.push(['post-edit', '✏️', t('queue.edit'), 'outline']);
    actions.push(['post-unapprove', '↩️', t('queue.reject'), 'tonal']);
    actions.push(['post-delete', '🗑', t('queue.delete'), 'danger-soft']);
  } else if (p.status === 'failed') {
    actions.push(['post-retry', '🔁', t('queue.retry'), '']);
    actions.push(['post-edit', '✏️', t('queue.edit'), 'outline']);
    actions.push(['post-delete', '🗑', t('queue.delete'), 'danger-soft']);
  } else {
    actions.push(['post-delete', '🗑', t('queue.delete'), 'danger-soft']);
  }

  const meta = [];
  if (p.scheduledAt) meta.push('⏰ ' + fmtDateTime(p.scheduledAt));
  else if (p.status === 'pending_approval' || p.status === 'scheduled') meta.push('⏰ ' + t('queue.noSchedule'));
  if (p.attempts) meta.push('🔁 ' + t('queue.attempts') + ': ' + p.attempts + '/' + (p.maxRetries || 3));
  if (p.nextAttemptAt && p.status === 'scheduled') meta.push('⏭ ' + t('queue.nextAttempt') + ': ' + fmtDT(p.nextAttemptAt));
  if (p.publishedAt) meta.push('✅ ' + fmtDT(p.publishedAt));
  if (p.approvedAt && !p.publishedAt) meta.push('👍 ' + fmtDT(p.approvedAt));

  const hist = Array.isArray(p.history) ? p.history.slice(0, 4) : [];
  const log = hist.length
    ? '<div class="ss-log">' +
      hist.map((h) => {
        const txt = h.ok
          ? t('queue.publishedLabel') + (h.demo ? ' · Demo' : '') + (h.ref ? ' · ' + h.ref : '')
          : t('queue.lastError') + ': ' + (h.error || '—');
        return '<div class="' + (h.ok ? '' : 'bad') + '">' + esc(fmtDT(h.ts) + ' — ' + txt) + '</div>';
      }).join('') +
      '</div>'
    : '';

  return (
    '<article class="ss-card ss-post" data-post="' + esc(p.id) + '">' +
    '<div class="ss-post-head"><div class="ss-post-title">' + esc(p.title || '—') + '</div>' +
    '<span class="ss-badge ' + esc(p.status) + '">' + esc(statusLabel(p.status)) + '</span></div>' +
    (caption
      ? '<div class="ss-post-caption' + (open ? ' open' : '') + '">' + esc(caption) + '</div>' +
        (longCap ? '<button class="ss-btn ghost sm" data-act="post-toggle" data-id="' + esc(p.id) + '" style="align-self:flex-start">' + esc(open ? t('common.close') : t('common.viewAll')) + '</button>' : '')
      : '') +
    (p.hashtags ? '<div class="ss-tags">' + esc(p.hashtags) + '</div>' : '') +
    '<div class="ss-post-meta">' +
    '<span>📲 ' + esc((p.platforms || []).map(platformLabel).join(' · ') || '—') + '</span>' +
    meta.map((m) => '<span>' + esc(m) + '</span>').join('') +
    '</div>' +
    (p.lastError ? '<div class="ss-banner off">⚠️ ' + esc(t('queue.lastError') + ': ' + p.lastError) + '</div>' : '') +
    (p.history && p.history.length ? '<div class="ss-label">' + esc(t('queue.publishLog')) + '</div>' + log : '') +
    '<div class="ss-post-actions">' +
    actions.map(([act, ico, label, cls]) => '<button class="ss-btn sm ' + cls + '" data-act="' + act + '" data-id="' + esc(p.id) + '">' + ico + ' ' + esc(label) + '</button>').join('') +
    (p.status === 'scheduled' ? '<span class="ss-small ss-muted" style="align-self:center">' + (demo ? '🧪 Demo' : '⚠️ Live adapter off') + '</span>' : '') +
    '</div>' +
    '</article>'
  );
}

function weekdayShort() {
  return getLang() === 'hi' ? ['रवि', 'सोम', 'मंगल', 'बुध', 'गुरु', 'शुक्र', 'शनि'] : ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
}

function monthLabel(y, m) {
  try {
    return new Intl.DateTimeFormat(locale(), { month: 'long', year: 'numeric' }).format(new Date(y, m, 1));
  } catch (e) {
    return (m + 1) + '/' + y;
  }
}

function queueCalendarHTML() {
  const y = route.calY;
  const m = route.calM;
  const firstDow = new Date(y, m, 1).getDay();
  const daysInMonth = new Date(y, m + 1, 0).getDate();
  const todayStr = ymd(new Date());

  const postsByDay = {};
  for (const p of S.posts) {
    if (!p.scheduledAt) continue;
    const key = ymd(new Date(Number(p.scheduledAt)));
    if (!postsByDay[key]) postsByDay[key] = [];
    postsByDay[key].push(p);
  }

  let cells = '';
  for (let i = 0; i < firstDow; i++) cells += '<div class="ss-cal-cell blank"></div>';
  for (let d = 1; d <= daysInMonth; d++) {
    const key = y + '-' + pad2(m + 1) + '-' + pad2(d);
    const list = postsByDay[key] || [];
    const cls = ['ss-cal-cell'];
    if (list.length) cls.push('has');
    if (key === todayStr) cls.push('today');
    if (key === route.calDay) cls.push('sel');
    const dots = list.slice(0, 3).map(() => '<i></i>').join('');
    cells += '<button class="' + cls.join(' ') + '" data-act="cal-day" data-v="' + key + '">' + d + (dots ? '<span class="ss-cal-dots">' + dots + '</span>' : '') + '</button>';
  }
  const totalCells = firstDow + daysInMonth;
  const tail = (7 - (totalCells % 7)) % 7;
  for (let i = 0; i < tail; i++) cells += '<div class="ss-cal-cell blank"></div>';

  const dayPosts = (postsByDay[route.calDay] || []).slice().sort((a, b) => Number(a.scheduledAt) - Number(b.scheduledAt));
  let selLabel = route.calDay;
  try {
    const [yy, mm, dd] = route.calDay.split('-').map(Number);
    selLabel = fmtDay(new Date(yy, mm - 1, dd).getTime());
  } catch (e) {
    /* keep raw */
  }

  return (
    '<section class="ss-card">' +
    '<div class="ss-cal-head">' +
    '<button class="ss-btn sm outline" data-act="cal-prev" aria-label="Previous month">‹</button>' +
    '<div class="ss-strong" style="font-size:15px">' + esc(monthLabel(y, m)) + '</div>' +
    '<button class="ss-btn sm outline" data-act="cal-next" aria-label="Next month">›</button>' +
    '</div>' +
    '<div class="ss-cal-grid">' +
    weekdayShort().map((w) => '<div class="ss-cal-dow">' + esc(w) + '</div>').join('') +
    cells +
    '</div>' +
    '<div class="ss-row" style="margin-top:10px">' +
    '<button class="ss-btn sm tonal" data-act="cal-today">' + esc(t('common.today')) + '</button>' +
    '<button class="ss-btn sm tonal" data-act="cal-pick">📅 ' + esc(t('draft.pickDate')) + '</button>' +
    (S.posts.some((p) => p.scheduledAt && ymd(new Date(Number(p.scheduledAt))) === route.calDay) ? '<span class="ss-small ss-muted">● ' + esc(t('auto.stepsCount', { n: dayPosts.length })) + '</span>' : '') +
    '</div>' +
    '</section>' +
    '<section class="ss-card">' +
    '<div class="ss-card-h"><h3 class="ss-card-title">' + esc(t('queue.dayPosts', { date: selLabel })) + '</h3>' +
    '<button class="ss-btn sm" data-act="new-draft">＋ ' + esc(t('queue.newDraft')) + '</button></div>' +
    (dayPosts.length
      ? dayPosts.map((p) => postCardHTML(p, 'calendar')).join('')
      : '<div class="ss-empty"><span class="big">📅</span>' + esc(t('queue.noDayPosts')) + '</div>') +
    '</section>'
  );
}

// ---------------------------------------------------------------------------
// AI tab
// ---------------------------------------------------------------------------
const OLLAMA_SETUP = 'pkg update && pkg install -y ollama\nollama serve';

function aiEngineHTML() {
  const provider = S.aiProvider || 'ollama';
  const info = AI_PROVIDERS[provider] || AI_PROVIDERS.ollama;
  const ready = aiReady(S);
  const provOpts = Object.keys(AI_PROVIDERS)
    .map((k) => '<option value="' + esc(k) + '"' + (k === provider ? ' selected' : '') + '>' + esc(AI_PROVIDERS[k].label) + '</option>')
    .join('');
  let body = '';

  if (provider === 'ollama') {
    const models = Array.isArray(S.ollamaModels) ? S.ollamaModels : [];
    const modelOpts = models.length
      ? models.map((m) => '<option value="' + esc(m) + '"' + (m === S.activeModel ? ' selected' : '') + '>' + esc(m) + '</option>').join('')
      : '<option value="">' + esc(t('home.ollamaOffline')) + '</option>';
    const pullModel = String(ui.pullModel || 'llama3.2:1b');
    body =
      '<div class="ss-field"><label>' + esc(t('ai.ollamaUrl')) + '</label><input class="ss-input" data-model="ollamaUrl" value="' + esc(S.ollamaUrl || '') + '" placeholder="http://127.0.0.1:11434" inputmode="url" autocapitalize="off" /></div>' +
      '<div class="ss-row" style="margin-top:10px;flex-wrap:wrap">' +
      '<button class="ss-btn sm tonal" data-act="ai-detect"' + (ui.detectBusy ? ' disabled' : '') + '>' + (ui.detectBusy ? '⏳ ' + esc(t('ai.detectBusy')) : esc(t('ai.detect'))) + '</button>' +
      '<button class="ss-btn sm outline" data-act="ai-refresh"' + (ui.modelsBusy ? ' disabled' : '') + '>' + (ui.modelsBusy ? '⏳ ' + esc(t('common.working')) : '🔄 ' + esc(t('ai.refreshModels'))) + '</button>' +
      '<button class="ss-btn sm outline" data-act="ai-save-url">' + esc(t('common.save')) + '</button>' +
      '</div>' +
      '<div class="ss-field" style="margin-top:10px"><label>' + esc(t('ai.activeModel')) + '</label>' +
      '<select class="ss-select" data-act="ai-model">' + modelOpts + '</select></div>' +
      '<hr class="ss-divider" />' +
      '<div class="ss-sub" style="font-weight:600">' + esc(t('ai.pullTitle')) + '</div>' +
      '<p class="ss-hint" style="margin:4px 0 8px">' + esc(t('ai.pullSub')) + '</p>' +
      '<div class="ss-field"><label>' + esc(t('ai.pullModel')) + '</label><input class="ss-input" data-ui="pullModel" value="' + esc(pullModel) + '" placeholder="llama3.2:1b" autocapitalize="off" /></div>' +
      '<div class="ss-chips" style="margin:8px 0">' +
      OLLAMA_QUICK_MODELS.map((m) => '<button class="ss-chip' + (pullModel === m ? ' is-active' : '') + '" data-act="ai-pull-pick" data-name="' + esc(m) + '">' + esc(m) + '</button>').join('') +
      '</div>' +
      '<button class="ss-btn sm tonal block" data-act="ai-pull"' + (ui.pullBusy ? ' disabled' : '') + '>' +
      (ui.pullBusy ? '⏳ ' + esc(t('ai.pulling', { status: ui.pullStatus || '' })) : '⬇️ ' + esc(t('ai.pullStart'))) +
      '</button>' +
      '<p class="ss-hint" style="margin:8px 0 0">' + esc(t('ai.voiceNote')) + '</p>' +
      '<hr class="ss-divider" />' +
      '<button class="ss-btn sm outline" data-act="ai-help">' + (ui.aiHelpOpen ? '▾ ' : '▸ ') + esc(t('ai.setupTitle')) + '</button>' +
      (ui.aiHelpOpen
        ? '<p class="ss-hint" style="margin:8px 0 6px">' + esc(t('ai.setupSub')) + '</p>' +
          '<pre class="ss-code">' + esc(OLLAMA_SETUP) + '</pre>' +
          '<div class="ss-row" style="gap:6px;flex-wrap:wrap;margin-top:8px">' +
          '<button class="ss-btn sm" data-act="ai-copy-setup">' + esc(t('ai.copySetup')) + '</button>' +
          '<a class="ss-btn sm outline" href="https://play.google.com/store/search?q=Termux&c=apps" target="_blank" rel="noopener">' + esc(t('ai.openTermux')) + '</a>' +
          '<a class="ss-btn sm outline" href="https://play.google.com/store/search?q=PocketPal%20AI&c=apps" target="_blank" rel="noopener">' + esc(t('ai.openPocketpal')) + '</a>' +
          '</div>'
        : '');
  } else {
    body =
      '<div class="ss-field"><label>' + esc(t('ai.apiBaseUrl')) + '</label><input class="ss-input" data-model="api.baseUrl" value="' + esc(S.api.baseUrl || info.baseUrl || '') + '" placeholder="' + esc(info.baseUrl || 'https://.../v1') + '" inputmode="url" autocapitalize="off" /></div>' +
      (info.needsKey
        ? '<div class="ss-field" style="margin-top:10px"><label>' + esc(t('ai.apiKey')) + '</label>' +
          '<input class="ss-input" type="' + (ui.apiKeyVisible ? 'text' : 'password') + '" data-model="api.apiKey" value="' + esc(S.api.apiKey || '') + '" placeholder="' + esc(t('ai.apiKeyPh')) + '" autocomplete="off" autocapitalize="off" />' +
          '<p class="ss-hint" style="margin:6px 0 0">' + esc(t('ai.apiKeyHint')) + '</p></div>'
        : '') +
      '<div class="ss-field" style="margin-top:10px"><label>' + esc(t('ai.apiModel')) + '</label><input class="ss-input" data-model="api.model" value="' + esc(S.api.model || info.model || '') + '" placeholder="' + esc(info.model || 'model-id') + '" autocapitalize="off" /></div>' +
      '<div class="ss-row" style="margin-top:10px;flex-wrap:wrap">' +
      '<button class="ss-btn sm tonal" data-act="ai-save-api"' + (ui.apiTestBusy ? ' disabled' : '') + '>' +
      (ui.apiTestBusy ? '⏳ ' + esc(t('ai.checking')) : esc(t('ai.saveApi'))) + '</button>' +
      (info.needsKey ? '<button class="ss-btn sm outline" data-act="ai-toggle-key" aria-label="API key">' + (ui.apiKeyVisible ? '🙈' : '👁') + '</button>' : '') +
      '</div>' +
      '<p class="ss-hint" style="margin:8px 0 0">' + esc(t('ai.apiLocalHint')) + '</p>';
  }

  return (
    '<section class="ss-card tint">' +
    '<div class="ss-card-h"><h3 class="ss-card-title"><span class="ss-emoji">🧠</span>' + esc(t('ai.engine')) + '</h3>' +
    '<span class="ss-badge ' + (ready ? 'ok' : '') + '">' + esc(ready ? t('ai.ready') : t('ai.notReady')) + '</span></div>' +
    '<p class="ss-sub" style="margin:0 0 10px">' + esc(t('ai.engineSub')) + '</p>' +
    '<div class="ss-field"><label>' + esc(t('ai.provider')) + '</label>' +
    '<select class="ss-select" data-act="ai-provider">' + provOpts + '</select></div>' +
    '<hr class="ss-divider" />' +
    body +
    '</section>'
  );
}

function aiViewHTML() {
  const ready = aiReady(S);
  const conn = aiEngineHTML();

  const chat =
    '<section class="ss-card">' +
    '<div class="ss-card-h"><h3 class="ss-card-title"><span class="ss-emoji">💬</span>' + esc(t('ai.testChat')) + '</h3>' +
    (ready ? '<span class="ss-badge ok">' + esc(aiLabel(S)) + '</span>' : '') + '</div>' +
    '<div class="ss-field"><textarea class="ss-textarea" data-model="ai.draft" style="min-height:110px" placeholder="' + esc(t('ai.promptPh')) + '">' + esc(S.ai.draft || '') + '</textarea></div>' +
    '<button class="ss-btn block" style="margin-top:10px" data-act="ai-ask"' + (ui.aiBusy ? ' disabled' : '') + '>' + (ui.aiBusy ? '⏳ ' + esc(t('ai.thinking')) : esc(t('ai.ask'))) + '</button>' +
    (!ready ? '<p class="ss-hint" style="margin:8px 0 0">' + esc(t('ai.offlineNoChat')) + '</p>' : '') +
    '</section>';

  const resp = (S.ai.lastResponse || S.ai.lastTask)
    ? '<section class="ss-card tint">' +
      '<div class="ss-card-h"><h3 class="ss-card-title">' + esc(t('ai.response')) + '</h3>' +
      (S.ai.lastTask ? '<span class="ss-badge">' + esc(S.ai.lastTask) + '</span>' : '') + '</div>' +
      '<div class="ss-response">' + esc(S.ai.lastResponse || '') + '</div>' +
      '<div class="ss-row" style="margin-top:10px">' +
      '<button class="ss-btn sm" data-act="ai-response-draft">📝 ' + esc(t('ai.saveResponseDraft')) + '</button>' +
      '<button class="ss-btn sm tonal" data-act="ai-response-copy">📋 ' + esc(t('common.copy')) + '</button>' +
      '</div></section>'
    : '';

  const prompts =
    '<section class="ss-card">' +
    '<div class="ss-card-h"><h3 class="ss-card-title"><span class="ss-emoji">📚</span>' + esc(t('ai.prompts')) + '</h3>' +
    '<button class="ss-btn sm" data-act="prompt-new">＋ ' + esc(t('ai.newPrompt')) + '</button></div>' +
    '<p class="ss-sub">' + esc(t('ai.promptsSub')) + '</p>' +
    (S.prompts.length
      ? S.prompts.map((pr) => {
          return (
            '<div class="ss-rowitem"><span class="ico">' + (pr.builtin ? '⭐' : '📝') + '</span>' +
            '<div class="ss-grow"><div class="ss-rowitem-title ss-ellipsis">' + esc(pr.name) + '</div>' +
            '<div class="ss-rowitem-sub">' + esc(pr.category || '—') + (pr.builtin ? ' · built-in' : '') + '</div></div>' +
            '<div class="ss-row" style="gap:4px">' +
            '<button class="ss-btn sm" data-act="prompt-run" data-id="' + esc(pr.id) + '">▶</button>' +
            '<button class="ss-btn sm outline" data-act="prompt-edit" data-id="' + esc(pr.id) + '" aria-label="' + esc(t('common.edit')) + '">✏️</button>' +
            (!pr.builtin ? '<button class="ss-btn sm danger-soft" data-act="prompt-delete" data-id="' + esc(pr.id) + '" aria-label="' + esc(t('common.delete')) + '">🗑</button>' : '') +
            '</div></div>'
          );
        }).join('')
      : '<div class="ss-empty">—</div>') +
    '</section>';

  const usageCard = aiUsageHTML();

  const voice =
    '<section class="ss-card accent">' +
    '<div class="ss-card-h"><h3 class="ss-card-title"><span class="ss-emoji">🔊</span>' + esc(t('ai.voiceTitle')) + '</h3></div>' +
    '<p class="ss-sub">' + esc(t('ai.voiceSub')) + '</p>' +
    '<button class="ss-btn tonal block" data-act="open-voice">' + esc(t('ai.voiceOpen')) + ' →</button>' +
    '</section>';

  return conn + chat + resp + prompts + usageCard + voice;
}

function aiUsageHTML() {
  const totalIn = S.usage.reduce((n, u) => n + (Number(u.tokensIn) || 0), 0);
  const totalOut = S.usage.reduce((n, u) => n + (Number(u.tokensOut) || 0), 0);
  const totalCost = S.usage.reduce((n, u) => n + (Number(u.cost) || 0), 0);

  // last 7 days buckets
  const days = [];
  const now = new Date();
  for (let i = 6; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
    const key = ymd(d);
    const toks = S.usage
      .filter((u) => ymd(new Date(Number(u.ts) || 0)) === key)
      .reduce((n, u) => n + (Number(u.tokensIn) || 0) + (Number(u.tokensOut) || 0), 0);
    days.push({ key, toks, label: getLang() === 'hi' ? ['र', 'सो', 'मं', 'बु', 'गु', 'शु', 'श'][d.getDay()] : ['S', 'M', 'T', 'W', 'T', 'F', 'S'][d.getDay()] });
  }
  const max = Math.max(1, ...days.map((x) => x.toks));
  const bars =
    '<div class="ss-bars">' +
    days.map((d) => '<div class="ss-bar-col"><div class="ss-bar" style="height:' + Math.max(3, Math.round((d.toks / max) * 100)) + '%" title="' + esc(d.toks + ' tokens') + '"></div><span>' + esc(d.label) + '</span></div>').join('') +
    '</div>';

  const recent = S.usage.slice(-6).reverse();
  return (
    '<section class="ss-card">' +
    '<div class="ss-card-h"><h3 class="ss-card-title"><span class="ss-emoji">📊</span>' + esc(t('ai.usage')) + '</h3></div>' +
    '<p class="ss-sub">' + esc(t('ai.usageSub')) + '</p>' +
    '<div class="ss-stats" style="grid-template-columns:repeat(4,1fr)">' +
    '<div class="ss-stat" style="cursor:default"><b>' + S.usage.length + '</b><span>' + esc(t('ai.requests')) + '</span></div>' +
    '<div class="ss-stat" style="cursor:default"><b>' + totalIn + '</b><span>' + esc(t('ai.tokensIn')) + '</span></div>' +
    '<div class="ss-stat" style="cursor:default"><b>' + totalOut + '</b><span>' + esc(t('ai.tokensOut')) + '</span></div>' +
    '<div class="ss-stat" style="cursor:default"><b>' + (totalCost ? '₹' + totalCost.toFixed(2) : '₹0') + '</b><span>' + esc(t('ai.cost')) + '</span></div>' +
    '</div>' +
    '<div class="ss-label" style="margin:12px 0 0">' + esc(t('ai.last7')) + '</div>' +
    bars +
    '<div class="ss-label" style="margin:8px 0 0">' + esc(t('ai.recent')) + '</div>' +
    (recent.length
      ? recent.map((u) => {
          return (
            '<div class="ss-rowitem"><span class="ico">🧠</span><div class="ss-grow">' +
            '<div class="ss-rowitem-title ss-ellipsis">' + esc(u.task || 'AI') + '</div>' +
            '<div class="ss-rowitem-sub">' + esc(fmtDT(u.ts) + ' · ' + (u.model || '—')) + '</div></div>' +
            '<div style="text-align:right"><div class="ss-strong" style="font-size:13px">' + esc((Number(u.tokensIn) || 0) + (Number(u.tokensOut) || 0)) + '</div>' +
            '<div class="ss-small ss-muted">' + esc(t('ai.freeLocal')) + '</div></div></div>'
          );
        }).join('')
      : '<div class="ss-empty">' + esc(t('ai.noUsage')) + '</div>') +
    '</section>'
  );
}

// ---------------------------------------------------------------------------
// More tab + sub screens
// ---------------------------------------------------------------------------
function moreViewHTML() {
  const cards = [
    ['automation', '⚡', 'more.automation', 'more.automationSub'],
    ['safety', '🛡️', 'more.safety', 'more.safetySub'],
    ['integrations', '🔌', 'more.integrations', 'more.integrationsSub'],
    ['settings', '⚙️', 'more.settings', 'more.settingsSub'],
  ];
  const links =
    '<section class="ss-card">' +
    cards.map(([id, ico, title, sub]) => {
      return (
        '<div class="ss-rowitem clickable" data-act="open-sub" data-v="' + id + '">' +
        '<span class="ico">' + ico + '</span>' +
        '<div class="ss-grow"><div class="ss-rowitem-title">' + esc(t(title)) + '</div>' +
        '<div class="ss-rowitem-sub">' + esc(t(sub)) + '</div></div>' +
        '<span class="chev">›</span></div>'
      );
    }).join('') +
    '</section>';

  const lang =
    '<section class="ss-card"><div class="ss-card-h"><h3 class="ss-card-title"><span class="ss-emoji">🌐</span>' + esc(t('more.langTitle')) + '</h3></div>' +
    '<div class="ss-row">' +
    '<button class="ss-chip ' + (getLang() === 'hi' ? 'is-active' : '') + '" data-act="set-lang" data-v="hi">हिंदी</button>' +
    '<button class="ss-chip ' + (getLang() === 'en' ? 'is-active' : '') + '" data-act="set-lang" data-v="en">English</button>' +
    '</div></section>';

  const widgets =
    '<section class="ss-card"><div class="ss-card-h"><h3 class="ss-card-title"><span class="ss-emoji">📊</span>' + esc(t('more.widgets')) + '</h3></div>' +
    '<p class="ss-sub">' + esc(t('more.widgetsDesc')) + '</p>' +
    '<div class="ss-label">' + esc(t('more.launcher')) + '</div>' +
    '<p class="ss-sub" style="margin:4px 0 0">' + esc(t('more.launcherDesc')) + '</p></section>';

  const about =
    '<section class="ss-card tint"><div class="ss-card-h"><h3 class="ss-card-title"><span class="ss-emoji">🪶</span>' + esc(t('more.about')) + '</h3>' +
    '<span class="ss-badge scheduled">v1.2.0</span></div>' +
    '<p class="ss-sub">' + esc(t('more.aboutSub')) + '</p>' +
    '<p class="ss-hint" style="margin:0">' + esc(t('settings.aboutText')) + '</p></section>';

  return links + lang + widgets + about;
}

function subViewHTML(sub) {
  if (sub === 'automation') return automationViewHTML();
  if (sub === 'safety') return safetyViewHTML();
  if (sub === 'integrations') return integrationsViewHTML();
  if (sub === 'settings') return settingsViewHTML();
  return '';
}

// ---------------------------------------------------------------------------
// Automation Builder
// ---------------------------------------------------------------------------
function normMacro(m) {
  const x = { ...m };
  x.name = String(x.name || '');
  x.enabled = x.enabled !== false;
  x.trigger = { type: 'manual', ...(x.trigger || {}) };
  if (!TRIGGER_TYPES.includes(x.trigger.type)) x.trigger.type = 'manual';
  x.steps = Array.isArray(x.steps) ? x.steps : [];
  return x;
}

function stepLabel(type) {
  return t(STEP_LABEL[type] || type);
}

function automationViewHTML() {
  const bat = device.battery || {};
  const net = device.network || {};
  const recOn = !!S.recording?.active;

  const deviceCard =
    '<section class="ss-card"><div class="ss-card-h"><h3 class="ss-card-title"><span class="ss-emoji">📱</span>' + esc(t('auto.deviceNow')) + '</h3></div>' +
    '<dl class="ss-kv">' +
    '<dt>🔋 ' + esc(t('home.battery')) + '</dt><dd>' + esc(t('auto.triggerBattery', { level: bat.level == null ? '—' : bat.level, state: bat.charging ? t('home.charging') : t('home.notCharging') })) + '</dd>' +
    '<dt>🌐 ' + esc(t('home.network')) + '</dt><dd>' + esc(t('auto.networkState', { state: (net.online ? t('home.online') : t('home.offline')) + (net.type && net.type !== 'unknown' ? ' · ' + net.type : '') })) + '</dd>' +
    '</dl></section>';

  const recCard =
    '<section class="ss-card ' + (recOn ? 'accent' : '') + '">' +
    '<div class="ss-card-h"><h3 class="ss-card-title"><span class="ss-emoji">⏺</span>' + esc(t('auto.record')) + '</h3>' +
    (recOn ? '<span class="ss-badge rec">● ' + esc(t('auto.recordingNow')) + '</span>' : '') + '</div>' +
    '<p class="ss-sub">' + esc(t('auto.recordHint')) + '</p>' +
    (recOn
      ? '<div class="ss-row"><span class="ss-strong ss-grow">' + esc(t('auto.recording') + ' · ' + t('auto.stepsCount', { n: (S.recording.steps || []).length })) + '</span>' +
        '<button class="ss-btn sm saffron" data-act="stop-record">' + esc(t('auto.stopRecord')) + '</button></div>'
      : '<button class="ss-btn tonal block" data-act="start-record">⏺ ' + esc(t('auto.record')) + '</button>') +
    '</section>';

  const list = S.macros.map((raw) => {
    const m = normMacro(raw);
    const steps = m.steps.length
      ? m.steps.map((st, i) => '<div class="ss-step"><span class="num">' + (i + 1) + '</span><div class="ss-grow"><div class="stype">' + esc(stepLabel(st.type)) + '</div>' + (st.param ? '<div class="sparam">' + esc(st.param) + '</div>' : '') + '</div></div>').join('')
      : '<div class="ss-hint">' + esc(t('auto.needSteps')) + '</div>';
    return (
      '<section class="ss-card"><div class="ss-post-head"><div class="ss-grow">' +
      '<div class="ss-post-title">' + esc(m.name || '—') + '</div>' +
      '<div class="ss-small ss-muted">' + esc(triggerLabel(m.trigger)) + '</div></div>' +
      '<button class="ss-switch ' + (m.enabled ? 'on' : '') + '" data-act="macro-toggle" data-id="' + esc(m.id) + '" role="switch" aria-checked="' + m.enabled + '" aria-label="' + esc(t('auto.enabled')) + '"></button></div>' +
      '<div class="ss-col" style="gap:6px;margin:8px 0">' + steps + '</div>' +
      '<div class="ss-small ss-muted">' + esc(t('auto.lastRun') + ': ' + (m.lastRun ? fmtDT(m.lastRun) : t('auto.never'))) + '</div>' +
      '<div class="ss-post-actions">' +
      '<button class="ss-btn sm" data-act="macro-run" data-id="' + esc(m.id) + '">▶ ' + esc(t('auto.runNow')) + '</button>' +
      '<button class="ss-btn sm outline" data-act="macro-edit" data-id="' + esc(m.id) + '">✏️ ' + esc(t('common.edit')) + '</button>' +
      '<button class="ss-btn sm danger-soft" data-act="macro-delete" data-id="' + esc(m.id) + '">🗑 ' + esc(t('auto.delete')) + '</button>' +
      '</div></section>'
    );
  }).join('');

  return (
    deviceCard + recCard +
    '<div class="ss-row" style="justify-content:space-between;margin:4px 2px 0">' +
    '<div class="ss-section-title" style="margin:0">' + esc(t('auto.macros')) + ' · ' + S.macros.length + '</div>' +
    '<button class="ss-btn sm" data-act="macro-new">＋ ' + esc(t('auto.newMacro')) + '</button></div>' +
    '<div class="ss-banner teal">⏱ ' + esc(t('auto.triggerDesc')) + '</div>' +
    (S.macros.length ? list : '<div class="ss-card"><div class="ss-empty"><span class="big">⚡</span>' + esc(t('auto.empty')) + '</div></div>')
  );
}

function macroModalBody(m) {
  const d = m.data || (m.data = { name: '', enabled: true, trigger: { type: 'manual' }, steps: [] });
  const tr = d.trigger || (d.trigger = { type: 'manual' });
  const steps = Array.isArray(d.steps) ? d.steps : (d.steps = []);
  const trOpts = TRIGGER_TYPES.map((id) => '<option value="' + id + '"' + (tr.type === id ? ' selected' : '') + '>' + esc(t(TRIGGER_LABEL[id])) + '</option>').join('');
  const stepOpts = MACRO_STEP_TYPES.map((id) => '<option value="' + id + '"' + ((m.stepType || 'notify') === id ? ' selected' : '') + '>' + esc(stepLabel(id)) + '</option>').join('');
  const paramNeeded = (m.stepType || 'notify') !== 'approve' && (m.stepType || 'notify') !== 'run_scheduler';

  let triggerExtra = '';
  if (tr.type === 'interval') {
    triggerExtra = '<div class="ss-field" style="margin-top:8px"><label>' + esc(t('auto.interval')) + ' (min)</label><input class="ss-input" type="number" min="15" step="5" data-mfield="trigger.interval" value="' + esc(tr.interval || 60) + '" /></div>';
  } else if (tr.type === 'daily') {
    triggerExtra = '<div class="ss-field" style="margin-top:8px"><label>' + esc(t('auto.time')) + '</label>' +
      '<button class="ss-btn sm tonal" data-act="macro-pick-time" style="align-self:flex-start">🕘 ' + esc(tr.time || '09:00') + '</button></div>';
  } else if (tr.type === 'batteryLow') {
    triggerExtra = '<div class="ss-field" style="margin-top:8px"><label>Battery ≤ %</label><input class="ss-input" type="number" min="5" max="50" data-mfield="trigger.battery" value="' + esc(tr.battery || 20) + '" /></div>';
  }

  const stepRows = steps.length
    ? steps.map((st, i) => {
        return (
          '<div class="ss-step"><span class="num">' + (i + 1) + '</span>' +
          '<div class="ss-grow"><div class="stype">' + esc(stepLabel(st.type)) + '</div>' + (st.param ? '<div class="sparam">' + esc(st.param) + '</div>' : '') + '</div>' +
          '<button class="ss-btn sm ghost" data-act="macro-step-remove" data-v="' + i + '" aria-label="' + esc(t('common.remove')) + '">✕</button></div>'
        );
      }).join('')
    : '<div class="ss-hint">' + esc(t('auto.needSteps')) + '</div>';

  return (
    '<div class="ss-field"><label>' + esc(t('auto.macroName')) + '</label><input class="ss-input" data-mfield="name" value="' + esc(d.name || '') + '" placeholder="' + esc(t('auto.macroNamePh')) + '" /></div>' +
    '<div class="ss-split"><span class="ss-label">' + esc(t('auto.enabled')) + '</span>' +
    '<button class="ss-switch ' + (d.enabled !== false ? 'on' : '') + '" data-act="macro-toggle-enabled" role="switch" aria-checked="' + (d.enabled !== false) + '"></button></div>' +
    '<div class="ss-field"><label>' + esc(t('auto.trigger')) + '</label><select class="ss-select" data-mmacro="triggerType">' + trOpts + '</select>' + triggerExtra + '</div>' +
    '<div class="ss-field"><label>' + esc(t('auto.actions')) + '</label><div class="ss-col" style="gap:6px">' + stepRows + '</div></div>' +
    '<div class="ss-step-add">' +
    '<div class="ss-field"><label>' + esc(t('auto.addStep')) + '</label><select class="ss-select" data-mmacro="stepType">' + stepOpts + '</select></div>' +
    '<div class="ss-field"><label>' + esc(t('auto.stepParam')) + '</label><input class="ss-input" data-mmacro="stepParam" value="' + esc(m.stepParam || '') + '" placeholder="' + (paramNeeded ? esc(t('auto.stepParam')) : '—') + '"' + (paramNeeded ? '' : ' disabled') + ' /></div>' +
    '<button class="ss-btn sm" data-act="macro-step-add" style="height:42px">＋</button>' +
    '</div>'
  );
}

// ---------------------------------------------------------------------------
// Safety Layer
// ---------------------------------------------------------------------------
const RULE_GROUPS = [
  { g: 'allow.commands', list: () => S.allow.commands, title: 'safety.allowList', label: 'safety.commands', addKey: 'safety.addAllowCmd', icon: '✅', domain: false },
  { g: 'allow.domains', list: () => S.allow.domains, title: 'safety.allowList', label: 'safety.domains', addKey: 'safety.addAllowDomain', icon: '🌐', domain: true },
  { g: 'deny.commands', list: () => S.deny.commands, title: 'safety.denyList', label: 'safety.commands', addKey: 'safety.addDenyCmd', icon: '⛔', domain: false },
  { g: 'deny.domains', list: () => S.deny.domains, title: 'safety.denyList', label: 'safety.domains', addKey: 'safety.addDenyDomain', icon: '🚫', domain: true },
];

const AUDIT_ICON = {
  publish: '🚀', publish_failed: '⚠️', approve: '👍', submit: '📤', reject: '↩️', retry: '🔁',
  post_created: '📝', post_deleted: '🗑', rss: '📡', ai: '🧠', macro: '⚡', safety_blocked: '⛔',
  safety_rule: '🛡️', safety_gate: '🔎', safety_audit_cleared: '🧹', pin_set: '🔐', pin_changed: '🔐',
  pin_disabled: '🔓', settings: '⚙️', backup: '💾', backup_import: '📥', reset: '♻️', notion: '📓',
  drive: '☁️', github: '🐙', digest: '📰', email: '✉️', draft: '✏️', post_edited: '✏️',
};

function safetySubHTML() {
  const pinOn = !!S.settings.pinHash;
  const lockCard =
    '<section class="ss-card"><div class="ss-card-h"><h3 class="ss-card-title"><span class="ss-emoji">🔐</span>' + esc(t('safety.lock')) + '</h3>' +
    '<span class="ss-badge ' + (pinOn ? 'ok' : '') + '">' + esc(pinOn ? t('safety.lockEnabled') : t('safety.lockDisabled')) + '</span></div>' +
    '<p class="ss-sub">' + esc(t('safety.lockSub')) + '</p>' +
    '<div class="ss-row">' +
    '<button class="ss-btn sm" data-act="pin-set">' + esc(pinOn ? t('safety.changePin') : t('safety.setPin')) + '</button>' +
    (pinOn ? '<button class="ss-btn sm tonal" data-act="lock-now">🔒 ' + esc(t('safety.lockNow')) + '</button>' : '') +
    (pinOn ? '<button class="ss-btn sm danger-soft" data-act="pin-disable">' + esc(t('safety.disableLock')) + '</button>' : '') +
    '</div>' +
    '<p class="ss-hint" style="margin:10px 0 0">' + esc(t('safety.biometricNote')) + '</p>' +
    '</section>';

  const gate =
    '<section class="ss-card"><div class="ss-split"><div><h3 class="ss-card-title">' + esc(t('safety.gate')) + '</h3>' +
    '<p class="ss-sub" style="margin:4px 0 0">' + esc(t('safety.gateSub')) + '</p></div>' +
    '<button class="ss-switch ' + (S.settings.destructiveApproval ? 'on' : '') + '" data-act="toggle-setting" data-v="destructiveApproval" role="switch" aria-checked="' + !!S.settings.destructiveApproval + '"></button></div>' +
    '<p class="ss-hint" style="margin:8px 0 0">' + esc(t('safety.destructiveSub')) + '</p></section>';

  const lists = RULE_GROUPS.map((grp) => {
    const items = grp.list();
    const chips = items.length
      ? items.map((v, i) => '<span class="ss-rule-chip">' + esc(v) + '<button data-act="rule-remove" data-g="' + grp.g + '" data-v="' + i + '" aria-label="' + esc(t('common.remove')) + '">✕</button></span>').join('')
      : '<span class="ss-hint">—</span>';
    return (
      '<div style="margin-top:10px"><div class="ss-split"><div class="ss-label">' + grp.icon + ' ' + esc(t(grp.title) + ' · ' + t(grp.label)) + '</div>' +
      '<button class="ss-btn sm ghost" data-act="rule-add" data-g="' + grp.g + '">＋ ' + esc(t('common.add')) + '</button></div>' +
      '<div class="ss-rules">' + chips + '</div></div>'
    );
  }).join('');
  const listCard = '<section class="ss-card"><h3 class="ss-card-title"><span class="ss-emoji">📋</span>' + esc(t('safety.allowList') + ' / ' + t('safety.denyList')) + '</h3>' + lists + '</section>';

  const gr = ui.gateResult;
  const grBadge = gr
    ? '<div class="ss-row" style="margin-top:10px"><span class="ss-badge ' + (gr.decision === 'approval' ? 'pending_approval' : gr.decision) + '">' +
      esc(t(gr.decision === 'allowed' ? 'safety.decisionAllowed' : gr.decision === 'blocked' ? 'safety.decisionBlocked' : 'safety.decisionApproval')) + '</span>' +
      (gr.target ? '<span class="ss-small ss-muted">' + esc(gr.kind + ' · ' + gr.target) + '</span>' : '') + '</div>'
    : '';
  const gateTest =
    '<section class="ss-card"><h3 class="ss-card-title"><span class="ss-emoji">🧪</span>' + esc(t('safety.testGate')) + '</h3>' +
    '<div class="ss-row nowrap" style="margin-top:8px"><input class="ss-input" data-ui="gateInput" value="' + esc(ui.gateInput) + '" placeholder="' + esc(t('safety.testPh')) + '" autocapitalize="off" />' +
    '<button class="ss-btn sm" data-act="gate-test">' + esc(t('safety.testBtn')) + '</button></div>' + grBadge + '</section>';

  // audit list
  const rows = S.audit.map((a) => {
    const search = ((a.type || '') + ' ' + (a.message || '')).toLowerCase();
    const meta = a.meta ? ' · ' + JSON.stringify(a.meta) : '';
    return (
      '<div class="ss-rowitem ss-audit-item" data-search="' + esc(search) + '">' +
      '<span class="ico">' + (AUDIT_ICON[a.type] || '📋') + '</span>' +
      '<div class="ss-grow"><div class="ss-rowitem-title" style="font-weight:650;font-size:13px">' + esc(a.message || '') + '</div>' +
      '<div class="ss-rowitem-sub">' + esc(fmtDateTime(a.ts) + ' · ' + (a.type || 'log') + meta) + '</div></div></div>'
    );
  }).join('');
  const audit =
    '<section class="ss-card"><div class="ss-card-h"><h3 class="ss-card-title"><span class="ss-emoji">🧾</span>' + esc(t('safety.audit')) + '</h3>' +
    '<span class="ss-badge">' + S.audit.length + '</span></div>' +
    '<p class="ss-sub">' + esc(t('safety.auditSub')) + '</p>' +
    '<div class="ss-row" style="margin-bottom:8px">' +
    '<button class="ss-btn sm tonal" data-act="audit-export">💾 ' + esc(t('safety.exportAudit')) + '</button>' +
    '<button class="ss-btn sm danger-soft" data-act="audit-clear">🧹 ' + esc(t('safety.clearAudit')) + '</button></div>' +
    (ui.auditExportPath ? '<p class="ss-thumb-file" style="margin:0 0 8px">' + esc(ui.auditExportPath) + '</p>' : '') +
    '<div class="ss-field"><input class="ss-input" data-ui="auditQuery" value="' + esc(ui.auditQuery) + '" placeholder="🔍 ' + esc(t('safety.filter')) + '" autocapitalize="off" /></div>' +
    '<div id="auditList" style="margin-top:6px">' +
    (S.audit.length ? rows : '<div class="ss-empty"><span class="big">🧾</span>' + esc(t('safety.noAudit')) + '</div>') +
    '</div>' +
    '<div id="auditNoMatch" class="ss-empty" hidden>' + esc(t('safety.noFilter')) + '</div>' +
    '</section>';

  return lockCard + gate + listCard + gateTest + audit;
}

function safetyViewHTML() {
  return safetySubHTML();
}

// ---------------------------------------------------------------------------
// Integrations
// ---------------------------------------------------------------------------
function integrationsViewHTML() {
  const demo = !!S.settings.demoPublish;
  const platRows = PLATFORMS.map(([id, key]) => {
    const ico = id === 'facebook' ? '📘' : id === 'instagram' ? '📸' : '▶️';
    return (
      '<div class="ss-rowitem"><span class="ico">' + ico + '</span><div class="ss-grow">' +
      '<div class="ss-rowitem-title">' + esc(t(key)) + '</div>' +
      '<div class="ss-rowitem-sub">' + esc(demo ? t('int.platformDemo') : t('int.platformNeedOAuth')) + '</div></div>' +
      '<span class="ss-badge ' + (demo ? 'scheduled' : 'pending_approval') + '">' + esc(demo ? t('int.platformDemo') : t('int.platformNeedOAuth')) + '</span></div>'
    );
  }).join('');
  const platforms =
    '<section class="ss-card tint"><div class="ss-card-h"><h3 class="ss-card-title"><span class="ss-emoji">📲</span>' + esc(t('int.platforms')) + '</h3></div>' +
    '<p class="ss-sub">' + esc(t('int.platformsSub')) + '</p>' + platRows +
    '<div class="ss-split" style="margin-top:8px"><div><div class="ss-strong" style="font-size:13px">' + esc(t('int.demoToggle')) + '</div>' +
    '<div class="ss-hint">' + esc(t('int.demoToggleSub')) + '</div></div>' +
    '<button class="ss-switch ' + (demo ? 'on' : '') + '" data-act="toggle-setting" data-v="demoPublish" role="switch" aria-checked="' + demo + '"></button></div>' +
    '<div class="ss-banner" style="margin-top:10px">' + esc(t('int.platformNote')) + '</div>' +
    '<div class="ss-label" style="margin-top:12px">' + esc(t('int.setupChecklist')) + '</div>' +
    '<div class="ss-col" style="gap:6px;margin-top:6px">' +
    [['int.oauthFb', '📘'], ['int.oauthIg', '📸'], ['int.oauthYt', '▶️'], ['int.oauthSecurity', '🔐']].map(([k, e]) =>
      '<div class="ss-small ss-muted" style="line-height:1.5">' + e + ' ' + esc(t(k)) + '</div>').join('') +
    '</div>' +
    '<div class="ss-label" style="margin-top:12px">' + esc(t('int.oauthTitle')) + '</div>' +
    '<p class="ss-hint" style="margin:4px 0 0">' + esc(t('int.phasesNote')) + '</p></section>';

  const feeds = S.feeds.map((f) => {
    return (
      '<div class="ss-rowitem"><span class="ico">📡</span><div class="ss-grow">' +
      '<div class="ss-rowitem-title ss-ellipsis">' + esc(f.name) + '</div>' +
      '<div class="ss-rowitem-sub ss-ellipsis">' + esc(f.url) + '</div>' +
      '<div class="ss-rowitem-sub">' + esc((f.lastFetchedAt ? '✓ ' + fmtDT(f.lastFetchedAt) : '—') + (f.lastError ? ' · ⚠️ ' + f.lastError : '')) + '</div></div>' +
      '<button class="ss-btn sm danger-soft" data-act="feed-remove" data-id="' + esc(f.id) + '" aria-label="' + esc(t('common.remove')) + '">✕</button></div>'
    );
  }).join('');

  const items = S.feedItems.slice(0, 12).map((it) => {
    return (
      '<div class="ss-rowitem"><span class="ico">📰</span><div class="ss-grow">' +
      '<div class="ss-rowitem-title" style="font-size:13px">' + esc(it.title) + '</div>' +
      '<div class="ss-rowitem-sub">' + esc(it.feedName + ' · ' + fmtDT(it.publishedAt || it.fetchedAt)) + '</div>' +
      '<div class="ss-row" style="gap:6px;margin-top:6px">' +
      '<button class="ss-btn sm tonal" data-act="item-draft" data-id="' + esc(it.id) + '">✏️ ' + esc(t('int.createDraft')) + '</button>' +
      (it.link ? '<button class="ss-btn sm outline" data-act="item-open" data-id="' + esc(it.id) + '">🔗 ' + esc(t('common.open')) + '</button>' : '') +
      '</div></div></div>'
    );
  }).join('');

  const rss =
    '<section class="ss-card"><div class="ss-card-h"><h3 class="ss-card-title"><span class="ss-emoji">📡</span>' + esc(t('int.rss')) + '</h3></div>' +
    '<p class="ss-sub">' + esc(t('int.rssSub')) + '</p>' +
    '<div class="ss-field"><label>' + esc(t('int.feedName')) + '</label><input class="ss-input" data-ui="rssName" value="' + esc(ui.rssName) + '" placeholder="' + esc(t('int.feedNamePh')) + '" /></div>' +
    '<div class="ss-field" style="margin-top:8px"><label>' + esc(t('int.feedUrl')) + '</label><input class="ss-input" data-ui="rssUrl" value="' + esc(ui.rssUrl) + '" placeholder="https://example.com/feed.xml" inputmode="url" autocapitalize="off" /></div>' +
    '<div class="ss-row" style="margin-top:10px">' +
    '<button class="ss-btn sm" data-act="feed-add">＋ ' + esc(t('int.addFeed')) + '</button>' +
    '<button class="ss-btn sm tonal" data-act="rss-fetch"' + (ui.rssBusy ? ' disabled' : '') + '>' + (ui.rssBusy ? '⏳ ' + esc(t('int.fetching')) : '🔄 ' + esc(t('int.fetch'))) + '</button>' +
    '<button class="ss-btn sm tonal" data-act="rss-digest">📨 ' + esc(t('int.digest')) + '</button>' +
    '</div>' +
    '<div class="ss-label" style="margin-top:12px">' + esc(t('int.feedName')) + ' · ' + S.feeds.length + '</div>' +
    (S.feeds.length ? feeds : '<div class="ss-empty">' + esc(t('int.noFeeds')) + '</div>') +
    '<div class="ss-label" style="margin-top:12px">' + esc(t('int.latestItems')) + '</div>' +
    (S.feedItems.length ? items : '<div class="ss-empty"><span class="big">📰</span>' + esc(t('int.noItems')) + '</div>') +
    '</section>';

  const gl = S.githubLast;
  const gh =
    '<section class="ss-card"><h3 class="ss-card-title"><span class="ss-emoji">🐙</span>' + esc(t('int.github')) + '</h3>' +
    '<p class="ss-sub">' + esc(t('int.githubSub')) + '</p>' +
    '<div class="ss-field"><label>' + esc(t('int.repo')) + '</label><input class="ss-input" data-ui="repoInput" value="' + esc(ui.repoInput) + '" placeholder="' + esc(t('int.repoPh')) + '" autocapitalize="off" /></div>' +
    '<button class="ss-btn sm tonal" style="margin-top:9px" data-act="repo-fetch"' + (ui.repoBusy ? ' disabled' : '') + '>' + (ui.repoBusy ? '⏳ ' + esc(t('common.working')) : '🔄 ' + esc(t('int.fetchRepo'))) + '</button>' +
    (gl
      ? '<div class="ss-card" style="margin-top:10px;background:var(--ag-surface-container)"><div class="ss-strong">' + esc(gl.full_name || '—') + '</div>' +
        '<p class="ss-sub" style="margin:4px 0 8px">' + esc(gl.description || '—') + '</p>' +
        '<div class="ss-row"><span class="ss-badge">⭐ ' + esc(gl.stargazers_count ?? 0) + '</span><span class="ss-badge">🍴 ' + esc(gl.forks_count ?? 0) + '</span>' +
        (gl.language ? '<span class="ss-badge scheduled">' + esc(gl.language) + '</span>' : '') +
        (gl.html_url ? '<button class="ss-btn sm outline" data-act="repo-open">🔗 ' + esc(t('common.open')) + '</button>' : '') + '</div></div>'
      : '') +
    '<p class="ss-hint" style="margin:8px 0 0">' + esc(t('int.repoHint')) + '</p></section>';

  const notion =
    '<section class="ss-card"><h3 class="ss-card-title"><span class="ss-emoji">📓</span>' + esc(t('int.notion')) + '</h3>' +
    '<p class="ss-sub">' + esc(t('int.notionSub')) + '</p>' +
    (S.integrations.notionName ? '<div class="ss-banner teal" style="margin-bottom:8px">✓ ' + esc(t('int.connectedAs', { name: S.integrations.notionName })) + '</div>' : '') +
    '<div class="ss-field"><label>' + esc(t('int.notionToken')) + '</label><input class="ss-input" type="password" data-model="integrations.notionToken" value="' + esc(S.integrations.notionToken || '') + '" placeholder="' + esc(t('int.notionTokenPh')) + '" autocomplete="off" autocapitalize="off" /></div>' +
    '<div class="ss-row" style="margin-top:9px">' +
    '<button class="ss-btn sm tonal" data-act="notion-save">' + esc(t('int.saveToken')) + '</button>' +
    '<button class="ss-btn sm" data-act="notion-test">' + esc(t('int.testConnection')) + '</button></div></section>';

  const drive =
    '<section class="ss-card"><h3 class="ss-card-title"><span class="ss-emoji">☁️</span>' + esc(t('int.drive')) + '</h3>' +
    '<p class="ss-sub">' + esc(t('int.driveSub')) + '</p>' +
    (S.integrations.driveName ? '<div class="ss-banner teal" style="margin-bottom:8px">✓ ' + esc(t('int.driveConnected', { name: S.integrations.driveName })) + '</div>' : '') +
    '<div class="ss-field"><label>' + esc(t('int.driveToken')) + '</label><input class="ss-input" type="password" data-model="integrations.driveToken" value="' + esc(S.integrations.driveToken || '') + '" autocomplete="off" autocapitalize="off" /></div>' +
    '<div class="ss-row" style="margin-top:9px">' +
    '<button class="ss-btn sm tonal" data-act="drive-save">' + esc(t('int.saveToken')) + '</button>' +
    '<button class="ss-btn sm" data-act="drive-test">' + esc(t('int.testDrive')) + '</button></div>' +
    '<p class="ss-hint" style="margin:8px 0 0">' + esc(t('int.driveNote')) + '</p></section>';

  const email =
    '<section class="ss-card"><h3 class="ss-card-title"><span class="ss-emoji">✉️</span>' + esc(t('int.email')) + '</h3>' +
    '<p class="ss-sub">' + esc(t('int.emailSub')) + '</p>' +
    '<div class="ss-field"><label>' + esc(t('int.recipient')) + '</label><input class="ss-input" type="email" data-model="settings.email" value="' + esc(S.settings.email || '') + '" placeholder="' + esc(t('int.emailPh')) + '" inputmode="email" autocapitalize="off" /></div>' +
    '<div class="ss-row" style="margin-top:9px">' +
    '<button class="ss-btn sm" data-act="report-generate">📝 ' + esc(t('int.emailReport')) + '</button>' +
    '<button class="ss-btn sm tonal" data-act="report-open-email">✉️ ' + esc(t('int.openEmail')) + '</button>' +
    '<button class="ss-btn sm tonal" data-act="report-share">📤 ' + esc(t('int.shareReport')) + '</button></div>' +
    '<div class="ss-label" style="margin-top:12px">' + esc(t('int.reportCard')) + '</div>' +
    (S.lastReport
      ? '<pre class="ss-pre" style="margin-top:6px">' + esc(S.lastReport) + '</pre>'
      : '<div class="ss-empty">' + esc(t('int.noReport')) + '</div>') +
    '</section>';

  return platforms + rss + gh + notion + drive + email;
}

// ---------------------------------------------------------------------------
// Settings
// ---------------------------------------------------------------------------
function settingsViewHTML() {
  const lang =
    '<section class="ss-card"><h3 class="ss-card-title"><span class="ss-emoji">🌐</span>' + esc(t('settings.lang')) + '</h3>' +
    '<p class="ss-sub" style="margin-top:4px">' + esc(t('settings.langSub')) + '</p>' +
    '<div class="ss-row">' +
    '<button class="ss-chip ' + (getLang() === 'hi' ? 'is-active' : '') + '" data-act="set-lang" data-v="hi">हिंदी</button>' +
    '<button class="ss-chip ' + (getLang() === 'en' ? 'is-active' : '') + '" data-act="set-lang" data-v="en">English</button>' +
    '</div></section>';

  const toggles =
    '<section class="ss-card">' +
    '<div class="ss-split" style="margin-bottom:10px"><div class="ss-grow"><div class="ss-strong" style="font-size:13.5px">🧪 ' + esc(t('settings.demo')) + '</div>' +
    '<div class="ss-hint">' + esc(t('settings.demoSub')) + '</div></div>' +
    '<button class="ss-switch ' + (S.settings.demoPublish ? 'on' : '') + '" data-act="toggle-setting" data-v="demoPublish" role="switch" aria-checked="' + !!S.settings.demoPublish + '"></button></div>' +
    '<div class="ss-split"><div class="ss-grow"><div class="ss-strong" style="font-size:13.5px">🔔 ' + esc(t('settings.failureAlerts')) + '</div>' +
    '<div class="ss-hint">' + esc(t('settings.failureAlertsSub')) + '</div></div>' +
    '<button class="ss-switch ' + (S.settings.failureAlerts ? 'on' : '') + '" data-act="toggle-setting" data-v="failureAlerts" role="switch" aria-checked="' + !!S.settings.failureAlerts + '"></button></div>' +
    '</section>';

  const backup =
    '<section class="ss-card"><h3 class="ss-card-title"><span class="ss-emoji">💾</span>' + esc(t('settings.backup')) + '</h3>' +
    '<p class="ss-sub" style="margin-top:4px">' + esc(t('settings.backupSub')) + '</p>' +
    '<div class="ss-row">' +
    '<button class="ss-btn sm" data-act="backup-export">⬇️ ' + esc(t('settings.export')) + '</button>' +
    '<button class="ss-btn sm tonal" data-act="backup-share">📤 ' + esc(t('settings.exportShared')) + '</button>' +
    '<button class="ss-btn sm outline" data-act="backup-import">⬆️ ' + esc(t('settings.import')) + '</button>' +
    '</div>' +
    (ui.lastBackupPath ? '<p class="ss-thumb-file" style="margin:8px 0 0">' + esc(ui.lastBackupPath) + '</p>' : '') +
    '</section>';

  const summary = t('settings.dataSummarySub', {
    drafts: S.posts.length,
    prompts: S.prompts.length,
    macros: S.macros.length,
    audit: S.audit.length,
  });
  const data =
    '<section class="ss-card"><h3 class="ss-card-title"><span class="ss-emoji">📦</span>' + esc(t('settings.dataSummary')) + '</h3>' +
    '<p class="ss-sub" style="margin-top:4px">' + esc(summary) + '</p>' +
    '<div class="ss-row">' +
    '<button class="ss-btn sm outline" data-act="replay-onboarding">🎓 ' + esc(t('settings.onboarding')) + '</button>' +
    '<button class="ss-btn sm danger-soft" data-act="reset-all">♻️ ' + esc(t('settings.reset')) + '</button>' +
    '</div><p class="ss-hint" style="margin:8px 0 0">' + esc(t('settings.resetSub')) + '</p></section>';

  const shortcut =
    '<section class="ss-card"><h3 class="ss-card-title"><span class="ss-emoji">📌</span>' + esc(t('settings.shortcut')) + '</h3>' +
    '<p class="ss-sub" style="margin-top:4px">' + esc(t('settings.shortcutSub')) + '</p>' +
    '<p class="ss-hint" style="margin:0 0 6px">' + esc(t('more.launcherDesc')) + '</p>' +
    '<p class="ss-hint" style="margin:0">' + esc(t('more.widgetsDesc')) + '</p></section>';

  const brand =
    '<section class="ss-card tint"><h3 class="ss-card-title"><span class="ss-emoji">🎨</span>' + esc(t('settings.brand')) + '</h3>' +
    '<p class="ss-sub" style="margin-top:4px">' + esc(t('settings.brandSub')) + '</p>' +
    '<div class="ss-row"><span class="ss-badge scheduled">' + esc(t('settings.version')) + '</span>' +
    '<span class="ss-badge">#0B5E57</span></div>' +
    '<p class="ss-hint" style="margin:10px 0 0">' + esc(t('settings.aboutText')) + '</p>' +
    '<p class="ss-hint" style="margin:8px 0 0">' + esc(t('settings.phaseNote')) + '</p></section>';

  return lang + toggles + backup + data + shortcut + brand;
}

// ---------------------------------------------------------------------------
// approval gate & recording
// ---------------------------------------------------------------------------
async function requireApproval(reason) {
  if (!S.settings.destructiveApproval) return true;
  const ans = await promptDlg({
    title: t('modal.approveTitle'),
    message: t('modal.approveMsg', { reason }),
    placeholder: t('modal.approvePlaceholder'),
    ok: t('modal.approveBtn'),
    cancel: t('modal.cancelBtn'),
  });
  if (ans != null && String(ans).trim().toUpperCase() === 'APPROVE') {
    addAudit(S, 'safety_approved', t('auditApproved') + ' — ' + reason);
    saveState(S);
    toast(t('safety.approved'));
    return true;
  }
  addAudit(S, 'safety_cancelled', t('auditCancelled') + ' — ' + reason);
  saveState(S);
  toast(t('safety.cancelled'));
  return false;
}

function updateRecBar() {
  const rec = document.getElementById('recBar');
  if (rec && S.recording?.active && !onboarding && !(locked && S.settings.pinHash)) {
    rec.hidden = false;
    rec.innerHTML = recBarHTML();
  }
}

function recordStep(type, param) {
  if (!S.recording?.active) return;
  if (!S.recording.steps) S.recording.steps = [];
  S.recording.steps.push({ type, param: String(param || '').slice(0, 160) });
  saveSoon();
  updateRecBar();
}

// ---------------------------------------------------------------------------
// modal open/close helpers
// ---------------------------------------------------------------------------
function closeModal() {
  ui.modal = null;
  render();
}

function openDraftModal(id) {
  ui.modal = { kind: 'draft', id: id || null, data: null };
  if (id) {
    const p = findPost(S, id);
    if (!p) {
      ui.modal = null;
      toast(t('common.error'));
      return;
    }
    ui.modal.data = {
      ...p,
      platforms: Array.isArray(p.platforms) ? [...p.platforms] : ['facebook'],
      template: p.template || '',
      voice: p.voice || S.settings.voiceProfile,
    };
  } else {
    ui.modal.data = newPost({
      platforms: ['facebook'],
      template: '',
      voice: S.settings.voiceProfile,
    });
  }
  render();
}

function openPromptModal(id) {
  if (id) {
    const pr = S.prompts.find((x) => x.id === id);
    if (!pr) return;
    ui.modal = { kind: 'prompt', id: pr.id, data: { name: pr.name, category: pr.category, content: pr.content } };
  } else {
    ui.modal = { kind: 'prompt', id: null, data: { name: '', category: '', content: '' } };
  }
  render();
}

function openMacroModal(id) {
  if (id) {
    const raw = S.macros.find((x) => x.id === id);
    if (!raw) return;
    const m = normMacro(raw);
    m.steps = m.steps.map((st) => ({ ...st }));
    ui.modal = { kind: 'macro', id: raw.id, data: m, stepType: 'notify', stepParam: '' };
  } else {
    ui.modal = {
      kind: 'macro',
      id: null,
      data: { id: uid('macro'), name: '', enabled: true, trigger: { type: 'manual', interval: 60, time: '09:00', battery: 20 }, steps: [], lastRun: null },
      stepType: 'notify',
      stepParam: '',
    };
  }
  render();
}

// ---------------------------------------------------------------------------
// draft save
// ---------------------------------------------------------------------------
async function commitDraft(submit) {
  const m = ui.modal;
  if (!m || m.kind !== 'draft') return;
  const d = m.data;
  const title = String(d.title || '').trim();
  const caption = String(d.caption || '').trim();
  const hashtags = String(d.hashtags || '').trim();
  const platforms = Array.isArray(d.platforms) ? d.platforms.filter((x) => PLATFORMS.some((p) => p[0] === x)) : [];
  if (!title || !caption) {
    toast(t('draft.needFields'));
    return;
  }
  if (!platforms.length) {
    toast(t('draft.needPlatform'));
    return;
  }
  const scheduledAt = d.scheduledAt ? Number(d.scheduledAt) : null;
  if (submit && !scheduledAt) {
    toast(t('draft.needSchedule'));
    return;
  }
  const existing = m.id ? findPost(S, m.id) : null;
  let post = existing;
  const now = Date.now();
  if (existing) {
    existing.title = title;
    existing.caption = caption;
    existing.hashtags = hashtags;
    existing.platforms = platforms;
    existing.template = d.template || '';
    existing.voice = d.voice || S.settings.voiceProfile;
    existing.subtitles = String(d.subtitles || '').trim();
    existing.scheduledAt = scheduledAt;
    existing.updatedAt = now;
    addAudit(S, 'post_edited', `Post updated: ${title}`);
  } else {
    post = newPost({
      ...d,
      title,
      caption,
      hashtags,
      platforms,
      template: d.template || '',
      voice: d.voice || S.settings.voiceProfile,
      subtitles: String(d.subtitles || '').trim(),
      scheduledAt,
    });
    S.posts.unshift(post);
    addAudit(S, 'post_created', `Draft created: ${title}${post.template ? ` [${post.template}]` : ''}`);
    recordStep('create_draft', title);
  }
  let submitted = false;
  if (submit && post.status !== 'scheduled' && post.status !== 'published') {
    submitPost(S, post);
    submitted = true;
  }
  ui.modal = null;
  saveState(S);
  await syncDueAlarm(S);
  flushSave();
  toast(t(submitted ? 'draft.savedSubmitted' : existing ? 'draft.updated' : 'draft.savedDraft'));
  render();
}

function useTemplate(tplId) {
  const tpl = tplById(tplId);
  if (!tpl) return;
  const name = tplName(tpl);
  const post = newPost({
    title: name,
    caption: tpl.starter.join('\n'),
    hashtags: makeHashtags(name),
    platforms: ['facebook'],
    template: tpl.id,
    voice: S.settings.voiceProfile,
  });
  S.posts.unshift(post);
  addAudit(S, 'post_created', `Draft created from template: ${name}`);
  saveState(S);
  recordStep('create_draft', name);
  openDraftModal(post.id);
}

// ---------------------------------------------------------------------------
// queue actions
// ---------------------------------------------------------------------------
async function doRunScheduler(source) {
  const run = await runScheduler(S, { source: source || 'manual' });
  await syncDueAlarm(S);
  saveState(S);
  if (source !== 'tick' && source !== 'background') recordStep('run_scheduler', '');
  if (run.published) toast(t('queue.publishedThisRun', { n: run.published }));
  else if (run.failed) toast(t('queue.publishFailed'));
  else if (source !== 'tick') toast(t('queue.noDue'));
  return run;
}

async function approvePostAction(id) {
  const p = findPost(S, id);
  if (!p || p.status !== 'pending_approval') return;
  if (!p.scheduledAt) {
    toast(t('draft.needSchedule'));
    openDraftModal(id);
    return;
  }
  approvePost(S, p);
  recordStep('approve', p.title);
  saveState(S);
  await syncDueAlarm(S);
  let published = false;
  if (Number(p.scheduledAt) <= Date.now()) {
    const run = await runScheduler(S, { source: 'approve' });
    published = run.published > 0;
  }
  await syncDueAlarm(S);
  saveState(S);
  toast(t(published ? 'queue.demoPublished' : 'queue.approved'));
  render();
}

async function publishPostAction(id) {
  const p = findPost(S, id);
  if (!p) return;
  const ok = await confirmDlg({
    title: t('queue.publishConfirmTitle'),
    message: t('queue.publishConfirmMsg'),
    ok: t('queue.publishNow'),
    cancel: t('common.cancel'),
  });
  if (!ok) return;
  const r = await publishNow(S, p, { source: 'manual' });
  await syncDueAlarm(S);
  saveState(S);
  if (r.ok) toast(t(r.demo ? 'queue.demoPublished' : 'queue.publishedLabel'));
  else toast(t('queue.publishFailed'));
  render();
}

async function retryPostAction(id) {
  const p = findPost(S, id);
  if (!p || p.status !== 'failed') return;
  const ok = await confirmDlg({
    title: t('queue.retry'),
    message: t('queue.retryNeedApproval'),
    ok: t('queue.retry'),
    cancel: t('common.cancel'),
  });
  if (!ok) return;
  if (!(await requireApproval(t('queue.retryNeedApproval')))) return;
  if (!retryFailedPost(S, p)) {
    toast(t('common.error'));
    render();
    return;
  }
  recordStep('run_scheduler', '');
  saveState(S);
  const run = await runScheduler(S, { source: 'retry' });
  await syncDueAlarm(S);
  saveState(S);
  toast(t(run.published ? 'queue.demoPublished' : 'queue.retried'));
  render();
}

async function unapprovePostAction(id) {
  const p = findPost(S, id);
  if (!p || p.status !== 'scheduled') return;
  const ok = await confirmDlg({
    title: t('queue.reject'),
    message: t('queue.unapproveConfirm'),
    ok: t('queue.reject'),
    cancel: t('common.cancel'),
    destructive: true,
  });
  if (!ok) return;
  p.status = 'pending_approval';
  p.approvedAt = null;
  p.nextAttemptAt = null;
  p.updatedAt = Date.now();
  addAudit(S, 'unapprove', `Unapproved (back to queue): ${p.title}`);
  saveState(S);
  await syncDueAlarm(S);
  toast(t('queue.unapproved'));
  render();
}

async function deletePostAction(id) {
  const p = findPost(S, id);
  if (!p) return;
  const ok = await confirmDlg({
    title: t('queue.delete'),
    message: t('queue.deleteConfirm'),
    ok: t('queue.delete'),
    cancel: t('common.cancel'),
    destructive: true,
  });
  if (!ok) return;
  if (!(await requireApproval(t('queue.deleteConfirm')))) return;
  S.posts = S.posts.filter((x) => x.id !== id);
  ui.expanded.delete(id);
  addAudit(S, 'post_deleted', `Post deleted: ${p.title}`);
  saveState(S);
  await syncDueAlarm(S);
  toast(t('queue.deleted'));
  render();
}

// ---------------------------------------------------------------------------
// RSS, AI, report helpers
// ---------------------------------------------------------------------------
async function fetchRssNow() {
  if (!S.feeds.length) {
    toast(t('int.noFeeds'));
    return;
  }
  if (ui.rssBusy) return;
  ui.rssBusy = true;
  render();
  try {
    const r = await fetchAllFeeds(S);
    recordStep('fetch_rss', '');
    saveState(S);
    if (r.added) toast(t('int.fetched', { n: r.added }));
    else if (r.errors.length) toast(t('int.feedError') + ': ' + r.errors[0].error, { long: true });
    else toast(t('int.fetched', { n: 0 }));
  } catch (e) {
    const msg = e?.name === 'NotAllowedError' ? t('int.noNetworkPerm') : t('int.feedError') + ': ' + (e?.message || String(e));
    toast(msg, { long: true });
  } finally {
    ui.rssBusy = false;
    render();
  }
}

async function ensureModelsLoaded() {
  if ((S.aiProvider || 'ollama') !== 'ollama') return aiReady(S);
  if (aiReady(S)) return true;
  try {
    const models = await listOllamaModels(S);
    saveState(S);
    return models.length > 0;
  } catch (e) {
    return false;
  }
}

async function aiAskNow(task) {
  if (ui.aiBusy) return;
  const prompt = String(S.ai.draft || '').trim();
  if (!prompt) {
    toast(t('ai.needPrompt'));
    return;
  }
  const ready = await ensureModelsLoaded();
  if (!ready) {
    toast(t('ai.offlineNoChat'), { long: true });
    render();
    return;
  }
  ui.aiBusy = true;
  render();
  try {
    const r = await askAI(S, prompt, { task: task || 'Quick chat' });
    S.ai.lastResponse = r.text;
    S.ai.lastTask = task || 'Quick chat';
    recordStep('ai_chat', prompt.slice(0, 140));
    saveState(S);
    toast(t('ai.responseReady'));
  } catch (e) {
    toast((e?.message || t('common.error')).slice(0, 180), { long: true });
  } finally {
    ui.aiBusy = false;
    saveState(S);
    render();
  }
}

function createDraftFromText(title, caption, template, hashtagSource) {
  const post = newPost({
    title: String(title || '').trim().slice(0, 140) || 'AI draft',
    caption: String(caption || '').trim(),
    hashtags: makeHashtags(hashtagSource || title || caption.slice(0, 80)),
    platforms: ['facebook'],
    template: template || '',
    voice: S.settings.voiceProfile,
  });
  S.posts.unshift(post);
  addAudit(S, 'post_created', `Draft created: ${post.title}`);
  saveState(S);
  recordStep('create_draft', post.title);
  return post;
}

function latestReport() {
  if (!S.lastReport) {
    S.lastReport = buildReportText();
    saveState(S);
  }
  return S.lastReport;
}

async function canvasThumbBlob() {
  const canvas = document.getElementById('thumbCanvas');
  if (!canvas) return null;
  drawThumb();
  return await new Promise((resolve) => {
    try {
      canvas.toBlob((b) => resolve(b), 'image/png');
    } catch (e) {
      resolve(null);
    }
  });
}

async function saveThumbToFile() {
  if (!String(S.studio.thumbTitle || '').trim()) {
    toast(t('studio.thumbNeedTitle'));
    return null;
  }
  const blob = await canvasThumbBlob();
  if (!blob) {
    toast(t('common.error'));
    return null;
  }
  const path = 'data/thumbs/thumb-' + Date.now() + '.png';
  try {
    await AntiGem.fs.write(path, blob);
  } catch (e) {
    toast(t('common.error') + ': ' + (e?.message || ''), { long: true });
    return null;
  }
  S.studio.lastThumb = path;
  addAudit(S, 'thumbnail', `Thumbnail saved: ${path}`);
  saveState(S);
  toast(t('studio.thumbSaved'));
  if (document.getElementById('thumbCanvas')) render();
  return path;
}

// ---------------------------------------------------------------------------
// macro / recording helpers
// ---------------------------------------------------------------------------
async function saveMacroFromModal() {
  const m = ui.modal;
  if (!m || m.kind !== 'macro') return;
  const d = m.data;
  const name = String(d.name || '').trim();
  if (!name) {
    toast(t('auto.needName'));
    return;
  }
  const steps = (Array.isArray(d.steps) ? d.steps : [])
    .filter((st) => st && MACRO_STEP_TYPES.includes(st.type))
    .map((st) => ({ type: st.type, param: String(st.param || '').trim() }));
  if (!steps.length) {
    toast(t('auto.needSteps'));
    return;
  }
  const tr = d.trigger || { type: 'manual' };
  const type = TRIGGER_TYPES.includes(tr.type) ? tr.type : 'manual';
  const trigger = { type };
  if (type === 'interval') trigger.interval = Math.max(15, Number(tr.interval) || 60);
  if (type === 'daily') trigger.time = /^\d{2}:\d{2}$/.test(String(tr.time || '')) ? tr.time : '09:00';
  if (type === 'batteryLow') trigger.battery = Math.max(5, Math.min(50, Number(tr.battery) || 20));
  const record = {
    id: m.id || d.id || uid('macro'),
    name,
    enabled: d.enabled !== false,
    trigger,
    steps,
    lastRun: m.id ? S.macros.find((x) => x.id === m.id)?.lastRun || null : null,
  };
  const idx = S.macros.findIndex((x) => x.id === record.id);
  if (idx >= 0) S.macros[idx] = record;
  else S.macros.unshift(record);
  addAudit(S, 'macro_saved', `Macro saved: ${name} (${triggerLabel(trigger)})`);
  ui.modal = null;
  saveState(S);
  let bg = { ok: false, reason: 'permission' };
  if (type !== 'manual') {
    bg = await registerBackgroundTasks();
    await syncDueAlarm(S);
  }
  toast(t('auto.macroSaved'));
  if (type !== 'manual') toast(t(bg.ok ? 'auto.bgRegistered' : 'auto.bgOff'), { long: true });
  render();
}

async function stopRecording() {
  const rec = S.recording;
  S.recording = null;
  saveState(S);
  if (!rec || !Array.isArray(rec.steps) || !rec.steps.length) {
    toast(t('auto.recordingEmpty'), { long: true });
    openMacroModal(null);
    return;
  }
  const name = await promptDlg({
    title: t('auto.macroName'),
    message: t('auto.recordingSaved'),
    value: 'Recorded macro · ' + fmtDT(Date.now()),
    placeholder: t('auto.macroNamePh'),
    ok: t('common.save'),
    cancel: t('common.cancel'),
  });
  if (name == null) {
    render();
    return;
  }
  const macro = {
    id: uid('macro'),
    name: String(name).trim() || 'Recorded macro',
    enabled: true,
    trigger: { type: 'manual' },
    steps: rec.steps.filter((st) => st && MACRO_STEP_TYPES.includes(st.type)).map((st) => ({ type: st.type, param: String(st.param || '') })),
    lastRun: null,
  };
  if (!macro.steps.length) {
    toast(t('auto.recordingEmpty'), { long: true });
    openMacroModal(null);
    return;
  }
  S.macros.unshift(macro);
  addAudit(S, 'macro_saved', `Recorded macro saved: ${macro.name} (${macro.steps.length} steps)`);
  saveState(S);
  toast(t('auto.recordingSaved'));
  render();
}

// ---------------------------------------------------------------------------
// lock / PIN helpers
// ---------------------------------------------------------------------------
async function pinSetAction() {
  const current = S.settings.pinHash;
  if (current) {
    const cur = await promptDlg({
      title: t('safety.changePin'),
      message: t('safety.pinCurrent'),
      placeholder: '••••',
      ok: t('common.next'),
      cancel: t('common.cancel'),
    });
    if (cur == null) return;
    const curHash = await hashPin(String(cur).trim());
    if (curHash !== current) {
      toast(t('safety.pinWrongCurrent'));
      return;
    }
  }
  const p1 = await promptDlg({
    title: current ? t('safety.changePin') : t('safety.setPin'),
    message: t('safety.pinNew'),
    placeholder: '1234',
    ok: t('common.next'),
    cancel: t('common.cancel'),
  });
  if (p1 == null) return;
  const pin1 = String(p1).trim();
  if (!/^\d+$/.test(pin1)) {
    toast(t('safety.pinNeedDigits'));
    return;
  }
  if (!/^\d{4,6}$/.test(pin1)) {
    toast(t('safety.pinTooShort'));
    return;
  }
  const p2 = await promptDlg({
    title: t('safety.changePin'),
    message: t('safety.pinConfirm'),
    placeholder: '1234',
    ok: t('common.save'),
    cancel: t('common.cancel'),
  });
  if (p2 == null) return;
  if (String(p2).trim() !== pin1) {
    toast(t('safety.pinMismatch'));
    return;
  }
  S.settings.pinHash = await hashPin(pin1);
  locked = false;
  ui.pinInput = '';
  ui.pinError = '';
  addAudit(S, current ? 'pin_changed' : 'pin_set', current ? 'App lock PIN changed' : 'App lock PIN set');
  saveState(S);
  toast(t('safety.pinSaved'));
  render();
}

async function pinDisableAction() {
  if (!S.settings.pinHash) return;
  const cur = await promptDlg({
    title: t('safety.disableLock'),
    message: t('safety.pinCurrent'),
    placeholder: '••••',
    ok: t('common.confirm'),
    cancel: t('common.cancel'),
  });
  if (cur == null) return;
  const h = await hashPin(String(cur).trim());
  if (h !== S.settings.pinHash) {
    toast(t('safety.pinWrongCurrent'));
    return;
  }
  S.settings.pinHash = null;
  locked = false;
  addAudit(S, 'pin_disabled', 'App lock disabled');
  saveState(S);
  toast(t('safety.lockDisabled'));
  render();
}

async function tryUnlock() {
  const pin = String(ui.pinInput || '').trim();
  if (!/^\d{4,6}$/.test(pin)) {
    ui.pinError = t('safety.pinTooShort');
    render();
    return;
  }
  const h = await hashPin(pin);
  if (h && h === S.settings.pinHash) {
    locked = false;
    ui.pinInput = '';
    ui.pinError = '';
    haptic('light');
    render();
  } else {
    ui.pinInput = '';
    ui.pinError = t('safety.wrongPin');
    haptic('heavy');
    render();
  }
}

// ---------------------------------------------------------------------------
// rules & gate
// ---------------------------------------------------------------------------
function ruleTarget(g) {
  const [scope, kind] = g.split('.');
  if (!S[scope]) S[scope] = { commands: [], domains: [] };
  if (!Array.isArray(S[scope][kind])) S[scope][kind] = [];
  return { list: S[scope][kind], scope, kind, isDomain: kind === 'domains' };
}

function cleanDomainRule(raw) {
  let r = String(raw || '').trim().toLowerCase();
  r = r.replace(/^https?:\/\//, '').split('/')[0].split(':')[0];
  return r;
}

async function ruleAddAction(g) {
  const grp = RULE_GROUPS.find((x) => x.g === g);
  if (!grp) return;
  const ans = await promptDlg({
    title: t(grp.title) + ' · ' + t(grp.label),
    message: t(grp.addKey),
    value: '',
    placeholder: t(grp.addKey),
    ok: t('common.add'),
    cancel: t('common.cancel'),
  });
  if (ans == null) return;
  const { list, isDomain } = ruleTarget(g);
  const value = isDomain ? cleanDomainRule(ans) : String(ans).trim();
  if (!value) {
    toast(t('safety.ruleNeed'));
    return;
  }
  if (list.some((x) => String(x).trim().toLowerCase() === value.toLowerCase())) {
    toast(t('safety.ruleExists'));
    return;
  }
  list.push(value);
  addAudit(S, 'safety_rule', `Rule added (${g}): ${value}`);
  saveState(S);
  toast(t('safety.ruleAdded'));
  render();
}

function ruleRemoveAction(g, index) {
  const grp = RULE_GROUPS.find((x) => x.g === g);
  if (!grp) return;
  const { list } = ruleTarget(g);
  const i = Number(index);
  if (!Number.isInteger(i) || i < 0 || i >= list.length) return;
  const [removed] = list.splice(i, 1);
  addAudit(S, 'safety_rule', `Rule removed (${g}): ${removed}`);
  saveState(S);
  toast(t('safety.ruleRemoved'));
  render();
}

async function auditExportAction() {
  const json = JSON.stringify(S.audit, null, 2);
  const path = 'data/exports/audit-' + Date.now() + '.json';
  try {
    await AntiGem.fs.write(path, json);
  } catch (e) {
    toast(t('common.error'));
    return;
  }
  ui.auditExportPath = path;
  toast(t('safety.auditExported'));
  render();
  try {
    await AntiGem.intent.send({ action: 'share', path, title: 'Sarathi Studio audit log' });
  } catch (e) {
    /* user cancelled or no target — file stays saved */
  }
}

async function auditClearAction() {
  if (!S.audit.length) return;
  const ok = await confirmDlg({
    title: t('safety.clearAudit'),
    message: t('safety.clearAudit') + '?',
    ok: t('common.confirm'),
    cancel: t('common.cancel'),
    destructive: true,
  });
  if (!ok) return;
  if (!(await requireApproval(t('safety.clearAudit')))) return;
  S.audit = [];
  addAudit(S, 'safety_audit_cleared', 'Audit log cleared');
  saveState(S);
  toast(t('safety.auditCleared'));
  render();
}

// ---------------------------------------------------------------------------
// integration helpers
// ---------------------------------------------------------------------------
function feedAddAction() {
  const name = String(ui.rssName || '').trim();
  const url = String(ui.rssUrl || '').trim();
  if (!name || !url) {
    toast(t('int.feedNeed'));
    return;
  }
  if (!/^https?:\/\//i.test(url)) {
    toast(t('int.feedBad'));
    return;
  }
  if (S.feeds.some((f) => f.url === url)) {
    toast(t('safety.ruleExists'));
    return;
  }
  S.feeds.unshift({ id: uid('feed'), name, url, lastFetchedAt: 0, lastError: '' });
  ui.rssName = '';
  ui.rssUrl = '';
  addAudit(S, 'rss', `Feed added: ${name} (${url})`);
  saveState(S);
  toast(t('int.feedAdded'));
  render();
}

function feedRemoveAction(id) {
  const f = S.feeds.find((x) => x.id === id);
  if (!f) return;
  S.feeds = S.feeds.filter((x) => x.id !== id);
  S.feedItems = S.feedItems.filter((it) => it.feedId !== id);
  addAudit(S, 'rss', `Feed removed: ${f.name}`);
  saveState(S);
  toast(t('int.feedRemoved'));
  render();
}

async function openExternal(url) {
  if (!url || !/^(https?:\/\/|mailto:|tel:)/i.test(url)) {
    toast(t('common.error'));
    return false;
  }
  if (/^https?:\/\//i.test(url) && openInBrowser(url)) return true;
  try {
    await AntiGem.device.openUrl(url);
    return true;
  } catch (e) {
    if (e?.name !== 'NotAllowedError') toast(t('common.error'));
    return false;
  }
}

async function digestAction() {
  const d = buildDigest(S, 5, t('int.digestTitle'));
  S.lastDigest = d.text;
  addAudit(S, 'digest', `News digest built (${d.items.length} items)`);
  saveState(S);
  const body = d.items.length
    ? d.items.map((it, i) => i + 1 + '. ' + it.title).join('\n').slice(0, 400)
    : '—';
  const sent = await showNotification({ id: 'sarathi-digest', title: t('int.digestTitle'), body, color: '#0B5E57' });
  if (sent) {
    toast(t('int.digestSent'));
  } else {
    try {
      await AntiGem.device.copy(d.text);
    } catch (e) {
      /* clipboard also unavailable */
    }
    toast(t('int.digestNoNotif'), { long: true });
  }
}

async function repoFetchAction() {
  if (ui.repoBusy) return;
  let raw = String(ui.repoInput || '').trim();
  raw = raw.replace(/^https?:\/\/github\.com\//i, '').replace(/\.git$/i, '').replace(/\/+$/, '');
  const parts = raw.split('/').filter(Boolean);
  if (parts.length < 2) {
    toast(t('int.repoNeed'));
    return;
  }
  const owner = parts[0];
  const repo = parts[1];
  ui.repoBusy = true;
  render();
  try {
    if (!(await ensurePermission('network'))) {
      const err = new Error('no network');
      err.name = 'NotAllowedError';
      throw err;
    }
    const headers = { Accept: 'application/vnd.github+json' };
    if (S.integrations.githubToken) headers.Authorization = 'Bearer ' + S.integrations.githubToken;
    const res = await safeFetch(S, 'https://api.github.com/repos/' + encodeURIComponent(owner) + '/' + encodeURIComponent(repo), { headers });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const data = await res.json();
    S.githubLast = {
      full_name: data.full_name || owner + '/' + repo,
      description: data.description || '',
      html_url: data.html_url || 'https://github.com/' + owner + '/' + repo,
      stargazers_count: data.stargazers_count ?? 0,
      forks_count: data.forks_count ?? 0,
      language: data.language || '',
      updated_at: data.updated_at || '',
    };
    addAudit(S, 'github', `GitHub repo fetched: ${S.githubLast.full_name}`);
    saveState(S);
    toast(t('int.repoFetched'));
  } catch (e) {
    toast(t(e?.name === 'NotAllowedError' ? 'int.noNetworkPerm' : 'int.repoNotFound'), { long: true });
  } finally {
    ui.repoBusy = false;
    render();
  }
}

function saveIntegrationToken(kind) {
  const key = kind + 'Token';
  const token = String(S.integrations[key] || '').trim();
  if (!token) {
    toast(t('int.tokenEmpty'));
    return false;
  }
  S.integrations[key] = token;
  addAudit(S, kind, kind === 'notion' ? 'Notion token saved locally' : 'Drive token saved locally');
  saveState(S);
  toast(t('int.tokenSaved'));
  return true;
}

async function notionTestAction() {
  const token = String(S.integrations.notionToken || '').trim();
  if (!token) {
    toast(t('int.tokenEmpty'));
    return;
  }
  try {
    if (!(await ensurePermission('network'))) {
      const err = new Error('no network');
      err.name = 'NotAllowedError';
      throw err;
    }
    const res = await safeFetch(S, 'https://api.notion.com/v1/users/me', {
      headers: { Authorization: 'Bearer ' + token, 'Notion-Version': '2022-06-28' },
    });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const data = await res.json();
    const name = data.name || data.bot?.owner?.user?.name || data.results?.[0]?.name || 'Notion';
    S.integrations.notionName = name;
    addAudit(S, 'notion', `Notion connected as ${name}`);
    saveState(S);
    toast(t('int.connectedAs', { name }));
    render();
  } catch (e) {
    toast(t(e?.name === 'NotAllowedError' ? 'int.noNetworkPerm' : 'int.connFail'), { long: true });
  }
}

async function driveTestAction() {
  const token = String(S.integrations.driveToken || '').trim();
  if (!token) {
    toast(t('int.tokenEmpty'));
    return;
  }
  try {
    if (!(await ensurePermission('network'))) {
      const err = new Error('no network');
      err.name = 'NotAllowedError';
      throw err;
    }
    const res = await safeFetch(S, 'https://www.googleapis.com/drive/v3/about?fields=user(displayName,emailAddress)', {
      headers: { Authorization: 'Bearer ' + token },
    });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const data = await res.json();
    const name = data.user?.displayName || data.user?.emailAddress || 'Google Drive';
    S.integrations.driveName = name;
    addAudit(S, 'drive', `Google Drive connected: ${name}`);
    saveState(S);
    toast(t('int.driveConnected', { name }));
    render();
  } catch (e) {
    toast(t(e?.name === 'NotAllowedError' ? 'int.noNetworkPerm' : 'int.connFail'), { long: true });
  }
}

function emailValid(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email || '').trim());
}

function generateReportAction(silent) {
  S.lastReport = buildReportText();
  addAudit(S, 'email', 'Daily report generated');
  saveState(S);
  if (!silent) {
    toast(t('common.done'));
    render();
  }
  return S.lastReport;
}

async function openEmailAction() {
  const email = String(S.settings.email || '').trim();
  if (!email) {
    toast(t('int.emailNeed'));
    return;
  }
  if (!emailValid(email)) {
    toast(t('int.emailBad'));
    return;
  }
  const report = S.lastReport || generateReportAction(true);
  const uri = 'mailto:' + encodeURIComponent(email) + '?subject=' + encodeURIComponent(t('int.reportTitle')) + '&body=' + encodeURIComponent(report);
  const ok = await openExternal(uri);
  if (ok) toast(t('int.emailOpened'));
}

async function shareReportAction() {
  const report = S.lastReport || generateReportAction(true);
  try {
    await AntiGem.device.share({ title: t('int.reportTitle'), text: report });
  } catch (e) {
    toast(t('common.error'));
  }
}

// ---------------------------------------------------------------------------
// backup / settings helpers
// ---------------------------------------------------------------------------
async function exportBackup() {
  const json = JSON.stringify(S, null, 2);
  const path = 'data/exports/sarathi-backup-' + Date.now() + '.json';
  try {
    await AntiGem.fs.write(path, json);
  } catch (e) {
    toast(t('common.error'));
    return null;
  }
  return { path, json };
}

async function backupExportAction(share) {
  const out = await exportBackup();
  if (!out) return;
  ui.lastBackupPath = out.path;
  addAudit(S, 'backup', `Backup exported: ${out.path}`);
  saveState(S);
  toast(t('settings.exported'));
  render();
  if (share) {
    try {
      await AntiGem.intent.send({ action: 'share', path: out.path, title: 'Sarathi Studio backup' });
    } catch (e) {
      /* user cancelled or no target; file is saved */
    }
  }
}

async function backupImportAction() {
  let files;
  try {
    files = await AntiGem.fs.pick({ accept: 'application/json', multiple: false });
  } catch (e) {
    toast(t('common.error'));
    return;
  }
  if (!files || !files.length) return;
  let raw;
  try {
    const text = await AntiGem.fs.read(files[0].path);
    raw = JSON.parse(text);
  } catch (e) {
    toast(t('settings.importFail'));
    return;
  }
  if (!raw || typeof raw !== 'object' || Array.isArray(raw) || (!('settings' in raw) && !('posts' in raw) && !('version' in raw))) {
    toast(t('settings.importFail'));
    return;
  }
  const ok = await confirmDlg({
    title: t('settings.import'),
    message: t('settings.importConfirm'),
    ok: t('common.confirm'),
    cancel: t('common.cancel'),
    destructive: true,
  });
  if (!ok) return;
  if (!(await requireApproval(t('settings.importNeedApproval')))) return;
  const next = normalizeState(raw);
  S = next;
  setLang(S.settings.lang);
  ui.modal = null;
  ui.auditQuery = '';
  ui.auditExportPath = '';
  ui.lastBackupPath = '';
  ui.lastRouteKey = '__init__';
  onboarding = !S.onboarded;
  onboardStep = 0;
  locked = !!S.settings.pinHash;
  addAudit(S, 'backup_import', `Backup imported from ${files[0].name || 'file'}`);
  saveState(S);
  await registerBackgroundTasks();
  await syncDueAlarm(S);
  toast(t('settings.imported'));
  render();
}

async function resetAllAction() {
  const ok = await confirmDlg({
    title: t('settings.reset'),
    message: t('settings.resetConfirm'),
    ok: t('common.delete'),
    cancel: t('common.cancel'),
    destructive: true,
  });
  if (!ok) return;
  if (!(await requireApproval(t('settings.resetConfirm')))) return;
  try {
    AntiGem.storage.remove(KEY);
  } catch (e) {
    /* ignore */
  }
  await cancelAllBackground();
  S = defaultState();
  setLang(S.settings.lang);
  onboarding = true;
  onboardStep = 0;
  locked = false;
  ui.modal = null;
  ui.auditQuery = '';
  ui.gateResult = null;
  ui.auditExportPath = '';
  ui.lastBackupPath = '';
  route.tab = 'home';
  route.sub = null;
  route.queueTab = 'pending';
  route.studioTab = 'templates';
  ui.lastRouteKey = '__init__';
  S.audit = [];
  saveState(S);
  toast(t('settings.resetDone'));
  render();
}

function changeLangAction(lang) {
  if (lang !== 'en' && lang !== 'hi') return;
  if (S.settings.lang === lang) return;
  S.settings.lang = lang;
  setLang(lang);
  addAudit(S, 'settings', `Language changed to ${lang.toUpperCase()}`);
  saveState(S);
  toast(t('settings.languageChanged'));
  render();
}

// ---------------------------------------------------------------------------
// action dispatcher
// ---------------------------------------------------------------------------
async function handleAction(el) {
  const act = el.dataset.act;
  const id = el.dataset.id || '';
  const v = el.dataset.v || '';
  if (!act) return;
  if (act.indexOf('skill-') === 0) {
    await handleSkillsAction(act, id, v);
    return;
  }

  switch (act) {
    case 'tab': {
      route.tab = v;
      route.sub = null;
      render();
      break;
    }
    case 'sub-back': {
      route.sub = null;
      route.tab = route.returnTab || 'more';
      render();
      break;
    }
    case 'open-sub': {
      route.returnTab = route.tab;
      route.sub = v;
      render();
      break;
    }
    case 'lang-toggle': {
      changeLangAction(getLang() === 'hi' ? 'en' : 'hi');
      break;
    }
    case 'set-lang': {
      changeLangAction(v);
      break;
    }
    case 'goto-queue': {
      route.tab = 'queue';
      route.sub = null;
      route.queueTab = v || 'pending';
      render();
      break;
    }
    case 'browser-go': {
      await openInBrowser(String(ui.browserUrl || '').trim());
      break;
    }
    case 'browser-open': {
      await openInBrowser(v);
      break;
    }
    case 'browser-close': {
      try {
        if (window.SarathiBrowser && window.SarathiBrowser.close) window.SarathiBrowser.close();
      } catch (e) {
        /* ignore */
      }
      break;
    }
    case 'qa-new-draft': {
      route.tab = 'queue';
      route.sub = null;
      route.queueTab = 'drafts';
      openDraftModal(null);
      break;
    }
    case 'new-draft': {
      openDraftModal(null);
      break;
    }
    case 'qa-queue': {
      route.tab = 'queue';
      route.sub = null;
      route.queueTab = 'pending';
      render();
      break;
    }
    case 'qa-run-scheduler':
    case 'run-due-now': {
      await doRunScheduler('manual');
      render();
      break;
    }
    case 'qa-rss': {
      if (!S.feeds.length) {
        route.returnTab = route.tab;
        route.sub = 'integrations';
        toast(t('int.noFeeds'));
        render();
      } else {
        await fetchRssNow();
      }
      break;
    }
    case 'qa-automation': {
      route.returnTab = route.tab;
      route.sub = 'automation';
      render();
      break;
    }
    case 'qa-lock':
    case 'lock-now': {
      if (S.settings.pinHash) {
        locked = true;
        ui.pinInput = '';
        ui.pinError = '';
        render();
      } else {
        toast(t('safety.lockDisabled'));
      }
      break;
    }
    case 'open-voice': {
      route.sub = null;
      route.tab = 'studio';
      route.studioTab = 'voice';
      render();
      break;
    }

    // ---------- onboarding ----------
    case 'onb-lang': {
      S.settings.lang = v === 'en' ? 'en' : 'hi';
      setLang(S.settings.lang);
      saveState(S);
      render();
      break;
    }
    case 'onb-next': {
      onboardStep = Math.min(2, onboardStep + 1);
      render();
      break;
    }
    case 'onb-prev': {
      onboardStep = Math.max(0, onboardStep - 1);
      render();
      break;
    }
    case 'onb-skip':
    case 'onb-start': {
      await finishOnboarding();
      break;
    }

    // ---------- lock keypad ----------
    case 'pin-key': {
      if (v === 'del') ui.pinInput = String(ui.pinInput || '').slice(0, -1);
      else if (v === 'ok') {
        await tryUnlock();
        break;
      } else if (/^\d$/.test(v)) {
        if (String(ui.pinInput || '').length < 6) ui.pinInput = String(ui.pinInput || '') + v;
      }
      if (ui.pinError) ui.pinError = '';
      render();
      break;
    }

    // ---------- studio ----------
    case 'studio-tab': {
      route.studioTab = v;
      render();
      break;
    }
    case 'tone': {
      S.studio.tone = v;
      saveState(S);
      render();
      break;
    }
    case 'use-template': {
      useTemplate(v);
      break;
    }
    case 'cap-offline': {
      const topic = cleanTopic(S.studio.topic);
      if (!topic) {
        toast(t('studio.needTopic'));
        break;
      }
      const res = genCaptionOffline(topic, S.studio.tone);
      S.studio.caption = res.caption;
      S.studio.hashtags = res.hashtags;
      addAudit(S, 'caption', `Offline caption generated (${S.studio.tone})`);
      saveState(S);
      toast(t('studio.captionGenerated'));
      render();
      break;
    }
    case 'cap-ai': {
      if (ui.capBusy) break;
      const topic = cleanTopic(S.studio.topic);
      if (!topic) {
        toast(t('studio.needTopic'));
        break;
      }
      if (!(await ensureModelsLoaded())) {
        toast(t('ai.offlineNoChat'), { long: true });
        render();
        break;
      }
      ui.capBusy = true;
      render();
      try {
        const builtin = S.prompts.find((p) => p.id === 'builtin-caption');
        const template = builtin
          ? builtin.content
          : 'Topic: {{topic}}. Write a balanced Hinglish caption with 5 Hindi hashtags. No links.';
        const prompt = template.replace(/\{\{topic\}\}/g, topic);
        const r = await askAI(S, prompt, { task: 'Caption' });
        S.studio.caption = r.text.trim();
        S.studio.hashtags = makeHashtags(topic);
        addAudit(S, 'caption', `AI caption generated (${aiLabel(S)})`);
        recordStep('ai_chat', topic.slice(0, 120));
        saveState(S);
        toast(t('studio.aiCaptionUsed'));
      } catch (e) {
        toast((e?.message || t('common.error')).slice(0, 180), { long: true });
      } finally {
        ui.capBusy = false;
        saveState(S);
        render();
      }
      break;
    }
    case 'copy-caption': {
      if (!S.studio.caption) break;
      await copyText(S.studio.caption, 'common.copied');
      break;
    }
    case 'copy-caption-all': {
      const text = [S.studio.caption, S.studio.hashtags].filter(Boolean).join('\n\n');
      if (!text) break;
      await copyText(text, 'common.copied');
      break;
    }
    case 'caption-save-draft': {
      if (!String(S.studio.caption || '').trim()) {
        toast(t('draft.needFields'));
        break;
      }
      const title = cleanTopic(S.studio.topic) || String(S.studio.caption).trim().split('\n')[0].slice(0, 80);
      const post = createDraftFromText(title, S.studio.caption, '', S.studio.hashtags || title);
      post.hashtags = S.studio.hashtags || makeHashtags(title);
      saveState(S);
      openDraftModal(post.id);
      break;
    }
    case 'thumb-style': {
      S.studio.thumbStyle = v;
      saveState(S);
      render();
      break;
    }
    case 'thumb-generate': {
      if (!String(S.studio.thumbTitle || '').trim()) {
        toast(t('studio.thumbNeedTitle'));
        break;
      }
      saveState(S);
      drawThumb();
      haptic('light');
      break;
    }
    case 'thumb-save': {
      await saveThumbToFile();
      break;
    }
    case 'thumb-share': {
      let path = S.studio.lastThumb;
      if (!path) path = await saveThumbToFile();
      if (!path) break;
      try {
        await AntiGem.intent.send({ action: 'share', path, title: t('studio.thumbnail') });
      } catch (e) {
        if (e?.name !== 'NotAllowedError') toast(t('common.error'));
      }
      break;
    }
    case 'thumb-view': {
      if (!S.studio.lastThumb) break;
      try {
        await AntiGem.ui.viewMedia({ items: [S.studio.lastThumb], index: 0 });
      } catch (e) {
        toast(t('common.error'));
      }
      break;
    }
    case 'voice-speak': {
      const text = String(S.studio.voiceText || '').trim();
      if (!text) {
        toast(t('studio.voiceNeedText'));
        break;
      }
      try {
        const synth = window.speechSynthesis;
        const Utter = window.SpeechSynthesisUtterance;
        if (!synth || !Utter) {
          toast(t('studio.voiceUnsupported'), { long: true });
          break;
        }
        synth.cancel();
        const u = new Utter(text);
        u.lang = 'hi-IN';
        const rateNum = parseInt(String(S.settings.voiceRate || '+0%').replace('%', ''), 10) || 0;
        u.rate = Math.max(0.5, Math.min(2, 1 + rateNum / 100));
        const voices = synth.getVoices ? synth.getVoices() : [];
        const hv = voices.find((x) => /^hi/i.test(x.lang || '')) || voices.find((x) => /hi-IN/i.test(x.name || ''));
        if (hv) u.voice = hv;
        synth.speak(u);
      } catch (e) {
        toast(t('studio.voiceUnsupported'), { long: true });
      }
      break;
    }
    case 'voice-copy-cmd': {
      const text = String(S.studio.voiceText || '').trim();
      if (!text) {
        toast(t('studio.voiceNeedText'));
        break;
      }
      const cmd = buildTtsCommand(text, S.settings.voiceProfile, S.settings.voiceRate);
      try {
        await AntiGem.device.copy(cmd);
        toast(t('studio.scriptCopied'));
      } catch (e) {
        toast(t('common.error'));
      }
      break;
    }
    case 'sub-generate': {
      const text = String(S.studio.subText || '').trim();
      if (!text) {
        toast(t('studio.subNeedText'));
        break;
      }
      const srt = buildSrt(text);
      if (!srt) {
        toast(t('studio.subNeedText'));
        break;
      }
      S.studio.srt = srt;
      addAudit(S, 'subtitles', 'SRT subtitles generated');
      saveState(S);
      toast(t('studio.subReady'));
      render();
      break;
    }
    case 'sub-copy': {
      if (!S.studio.srt) break;
      try {
        await AntiGem.device.copy(S.studio.srt);
        toast(t('studio.srtCopied'));
      } catch (e) {
        toast(t('common.error'));
      }
      break;
    }

    // ---------- queue ----------
    case 'queue-tab': {
      route.queueTab = v;
      render();
      break;
    }
    case 'post-toggle': {
      if (ui.expanded.has(id)) ui.expanded.delete(id);
      else ui.expanded.add(id);
      render();
      break;
    }
    case 'post-edit': {
      openDraftModal(id);
      break;
    }
    case 'post-submit': {
      const p = findPost(S, id);
      if (!p) break;
      if (!String(p.title || '').trim() || !String(p.caption || '').trim() || !(p.platforms || []).length) {
        toast(t('draft.needFields'));
        openDraftModal(id);
        break;
      }
      submitPost(S, p);
      saveState(S);
      toast(t('queue.submitted'));
      render();
      break;
    }
    case 'post-approve': {
      await approvePostAction(id);
      break;
    }
    case 'post-reject': {
      const p = findPost(S, id);
      if (!p || p.status !== 'pending_approval') break;
      const ok = await confirmDlg({
        title: t('queue.reject'),
        message: t('queue.rejectConfirm'),
        ok: t('queue.reject'),
        cancel: t('common.cancel'),
        destructive: true,
      });
      if (!ok) break;
      rejectPost(S, p);
      saveState(S);
      toast(t('queue.rejected'));
      render();
      break;
    }
    case 'post-unapprove': {
      await unapprovePostAction(id);
      break;
    }
    case 'post-delete': {
      await deletePostAction(id);
      break;
    }
    case 'post-publish': {
      await publishPostAction(id);
      break;
    }
    case 'post-retry': {
      await retryPostAction(id);
      break;
    }
    case 'cal-day': {
      route.calDay = v;
      render();
      break;
    }
    case 'cal-prev': {
      let m = route.calM - 1;
      let y = route.calY;
      if (m < 0) {
        m = 11;
        y--;
      }
      route.calM = m;
      route.calY = y;
      render();
      break;
    }
    case 'cal-next': {
      let m = route.calM + 1;
      let y = route.calY;
      if (m > 11) {
        m = 0;
        y++;
      }
      route.calM = m;
      route.calY = y;
      render();
      break;
    }
    case 'cal-today': {
      const n = new Date();
      route.calY = n.getFullYear();
      route.calM = n.getMonth();
      route.calDay = ymd(n);
      render();
      break;
    }
    case 'cal-pick': {
      let picked = null;
      try {
        picked = await AntiGem.ui.pickDate({ value: route.calDay || ymd(new Date()), title: t('queue.calendar') });
      } catch (e) {
        picked = null;
      }
      if (picked) {
        const [yy, mm, dd] = picked.split('-').map(Number);
        if (yy && mm && dd) {
          route.calY = yy;
          route.calM = mm - 1;
          route.calDay = picked;
          render();
        }
      }
      break;
    }

    // ---------- modal: draft/prompt ----------
    case 'modal-close': {
      closeModal();
      break;
    }
    case 'draft-platform': {
      const m = ui.modal;
      if (!m || m.kind !== 'draft') break;
      const list = Array.isArray(m.data.platforms) ? m.data.platforms : [];
      const on = !list.includes(v);
      m.data.platforms = on ? [...list, v] : list.filter((x) => x !== v);
      el.classList.toggle('on', on);
      el.setAttribute('aria-pressed', String(on));
      const hit = PLATFORMS.find((x) => x[0] === v);
      el.textContent = (on ? '✓ ' : '') + t(hit ? hit[1] : v);
      break;
    }
    case 'draft-sched-date': {
      const m = ui.modal;
      if (!m || m.kind !== 'draft') break;
      const cur = m.data.scheduledAt ? new Date(Number(m.data.scheduledAt)) : null;
      let picked = null;
      try {
        picked = await AntiGem.ui.pickDate({ value: cur ? ymd(cur) : ymd(new Date()), title: t('draft.pickDate') });
      } catch (e) {
        picked = null;
      }
      if (picked) {
        const timeStr = cur ? pad2(cur.getHours()) + ':' + pad2(cur.getMinutes()) : '09:00';
        m.data.scheduledAt = combineDateTime(picked, timeStr);
        render();
      }
      break;
    }
    case 'draft-sched-time': {
      const m = ui.modal;
      if (!m || m.kind !== 'draft') break;
      const cur = m.data.scheduledAt ? new Date(Number(m.data.scheduledAt)) : null;
      let picked = null;
      try {
        picked = await AntiGem.ui.pickTime({ value: cur ? pad2(cur.getHours()) + ':' + pad2(cur.getMinutes()) : '09:00' });
      } catch (e) {
        picked = null;
      }
      if (picked) {
        const dateStr = cur ? ymd(cur) : ymd(new Date());
        m.data.scheduledAt = combineDateTime(dateStr, picked);
        render();
      }
      break;
    }
    case 'draft-sched-clear': {
      const m = ui.modal;
      if (!m || m.kind !== 'draft') break;
      m.data.scheduledAt = null;
      render();
      break;
    }
    case 'draft-slot': {
      const m = ui.modal;
      if (!m || m.kind !== 'draft') break;
      const hour = Number(v) === 20 ? 20 : 8;
      m.data.scheduledAt = nextIstSlot(hour);
      render();
      break;
    }
    case 'draft-save': {
      await commitDraft(false);
      break;
    }
    case 'draft-save-submit': {
      await commitDraft(true);
      break;
    }
    case 'prompt-new': {
      openPromptModal(null);
      break;
    }
    case 'prompt-edit': {
      openPromptModal(id);
      break;
    }
    case 'prompt-save': {
      const m = ui.modal;
      if (!m || m.kind !== 'prompt') break;
      const name = String(m.data.name || '').trim();
      const content = String(m.data.content || '').trim();
      const category = String(m.data.category || '').trim() || 'Custom';
      if (!name || !content) {
        toast(t('ai.promptNeed'));
        break;
      }
      if (m.id) {
        const pr = S.prompts.find((x) => x.id === m.id);
        if (pr) {
          pr.name = name;
          pr.category = category;
          pr.content = content;
        }
      } else {
        S.prompts.push({ id: uid('prompt'), name, category, content, builtin: false });
      }
      addAudit(S, 'prompt_saved', `Prompt saved: ${name}`);
      ui.modal = null;
      saveState(S);
      toast(t('ai.promptSaved'));
      render();
      break;
    }
    case 'prompt-delete': {
      const pr = S.prompts.find((x) => x.id === id);
      if (!pr || pr.builtin) break;
      const ok = await confirmDlg({
        title: t('common.delete'),
        message: pr.name + '?',
        ok: t('common.delete'),
        cancel: t('common.cancel'),
        destructive: true,
      });
      if (!ok) break;
      S.prompts = S.prompts.filter((x) => x.id !== id);
      addAudit(S, 'prompt_deleted', `Prompt deleted: ${pr.name}`);
      saveState(S);
      toast(t('ai.promptDeleted'));
      render();
      break;
    }
    case 'prompt-run': {
      const pr = S.prompts.find((x) => x.id === id);
      if (!pr) break;
      const topic = String(S.studio.topic || '').trim() || 'आज की प्रमुख राजनीतिक / नीति खबर';
      S.ai.draft = String(pr.content || '').replace(/\{\{topic\}\}/g, topic);
      ui.modal = null;
      route.tab = 'ai';
      route.sub = null;
      saveState(S);
      toast(t('ai.promptRun'));
      render();
      break;
    }

    // ---------- AI ----------
    case 'ai-refresh': {
      if (ui.modelsBusy) break;
      ui.modelsBusy = true;
      render();
      try {
        const models = await listOllamaModels(S);
        saveState(S);
        toast(t('ai.modelsFound', { n: models.length }));
      } catch (e) {
        toast(t('ai.modelsOffline'), { long: true });
      } finally {
        ui.modelsBusy = false;
        saveState(S);
        render();
      }
      break;
    }
    case 'ai-save-url': {
      const url = String(S.ollamaUrl || '').trim().replace(/\/+$/, '');
      if (!/^https?:\/\/[^\s/]+/i.test(url)) {
        toast(t('common.error'));
        break;
      }
      S.ollamaUrl = url;
      addAudit(S, 'ai', `Ollama URL set: ${url}`);
      saveState(S);
      toast(t('common.done'));
      render();
      break;
    }
    case 'ai-ask': {
      await aiAskNow('Quick chat');
      break;
    }
    case 'ai-detect': {
      if (ui.detectBusy) break;
      ui.detectBusy = true;
      render();
      try {
        const found = await detectLocalServers(S);
        if (found) {
          saveState(S);
          const label = aiLabel(S) || found.baseUrl;
          toast(t('ai.detectFound', { label: found.label, model: label }), { long: true });
        } else {
          toast(t('ai.detectNone'), { long: true });
        }
      } catch (e) {
        toast((e?.message || t('common.error')).slice(0, 180), { long: true });
      } finally {
        ui.detectBusy = false;
        saveState(S);
        render();
      }
      break;
    }
    case 'ai-save-api': {
      if (ui.apiTestBusy) break;
      const info = AI_PROVIDERS[S.aiProvider] || AI_PROVIDERS.custom;
      const base = String(S.api.baseUrl || info.baseUrl || '').trim();
      const model = String(S.api.model || info.model || '').trim();
      const key = String(S.api.apiKey || '').trim();
      if (!/^https?:\/\/[^\s/]+/i.test(base) || !model || (info.needsKey && !key)) {
        toast(t('ai.needApiFields'), { long: true });
        break;
      }
      S.api = { baseUrl: base.replace(/\/+$/, ''), model, apiKey: key };
      ui.apiTestBusy = true;
      render();
      try {
        await testAI(S);
        addAudit(S, 'ai', `API saved & tested: ${info.label} · ${model}`);
        saveState(S);
        toast(t('ai.apiSaved'), { long: true });
      } catch (e) {
        toast(t('ai.apiFailed', { msg: (e?.message || t('common.error')).slice(0, 140) }), { long: true });
      } finally {
        ui.apiTestBusy = false;
        saveState(S);
        render();
      }
      break;
    }
    case 'ai-toggle-key': {
      ui.apiKeyVisible = !ui.apiKeyVisible;
      render();
      break;
    }
    case 'ai-pull-pick': {
      ui.pullModel = v;
      render();
      break;
    }
    case 'ai-pull': {
      if (ui.pullBusy) break;
      const name = String(ui.pullModel || '').trim();
      if (!name) {
        toast(t('ai.needApiFields'));
        break;
      }
      ui.pullBusy = true;
      ui.pullStatus = '';
      render();
      try {
        const res = await pullOllamaModel(S, name, (row) => {
          const status = String(row.status || '');
          if (status && status !== ui.pullStatus) {
            ui.pullStatus = status.slice(0, 90);
            render();
          }
        });
        toast(t('ai.pullDone', { model: res.model }), { long: true });
      } catch (e) {
        toast(t('ai.pullErr', { msg: (e?.message || t('common.error')).slice(0, 140) }), { long: true });
      } finally {
        ui.pullBusy = false;
        ui.pullStatus = '';
        saveState(S);
        render();
      }
      break;
    }
    case 'ai-help': {
      ui.aiHelpOpen = !ui.aiHelpOpen;
      render();
      break;
    }
    case 'ai-copy-setup': {
      await copyText(OLLAMA_SETUP, 'common.copied');
      break;
    }
    case 'ai-response-draft': {
      if (!String(S.ai.lastResponse || '').trim()) {
        toast(t('ai.noUsage'));
        break;
      }
      const firstLine = String(S.ai.draft || S.ai.lastResponse).trim().split('\n')[0].slice(0, 90) || 'AI draft';
      const post = createDraftFromText(firstLine, S.ai.lastResponse, '', S.ai.draft || firstLine);
      openDraftModal(post.id);
      break;
    }
    case 'ai-response-copy': {
      if (!S.ai.lastResponse) break;
      await copyText(S.ai.lastResponse, 'common.copied');
      break;
    }

    // ---------- automation ----------
    case 'start-record': {
      S.recording = { active: true, steps: [], startedAt: Date.now() };
      addAudit(S, 'macro', 'Action recording started');
      saveState(S);
      toast(t('auto.recordingStarted'), { long: true });
      render();
      break;
    }
    case 'stop-record': {
      await stopRecording();
      break;
    }
    case 'macro-new': {
      openMacroModal(null);
      break;
    }
    case 'macro-edit': {
      openMacroModal(id);
      break;
    }
    case 'macro-toggle': {
      const raw = S.macros.find((x) => x.id === id);
      if (!raw) break;
      raw.enabled = raw.enabled === false;
      addAudit(S, 'macro', `Macro ${raw.enabled ? 'enabled' : 'disabled'}: ${raw.name}`);
      saveState(S);
      if (raw.enabled && raw.trigger && raw.trigger.type !== 'manual') {
        const bg = await registerBackgroundTasks();
        if (!bg.ok) toast(t('auto.bgOff'), { long: true });
      }
      render();
      break;
    }
    case 'macro-toggle-enabled': {
      const m = ui.modal;
      if (!m || m.kind !== 'macro') break;
      m.data.enabled = m.data.enabled === false;
      el.classList.toggle('on', m.data.enabled !== false);
      el.setAttribute('aria-checked', String(m.data.enabled !== false));
      break;
    }
    case 'macro-pick-time': {
      const m = ui.modal;
      if (!m || m.kind !== 'macro') break;
      let picked = null;
      try {
        picked = await AntiGem.ui.pickTime({ value: (m.data.trigger && m.data.trigger.time) || '09:00' });
      } catch (e) {
        picked = null;
      }
      if (picked) {
        m.data.trigger.time = picked;
        render();
      }
      break;
    }
    case 'macro-step-add': {
      const m = ui.modal;
      if (!m || m.kind !== 'macro') break;
      const type = MACRO_STEP_TYPES.includes(m.stepType) ? m.stepType : 'notify';
      const param = String(m.stepParam || '').trim();
      if (type === 'create_draft' && !param) {
        toast(t('auto.stepParam'));
        break;
      }
      if (!Array.isArray(m.data.steps)) m.data.steps = [];
      m.data.steps.push({ type, param });
      m.stepParam = '';
      render();
      break;
    }
    case 'macro-step-remove': {
      const m = ui.modal;
      if (!m || m.kind !== 'macro') break;
      m.data.steps.splice(Number(v), 1);
      render();
      break;
    }
    case 'macro-save': {
      await saveMacroFromModal();
      break;
    }
    case 'macro-run': {
      const raw = S.macros.find((x) => x.id === id);
      if (!raw) break;
      const macro = normMacro(raw);
      macro.steps = macro.steps.map((st) => ({ ...st }));
      let results = [];
      try {
        results = await runMacro(S, macro);
      } catch (e) {
        results = [{ type: 'run', ok: false, error: e?.message || String(e) }];
      }
      const target = S.macros.find((x) => x.id === id);
      if (target) target.lastRun = macro.lastRun || Date.now();
      saveState(S);
      const failed = results.filter((r) => !r.ok);
      if (failed.length) {
        toast(t('auto.macroRunErr') + ': ' + (failed[0].error || failed[0].type), { long: true });
      } else {
        toast(t('auto.macroRan'));
      }
      await syncDueAlarm(S);
      render();
      break;
    }
    case 'macro-delete': {
      const raw = S.macros.find((x) => x.id === id);
      if (!raw) break;
      const ok = await confirmDlg({
        title: t('auto.delete'),
        message: t('auto.deleteConfirm'),
        ok: t('common.delete'),
        cancel: t('common.cancel'),
        destructive: true,
      });
      if (!ok) break;
      S.macros = S.macros.filter((x) => x.id !== id);
      addAudit(S, 'macro', `Macro deleted: ${raw.name}`);
      saveState(S);
      toast(t('auto.macroDeleted'));
      render();
      break;
    }

    // ---------- safety ----------
    case 'pin-set': {
      await pinSetAction();
      break;
    }
    case 'pin-disable': {
      await pinDisableAction();
      break;
    }
    case 'rule-add': {
      await ruleAddAction(el.dataset.g || '');
      break;
    }
    case 'rule-remove': {
      ruleRemoveAction(el.dataset.g || '', v);
      break;
    }
    case 'gate-test': {
      const result = checkGate(S, ui.gateInput);
      ui.gateResult = result;
      addAudit(S, 'safety_gate', `Gate test: ${ui.gateInput || '(empty)'} → ${result.decision} (${result.kind})`);
      saveState(S);
      render();
      break;
    }
    case 'audit-export': {
      await auditExportAction();
      break;
    }
    case 'audit-clear': {
      await auditClearAction();
      break;
    }
    case 'toggle-setting': {
      const key = v;
      if (!(key in S.settings)) break;
      const nextVal = !S.settings[key];
      if (key === 'destructiveApproval' && !nextVal) {
        const ok = await confirmDlg({
          title: t('safety.destructiveApproval'),
          message: t('safety.destructiveSub'),
          ok: t('common.confirm'),
          cancel: t('common.cancel'),
          destructive: true,
        });
        if (!ok) break;
      }
      S.settings[key] = nextVal;
      addAudit(S, 'settings', `Setting ${key} = ${nextVal ? 'ON' : 'OFF'}`);
      saveState(S);
      render();
      break;
    }

    // ---------- integrations ----------
    case 'feed-add': {
      feedAddAction();
      break;
    }
    case 'feed-remove': {
      feedRemoveAction(id);
      break;
    }
    case 'rss-fetch': {
      await fetchRssNow();
      break;
    }
    case 'rss-digest': {
      await digestAction();
      break;
    }
    case 'item-draft': {
      const it = S.feedItems.find((x) => x.id === id);
      if (!it) break;
      const title = String(it.title || '').slice(0, 140);
      const caption = ['📰 ' + title, '', '🔹 तथ्य: ', '🔹 दोनों पक्ष: ', '🔹 आगे क्या: ', '', '💬 आपकी राय क्या है? कमेंट में बताइए।'].join('\n');
      const post = createDraftFromText(title, caption, 'daily-news', it.title);
      openDraftModal(post.id);
      break;
    }
    case 'item-open': {
      const it = S.feedItems.find((x) => x.id === id);
      if (it && it.link) await openExternal(it.link);
      break;
    }
    case 'repo-fetch': {
      await repoFetchAction();
      break;
    }
    case 'repo-open': {
      if (S.githubLast?.html_url) await openExternal(S.githubLast.html_url);
      break;
    }
    case 'notion-save': {
      saveIntegrationToken('notion');
      break;
    }
    case 'notion-test': {
      await notionTestAction();
      break;
    }
    case 'drive-save': {
      saveIntegrationToken('drive');
      break;
    }
    case 'drive-test': {
      await driveTestAction();
      break;
    }
    case 'report-generate': {
      generateReportAction(false);
      break;
    }
    case 'report-open-email': {
      await openEmailAction();
      break;
    }
    case 'report-share': {
      await shareReportAction();
      break;
    }

    // ---------- settings ----------
    case 'backup-export': {
      await backupExportAction(false);
      break;
    }
    case 'backup-share': {
      await backupExportAction(true);
      break;
    }
    case 'backup-import': {
      await backupImportAction();
      break;
    }
    case 'replay-onboarding': {
      onboarding = true;
      onboardStep = 0;
      S.onboarded = false;
      saveState(S);
      render();
      break;
    }
    case 'reset-all': {
      await resetAllAction();
      break;
    }

    default: {
      console.warn('Unknown action', act);
    }
  }
}

// ---------------------------------------------------------------------------
// onboarding finish
// ---------------------------------------------------------------------------
async function finishOnboarding() {
  try {
    for (const perm of ['notifications', 'background', 'network', 'localhost']) {
      try {
        await ensurePermission(perm);
      } catch (e) {
        /* skip denied permission */
      }
    }
    S.onboarded = true;
    onboarding = false;
    onboardStep = 0;
    addAudit(S, 'settings', 'Onboarding completed');
    saveState(S);
    const bg = await registerBackgroundTasks();
    await syncDueAlarm(S);
    toast(t('onb.done'), { long: true });
    if (!bg.ok) console.log('[sarathi] background not registered:', bg.reason || '');
  } catch (e) {
    S.onboarded = true;
    onboarding = false;
    saveState(S);
  }
  refreshDevice().then(() => render());
  render();
}

// ---------------------------------------------------------------------------
// input / change / keydown handlers
// ---------------------------------------------------------------------------
function handleModelInput(target) {
  const path = target.dataset.model;
  if (!path) return false;
  setPath(S, path, target.value);
  if (path.startsWith('studio.thumb')) {
    scheduleThumbRedraw();
  } else {
    saveSoon();
  }
  return true;
}

function handleUiInput(target) {
  const key = target.dataset.ui;
  if (!key) return false;
  ui[key] = target.value;
  if (key === 'auditQuery') applyAuditFilter();
  return true;
}

function handleMFieldInput(target) {
  const path = target.dataset.mfield;
  const m = ui.modal;
  if (!path || !m || !m.data) return false;
  if (path === 'trigger.time') return true;
  setPath(m.data, path, target.value);
  return true;
}

function onInput(e) {
  const el = e.target;
  if (!el || !el.dataset) return;
  if (el.id === 'pinInput') {
    ui.pinInput = String(el.value || '').replace(/\D/g, '').slice(0, 6);
    if (el.value !== ui.pinInput) el.value = ui.pinInput;
    if (ui.pinError) {
      ui.pinError = '';
      const err = document.getElementById('pinErr');
      if (err) err.textContent = '';
    }
    return;
  }
  if (el.dataset.model) {
    handleModelInput(el);
    return;
  }
  if (el.dataset.ui) {
    handleUiInput(el);
    return;
  }
  if (el.dataset.mfield) {
    handleMFieldInput(el);
    return;
  }
  if (el.dataset.skill === 'query') {
    ui.skillQuery = String(el.value || '');
    ui.skillLimit = 50;
    refreshSkillList();
    return;
  }
  if (el.dataset.mmacro === 'stepParam') {
    const m = ui.modal;
    if (m && m.kind === 'macro') m.stepParam = el.value;
  }
}

function onSelectChange(el) {
  if (!el || !el.dataset) return false;
  const act = el.dataset.act;
  if (act === 'ai-provider') {
    const p = AI_PROVIDERS[el.value] ? el.value : 'ollama';
    S.aiProvider = p;
    const info = AI_PROVIDERS[p];
    if (p !== 'ollama') {
      const knownBases = Object.values(AI_PROVIDERS).map((x) => x.baseUrl).filter(Boolean);
      const curBase = String(S.api.baseUrl || '').trim();
      const keepBase = curBase && !knownBases.includes(curBase);
      S.api = {
        baseUrl: keepBase ? curBase : info.baseUrl,
        model: info.model || S.api.model || '',
        apiKey: S.api.apiKey || '',
      };
    }
    addAudit(S, 'ai', `Provider switched to ${info.label}`);
    saveState(S);
    render();
    return true;
  }
  if (act === 'ai-model') {
    const model = String(el.value || '').trim();
    if (!model) return true;
    S.activeModel = model;
    addAudit(S, 'ai', `Active model switched to ${model}`);
    saveState(S);
    toast(t('ai.modelSet'));
    render();
    return true;
  }
  if (el.dataset.mmacro) {
    const m = ui.modal;
    if (!m || m.kind !== 'macro') return true;
    const which = el.dataset.mmacro;
    if (which === 'triggerType') {
      const type = TRIGGER_TYPES.includes(el.value) ? el.value : 'manual';
      if (!m.data.trigger) m.data.trigger = { type };
      m.data.trigger.type = type;
      if (type === 'interval' && !m.data.trigger.interval) m.data.trigger.interval = 60;
      if (type === 'daily' && !m.data.trigger.time) m.data.trigger.time = '09:00';
      if (type === 'batteryLow' && !m.data.trigger.battery) m.data.trigger.battery = 20;
      render();
      return true;
    }
    if (which === 'stepType') {
      m.stepType = MACRO_STEP_TYPES.includes(el.value) ? el.value : 'notify';
      if (m.stepType === 'approve' || m.stepType === 'run_scheduler') m.stepParam = '';
      render();
      return true;
    }
    return true;
  }
  if (el.dataset.model) {
    handleModelInput(el);
    return true;
  }
  if (el.dataset.mfield) {
    handleMFieldInput(el);
    return true;
  }
  return false;
}

function onChange(e) {
  const el = e.target;
  if (!el || !el.dataset) return;
  onSelectChange(el);
}

function onKeydown(e) {
  const el = e.target;
  if (el && el.id === 'pinInput' && e.key === 'Enter') {
    e.preventDefault();
    tryUnlock();
    return;
  }
  if (e.key === 'Escape' && ui.modal) {
    e.preventDefault();
    closeModal();
    return;
  }
  if (el && el.dataset && el.dataset.mmacro === 'stepParam' && e.key === 'Enter') {
    e.preventDefault();
    const btn = document.querySelector('[data-act="macro-step-add"]');
    if (btn) btn.click();
  }
}

function onDocClick(e) {
  const el = e.target && e.target.closest ? e.target.closest('[data-act]') : null;
  if (!el) return;
  if (el.disabled) return;
  if (el.tagName === 'SELECT' || el.tagName === 'INPUT' || el.tagName === 'TEXTAREA') return;
  if (el.dataset.act === 'pin-key' || el.dataset.act === 'onb-lang' || el.dataset.act === 'onb-next' || el.dataset.act === 'onb-prev') {
    haptic('light');
  } else if (el.closest('.ss-overlay') || el.closest('.ss-sheet')) {
    haptic('light');
  }
  Promise.resolve()
    .then(() => handleAction(el))
    .catch((err) => {
      console.warn('[sarathi] action failed', el.dataset.act, err);
      toast((err && err.message) || t('common.error'), { long: true });
    });
}

// ---------------------------------------------------------------------------
// lifecycle, events & boot
// ---------------------------------------------------------------------------
let lastDeviceSnap = '';

function snapshotDevice() {
  try {
    return JSON.stringify(device);
  } catch (e) {
    return '';
  }
}

function registerBackHandler() {
  try {
    AntiGem.onBack(() => {
      if (onboarding) {
        if (onboardStep > 0) {
          onboardStep -= 1;
          render();
        }
        return true;
      }
      if (locked && S.settings.pinHash) return true;
      if (ui.modal) {
        ui.modal = null;
        render();
        return true;
      }
      if (route.sub) {
        route.sub = null;
        route.tab = route.returnTab || 'more';
        render();
        return true;
      }
      if (route.tab !== 'home') {
        route.tab = 'home';
        route.studioTab = 'templates';
        route.queueTab = 'pending';
        render();
        return true;
      }
      return false;
    });
  } catch (e) {
    console.warn('[sarathi] onBack unavailable', e);
  }
}

function registerLifecycle() {
  try {
    AntiGem.on('pause', () => {
      flushSave();
      if (S.settings.pinHash) {
        locked = true;
        ui.pinInput = '';
        ui.pinError = '';
      }
      if (ui.modal && ui.modal.kind === 'draft') {
        /* keep modal open; lock overlay takes precedence while locked */
      }
    });

    AntiGem.on('resume', async () => {
      try {
        S = loadState();
        setLang(S.settings.lang);
        if (S.settings.pinHash) {
          locked = true;
          ui.pinInput = '';
          ui.pinError = '';
        }
        await refreshDevice();
        lastDeviceSnap = snapshotDevice();
        if (S.onboarded && S.settings.demoPublish !== undefined) {
          syncDueAlarm(S).catch(() => {});
        }
      } catch (e) {
        console.warn('[sarathi] resume failed', e);
      }
      render();
    });

    AntiGem.on('battery', (b) => {
      try {
        device.battery = { ...device.battery, ...(b || {}) };
        if (!onboarding && !(locked && S.settings.pinHash) && !ui.modal && (route.tab === 'home' || route.sub === 'automation')) {
          const snap = snapshotDevice();
          if (snap !== lastDeviceSnap) {
            lastDeviceSnap = snap;
            render();
          }
        }
      } catch (e) {
        /* ignore */
      }
    });

    AntiGem.on('network', (n) => {
      try {
        device.network = { ...device.network, ...(n || {}) };
        if (!onboarding && !(locked && S.settings.pinHash) && !ui.modal && (route.tab === 'home' || route.sub === 'automation')) {
          const snap = snapshotDevice();
          if (snap !== lastDeviceSnap) {
            lastDeviceSnap = snap;
            render();
          }
        }
      } catch (e) {
        /* ignore */
      }
    });

    AntiGem.on('browser', (state) => {
      ui.browserState = state || null;
      if (state && !state.open && route.tab === 'browser' && !ui.modal) render();
    });

    AntiGem.on('theme', () => {
      if (document.getElementById('thumbCanvas')) scheduleThumbRedraw();
    });

    AntiGem.on('storage', ({ key }) => {
      if (key !== KEY && key !== null) return;
      try {
        if (ui.modal && ui.modal.kind === 'draft') return;
        S = loadState();
        setLang(S.settings.lang);
        render();
      } catch (e) {
        /* ignore */
      }
    });
  } catch (e) {
    console.warn('[sarathi] lifecycle registration failed', e);
  }
}

async function tick() {
  if (ticking) return;
  if (onboarding) return;
  if (locked && S.settings.pinHash) return;
  ticking = true;
  try {
    const now = Date.now();
    let changed = false;

    try {
      const ran = await runDueMacros(S, now, device);
      if (Array.isArray(ran) && ran.length) changed = true;
    } catch (e) {
      console.warn('[sarathi] macro tick failed', e);
    }

    const due = S.posts.some(
      (p) =>
        p.status === 'scheduled' &&
        p.scheduledAt &&
        Number(p.scheduledAt) <= now &&
        (!p.nextAttemptAt || Number(p.nextAttemptAt) <= now),
    );
    if (due) {
      try {
        await runScheduler(S, { source: 'tick' });
        changed = true;
      } catch (e) {
        console.warn('[sarathi] scheduler tick failed', e);
      }
    }

    if (changed) {
      saveState(S);
      await syncDueAlarm(S);
      lastDeviceSnap = snapshotDevice();
      render();
      return;
    }

    const before = snapshotDevice();
    await refreshDevice();
    const after = snapshotDevice();
    if (after !== before && after !== lastDeviceSnap) {
      lastDeviceSnap = after;
      if (!ui.modal && (route.tab === 'home' || route.sub === 'automation')) {
        const view = document.getElementById('view');
        const top = view ? view.scrollTop : 0;
        render();
        const v2 = document.getElementById('view');
        if (v2) v2.scrollTop = top;
      }
    }
  } catch (e) {
    console.warn('[sarathi] tick failed', e);
  } finally {
    ticking = false;
  }
}

let tickTimer = null;

async function boot() {
  try {
    setLang(S.settings.lang);
  } catch (e) {
    /* ignore */
  }

  registerBackHandler();
  registerLifecycle();
  loadSkillsIndex().catch(() => {});

  document.addEventListener('click', onDocClick);
  document.addEventListener('input', onInput);
  document.addEventListener('change', onChange);
  document.addEventListener('keydown', onKeydown);

  window.addEventListener('beforeunload', () => {
    try {
      flushSave();
    } catch (e) {
      /* ignore */
    }
  });

  try {
    if (S.onboarded && AntiGem.permissions.query('background') === 'granted') {
      registerBackgroundTasks().catch(() => {});
      syncDueAlarm(S).catch(() => {});
    }
  } catch (e) {
    /* background not available */
  }

  await refreshDevice();
  lastDeviceSnap = snapshotDevice();

  // one catch-up pass on open (due posts / due macros that fired while the app was closed)
  try {
    const now = Date.now();
    const ran = await runDueMacros(S, now, device);
    const due = S.posts.some(
      (p) =>
        p.status === 'scheduled' &&
        p.scheduledAt &&
        Number(p.scheduledAt) <= now &&
        (!p.nextAttemptAt || Number(p.nextAttemptAt) <= now),
    );
    if (due) await runScheduler(S, { source: 'open' });
    if ((ran && ran.length) || due) {
      saveState(S);
      await syncDueAlarm(S);
    }
  } catch (e) {
    console.warn('[sarathi] catch-up failed', e);
  }

  render();

  if (tickTimer) clearInterval(tickTimer);
  tickTimer = setInterval(() => {
    tick();
  }, 30000);
}

boot();

// ---------------------------------------------------------------------------
// Skills tab: offline library of all installed skills + creator shortcuts
// ---------------------------------------------------------------------------
const SKILLS = { loading: null, data: null, byId: {}, bodies: {}, bodyBusy: {}, bodyErr: {} };

async function loadSkillsIndex() {
  if (SKILLS.data) return SKILLS.data;
  if (SKILLS.loading) return SKILLS.loading;
  SKILLS.loading = (async () => {
    try {
      const r = await fetch('skills/index.json');
      if (!r.ok) throw new Error('http ' + r.status);
      const d = await r.json();
      SKILLS.data = d;
      (d.skills || []).forEach((s) => {
        SKILLS.byId[s.id] = s;
      });
    } catch (e) {
      console.warn('[sarathi] skills index failed', e);
      SKILLS.data = { count: 0, cats: [], featured: [], skills: [] };
    }
    SKILLS.loading = null;
    return SKILLS.data;
  })();
  return SKILLS.loading;
}

function skillById(id) {
  return SKILLS.byId[id] || null;
}

function skillCatInfo(catId) {
  const cats = (SKILLS.data && SKILLS.data.cats) || [];
  const found = cats.find((c) => c.id === catId);
  return found || { id: catId || 'other', label: 'Other', icon: '🧩' };
}

function skillPrompt(skill) {
  if (!skill) return '';
  const feats = (SKILLS.data && SKILLS.data.featured) || [];
  const f = feats.find((x) => x.id === skill.id);
  if (f && f.prompt) return f.prompt;
  return 'Follow the "' + skill.name + '" skill and do this task: ';
}

function stripFrontmatter(text) {
  const s = String(text || '');
  if (!s.startsWith('---')) return s;
  const m = s.match(/^---\r?\n[\s\S]*?\r?\n---\r?\n?/);
  return m ? s.slice(m[0].length) : s;
}

// ------------------------------------------------------------------ markdown (safe, small)

function mdInline(s) {
  let x = esc(String(s || ''));
  x = x.replace(/`([^`]+)`/g, '<code class="ss-md-code">$1</code>');
  x = x.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  x = x.replace(/__([^_]+)__/g, '<strong>$1</strong>');
  x = x.replace(/(^|[\s(])\*([^*\n]+)\*(?=[\s).,;:!?]|$)/g, '$1<em>$2</em>');
  x = x.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, function (_m, label, href) {
    if (/^(https?:|mailto:)/i.test(href)) {
      return '<a href="' + href + '" target="_blank" rel="noopener">' + label + '</a>';
    }
    return label;
  });
  return x;
}

function mdToHtml(src) {
  const lines = String(src || '').replace(/\r\n/g, '\n').split('\n');
  const out = [];
  let i = 0;
  let para = [];
  function flushPara() {
    if (para.length) {
      out.push('<p>' + para.map(mdInline).join('<br>') + '</p>');
      para = [];
    }
  }
  while (i < lines.length) {
    const ln = lines[i];
    if (/^\s*```/.test(ln)) {
      flushPara();
      const code = [];
      i++;
      while (i < lines.length && !/^\s*```/.test(lines[i])) {
        code.push(lines[i]);
        i++;
      }
      i++;
      out.push('<pre class="ss-md-pre"><code>' + esc(code.join('\n')) + '</code></pre>');
      continue;
    }
    if (/^\s*$/.test(ln)) {
      flushPara();
      i++;
      continue;
    }
    let m = ln.match(/^(#{1,4})\s+(.*)$/);
    if (m) {
      flushPara();
      const lv = m[1].length;
      out.push('<h' + (lv + 1) + ' class="ss-md-h ss-md-h' + lv + '">' + mdInline(m[2].replace(/\s+#+\s*$/, '')) + '</h' + (lv + 1) + '>');
      i++;
      continue;
    }
    if (/^\s*([-*_])\1{2,}\s*$/.test(ln)) {
      flushPara();
      out.push('<hr class="ss-md-hr">');
      i++;
      continue;
    }
    if (/^\s*\|/.test(ln) && i + 1 < lines.length && /^\s*\|?\s*:?-{2,}/.test(lines[i + 1])) {
      flushPara();
      const splitRow = (r) =>
        r
          .trim()
          .replace(/^\|/, '')
          .replace(/\|$/, '')
          .split('|')
          .map((c) => c.trim());
      const head = splitRow(ln);
      i += 2;
      const rows = [];
      while (i < lines.length && /^\s*\|/.test(lines[i])) {
        rows.push(splitRow(lines[i]));
        i++;
      }
      out.push(
        '<div class="ss-md-tablewrap"><table class="ss-md-table"><thead><tr>' +
          head.map((c) => '<th>' + mdInline(c) + '</th>').join('') +
          '</tr></thead><tbody>' +
          rows.map((r) => '<tr>' + r.map((c) => '<td>' + mdInline(c) + '</td>').join('') + '</tr>').join('') +
          '</tbody></table></div>',
      );
      continue;
    }
    if (/^\s*>\s?/.test(ln)) {
      flushPara();
      const q = [];
      while (i < lines.length && /^\s*>\s?/.test(lines[i])) {
        q.push(lines[i].replace(/^\s*>\s?/, ''));
        i++;
      }
      out.push('<blockquote class="ss-md-q">' + q.map(mdInline).join('<br>') + '</blockquote>');
      continue;
    }
    m = ln.match(/^\s*([-*+]|\d+[.)])\s+(.*)$/);
    if (m) {
      flushPara();
      const ordered = /\d/.test(m[1]);
      const items = [];
      while (i < lines.length) {
        const mm = lines[i].match(/^\s*([-*+]|\d+[.)])\s+(.*)$/);
        if (!mm) break;
        let txt = mm[2];
        i++;
        while (i < lines.length && /^\s{2,}\S/.test(lines[i]) && !/^\s*([-*+]|\d+[.)])\s+/.test(lines[i])) {
          txt += ' ' + lines[i].trim();
          i++;
        }
        items.push('<li>' + mdInline(txt) + '</li>');
      }
      out.push((ordered ? '<ol' : '<ul') + ' class="ss-md-list">' + items.join('') + (ordered ? '</ol>' : '</ul>'));
      continue;
    }
    para.push(ln.trim());
    i++;
  }
  flushPara();
  return out.join('');
}

// ------------------------------------------------------------------ list + view

function skillsFiltered() {
  const data = SKILLS.data || { skills: [] };
  const all = data.skills || [];
  const q = String(ui.skillQuery || '').trim().toLowerCase();
  const cat = ui.skillCat || 'all';
  if (!q && cat === 'all') return all;
  const terms = q.split(/\s+/).filter(Boolean);
  return all.filter((s) => {
    if (cat !== 'all' && s.cat !== cat) return false;
    if (!terms.length) return true;
    const hay = (s.name + ' ' + s.desc + ' ' + s.id + ' ' + s.src).toLowerCase();
    return terms.every((w) => hay.includes(w));
  });
}

function skillCardHTML(s) {
  const cat = skillCatInfo(s.cat);
  return (
    '<div class="ss-rowitem clickable ss-skill-row" data-act="skill-open" data-id="' + esc(s.id) + '">' +
    '<span class="ico">' + cat.icon + '</span>' +
    '<div class="ss-grow"><div class="ss-rowitem-title ss-ellipsis">' + esc(s.name) + '</div>' +
    '<div class="ss-rowitem-sub ss-skill-desc">' + esc(s.desc) + '</div>' +
    '<div class="ss-skill-meta"><span class="ss-badge">' + esc(s.src) + '</span><span class="ss-skill-cat">' + esc(cat.label) + '</span></div>' +
    '</div><span class="chev">›</span></div>'
  );
}

function skillsListHTML() {
  const list = skillsFiltered();
  const limit = ui.skillLimit || 50;
  const shown = list.slice(0, limit);
  let html = shown.map(skillCardHTML).join('');
  if (list.length > limit) {
    html +=
      '<div class="ss-row" style="justify-content:center;margin-top:8px">' +
      '<button class="ss-btn sm tonal" data-act="skill-more">' + esc(t('skills.more')) + ' (+' + Math.min(60, list.length - limit) + ')</button></div>';
  }
  if (!list.length) {
    html = '<div class="ss-empty"><span class="big">🔍</span>' + esc(t('skills.empty')) + '</div>';
  }
  return html;
}

function skillCountText() {
  const total = (SKILLS.data && SKILLS.data.count) || 0;
  const n = skillsFiltered().length;
  return n === total ? t('skills.count', { n }) : t('skills.countFiltered', { n, total });
}

function refreshSkillList() {
  const list = document.getElementById('skillList');
  const cnt = document.getElementById('skillCount');
  if (cnt) cnt.textContent = skillCountText();
  if (list) list.innerHTML = skillsListHTML();
  const feat = document.getElementById('skillFeatured');
  if (feat) {
    const searching = !!(ui.skillQuery && ui.skillQuery.trim());
    feat.hidden = searching || (ui.skillCat || 'all') !== 'all';
  }
}

function skillFeaturedHTML() {
  const feats = (SKILLS.data && SKILLS.data.featured) || [];
  if (!feats.length) return '';
  const cards = feats
    .map((f) => {
      const s = skillById(f.id) || { id: f.id, name: f.id, desc: '' };
      return (
        '<div class="ss-feat">' +
        '<button class="ss-feat-main" data-act="skill-open" data-id="' + esc(f.id) + '">' +
        '<span class="ss-feat-ico" aria-hidden="true">' + f.icon + '</span>' +
        '<span class="ss-feat-txt"><b>' + esc(s.name) + '</b><small>' + esc(s.desc) + '</small></span>' +
        '</button>' +
        '<div class="ss-feat-actions">' +
        '<button class="ss-btn sm tonal" data-act="skill-copy-prompt" data-id="' + esc(f.id) + '">📋 ' + esc(t('skills.copyPrompt')) + '</button>' +
        '<button class="ss-btn sm outline" data-act="skill-ask-ai" data-id="' + esc(f.id) + '">🤖 ' + esc(t('skills.ai')) + '</button>' +
        '</div></div>'
      );
    })
    .join('');
  return (
    '<section class="ss-card tint" id="skillFeatured">' +
    '<div class="ss-card-h"><h3 class="ss-card-title"><span class="ss-emoji">⭐</span>' + esc(t('skills.featured')) + '</h3>' +
    '<span class="ss-badge scheduled">' + feats.length + '</span></div>' +
    '<p class="ss-sub">' + esc(t('skills.featuredSub')) + '</p>' +
    '<div class="ss-featgrid">' + cards + '</div></section>'
  );
}

function skillsViewHTML() {
  if (!SKILLS.data) {
    loadSkillsIndex().then(() => {
      if (route.tab === 'skills' && !ui.modal) render();
    });
    return '<div class="ss-card"><div class="ss-empty"><span class="big">⏳</span>' + esc(t('skills.loading')) + '</div></div>';
  }
  const cats = SKILLS.data.cats || [];
  const active = ui.skillCat || 'all';
  if (active !== 'all' && !cats.some((c) => c.id === active)) ui.skillCat = 'all';
  const act = ui.skillCat || 'all';
  const total = SKILLS.data.count || 0;

  const searchCard =
    '<section class="ss-card">' +
    '<div class="ss-card-h"><h3 class="ss-card-title"><span class="ss-emoji">🧩</span>' + esc(t('skills.library')) + '</h3>' +
    '<span class="ss-badge ok">' + total + '</span></div>' +
    '<div class="ss-field"><input class="ss-input" type="search" data-skill="query" value="' + esc(ui.skillQuery || '') + '" placeholder="' + esc(t('skills.searchPh')) + '" autocapitalize="off" autocomplete="off" /></div>' +
    '<div class="ss-chips" style="margin-top:8px">' +
    '<button class="ss-chip ' + (act === 'all' ? 'is-active' : '') + '" data-act="skill-cat" data-v="all">' + esc(t('skills.all')) + ' <span class="cnt">' + total + '</span></button>' +
    cats
      .map(
        (c) =>
          '<button class="ss-chip ' + (act === c.id ? 'is-active' : '') + '" data-act="skill-cat" data-v="' + esc(c.id) + '">' +
          c.icon + ' ' + esc(c.label) + ' <span class="cnt">' + c.count + '</span></button>',
      )
      .join('') +
    '</div>' +
    '<p class="ss-hint" style="margin:8px 0 0">' + esc(t('skills.offlineNote')) + '</p>' +
    '</section>';

  const featured = skillFeaturedHTML();

  const listCard =
    '<div class="ss-section-title" id="skillCount">' + esc(skillCountText()) + '</div>' +
    '<section class="ss-card ss-skill-list" id="skillList">' + skillsListHTML() + '</section>';

  return searchCard + featured + listCard;
}

function skillDetailHTML() {
  const m = ui.modal;
  const s = m ? skillById(m.id) : null;
  if (!s) return '';
  const cat = skillCatInfo(s.cat);
  const body = SKILLS.bodies[s.id];
  const kb = Math.max(1, Math.round((s.size || 0) / 1024));
  const bodyHTML =
    body != null
      ? '<div class="ss-md">' + mdToHtml(stripFrontmatter(body)) + '</div>'
      : SKILLS.bodyErr[s.id]
        ? '<div class="ss-empty"><span class="big">⚠️</span>' + esc(t('skills.bodyErr')) + '</div>'
        : '<div class="ss-empty"><span class="big">⏳</span>' + esc(t('skills.loading')) + '</div>';

  const info =
    '<section class="ss-card tint">' +
    '<p class="ss-sub" style="margin-top:0">' + esc(s.desc) + '</p>' +
    '<div class="ss-row" style="flex-wrap:wrap;gap:6px">' +
    '<span class="ss-badge">' + esc(s.src) + '</span>' +
    '<span class="ss-badge scheduled">' + cat.icon + ' ' + esc(cat.label) + '</span>' +
    '<span class="ss-badge">' + kb + ' KB</span>' +
    '</div>' +
    '<div class="ss-row" style="margin-top:10px;flex-wrap:wrap;gap:6px">' +
    '<button class="ss-btn sm tonal" data-act="skill-copy-prompt" data-id="' + esc(s.id) + '">📋 ' + esc(t('skills.copyPrompt')) + '</button>' +
    '<button class="ss-btn sm" data-act="skill-ask-ai" data-id="' + esc(s.id) + '">🤖 ' + esc(t('skills.askAi')) + '</button>' +
    '<button class="ss-btn sm outline" data-act="skill-copy-body" data-id="' + esc(s.id) + '">📄 ' + esc(t('skills.copyBody')) + '</button>' +
    '</div></section>';

  return (
    '<div class="ss-skillpage">' +
    '<div class="ss-skill-head">' +
    '<button class="ss-appbar-back" data-act="skill-close" aria-label="' + esc(t('common.back')) + '">‹</button>' +
    '<div class="ss-grow"><h2 class="ss-skill-title">' + esc(s.name) + '</h2>' +
    '<div class="ss-small ss-muted">' + esc(t('skills.detailSub')) + '</div></div>' +
    '<button class="ss-sheet-x" data-act="skill-close" aria-label="' + esc(t('common.close')) + '">✕</button>' +
    '</div>' +
    '<div class="ss-skill-body" id="skillBody">' +
    info +
    '<section class="ss-card">' +
    '<div class="ss-card-h"><h3 class="ss-card-title"><span class="ss-emoji">📘</span>' + esc(t('skills.instructions')) + '</h3></div>' +
    bodyHTML +
    '</section>' +
    '</div></div>'
  );
}

async function loadSkillBody(id) {
  if (SKILLS.bodies[id] != null) return SKILLS.bodies[id];
  if (SKILLS.bodyBusy[id]) return null;
  SKILLS.bodyBusy[id] = true;
  try {
    const r = await fetch('skills/b/' + encodeURIComponent(id) + '.md');
    if (!r.ok) throw new Error('http ' + r.status);
    SKILLS.bodies[id] = await r.text();
  } catch (e) {
    console.warn('[sarathi] skill body failed', id, e);
    SKILLS.bodyErr[id] = true;
  }
  SKILLS.bodyBusy[id] = false;
  return SKILLS.bodies[id] != null ? SKILLS.bodies[id] : null;
}

async function handleSkillsAction(act, id, v) {
  switch (act) {
    case 'skill-cat': {
      ui.skillCat = v || 'all';
      ui.skillLimit = 50;
      render();
      return true;
    }
    case 'skill-more': {
      ui.skillLimit = (ui.skillLimit || 50) + 60;
      refreshSkillList();
      return true;
    }
    case 'skill-open': {
      const s = skillById(id);
      if (!s) {
        toast(t('common.error'));
        return true;
      }
      ui.modal = { kind: 'skill', id };
      render();
      if (SKILLS.bodies[id] == null && !SKILLS.bodyErr[id]) {
        loadSkillBody(id).then((body) => {
          const el = document.getElementById('skillBody');
          if (ui.modal && ui.modal.kind === 'skill' && ui.modal.id === id && el) {
            const sec = el.querySelector('.ss-card:last-child');
            if (sec) {
              const holder = sec.querySelector('.ss-md, .ss-empty');
              if (holder) {
                holder.outerHTML =
                  body != null
                    ? '<div class="ss-md">' + mdToHtml(stripFrontmatter(body)) + '</div>'
                    : '<div class="ss-empty"><span class="big">⚠️</span>' + esc(t('skills.bodyErr')) + '</div>';
              }
            }
          }
        });
      }
      return true;
    }
    case 'skill-close': {
      ui.modal = null;
      render();
      return true;
    }
    case 'skill-copy-prompt': {
      const s = skillById(id);
      if (!s) return true;
      await copyText(skillPrompt(s), 'skills.copied');
      return true;
    }
    case 'skill-copy-body': {
      const s = skillById(id);
      if (!s) return true;
      let body = SKILLS.bodies[id];
      if (body == null) body = await loadSkillBody(id);
      if (body == null) {
        toast(t('skills.bodyErr'));
        return true;
      }
      await copyText(body, 'skills.copied');
      return true;
    }
    case 'skill-ask-ai': {
      const s = skillById(id);
      if (!s) return true;
      S.ai = S.ai || {};
      S.ai.draft = skillPrompt(s);
      saveState(S);
      ui.modal = null;
      route.sub = null;
      route.tab = 'ai';
      render();
      toast(t('skills.sentAi'));
      return true;
    }
  }
  return false;
}

// ---------------------------------------------------------------------------
// Inbuilt browser launcher (native WebView overlay in the standalone APK)
// ---------------------------------------------------------------------------
const BROWSER_BOOKMARKS = [
  ['🧠', 'Ollama', 'https://ollama.com'],
  ['📖', 'Ollama Docs', 'https://docs.ollama.com'],
  ['📱', 'Termux', 'https://play.google.com/store/search?q=Termux&c=apps'],
  ['📲', 'PocketPal AI', 'https://play.google.com/store/search?q=PocketPal%20AI&c=apps'],
  ['🔍', 'Google', 'https://www.google.com'],
  ['▶️', 'YouTube', 'https://www.youtube.com'],
  ['🐙', 'GitHub', 'https://github.com'],
  ['✨', 'ChatGPT', 'https://chatgpt.com'],
  ['🤖', 'Gemini', 'https://gemini.google.com'],
  ['📚', 'Wikipedia', 'https://en.wikipedia.org'],
];

function browserAvailable() {
  try {
    return !!(window.SarathiBrowser && typeof window.SarathiBrowser.open === 'function');
  } catch (e) {
    return false;
  }
}

async function openInBrowser(url) {
  const raw = String(url || '').trim();
  if (browserAvailable()) {
    try {
      window.SarathiBrowser.open(raw);
      return true;
    } catch (e) {
      /* fallback below */
    }
  }
  if (!raw) return false;
  const u = /^[a-z][a-z0-9+.-]*:/i.test(raw) ? raw : 'https://' + raw;
  try {
    const w = window.open(u, '_blank', 'noopener');
    return !!w;
  } catch (e) {
    return false;
  }
}

function browserViewHTML() {
  const isOpen = !!(ui.browserState && ui.browserState.open);
  return (
    '<div class="ss-stack">' +
      '<div class="ss-card ss-browser-hero">' +
        '<div class="ss-browser-orb">🌐</div>' +
        '<h2 class="ss-card-title" style="font-size:18px">' + esc(t('browser.heroTitle')) + '</h2>' +
        '<p class="ss-muted" style="margin:6px 0 14px">' + esc(t('browser.heroSub')) + '</p>' +
        '<div class="ss-browser-urlrow">' +
          '<input class="ss-input" data-ui="browserUrl" type="url" inputmode="url" autocapitalize="off" autocomplete="off" placeholder="https://ollama.com" value="' + esc(ui.browserUrl || '') + '" />' +
          '<button class="ss-btn" data-act="browser-go">' + esc(t('browser.go')) + '</button>' +
        '</div>' +
        '<div class="ss-row" style="margin-top:10px">' +
          '<button class="ss-btn sm tonal" data-act="browser-open" data-v="">' + esc(t('browser.start')) + '</button>' +
          (isOpen ? '<button class="ss-btn sm outline" data-act="browser-close">' + esc(t('browser.close')) + '</button>' : '') +
        '</div>' +
        (browserAvailable() ? '' : '<p class="ss-note" style="margin-top:10px">' + esc(t('browser.previewNote')) + '</p>') +
      '</div>' +
      '<div class="ss-card">' +
        '<h3 class="ss-card-title" style="margin-bottom:10px">' + esc(t('browser.bookmarks')) + '</h3>' +
        '<div class="ss-bm-grid">' +
          BROWSER_BOOKMARKS.map(([ico, name, u]) =>
            '<button class="ss-bm" data-act="browser-open" data-v="' + esc(u) + '">' +
              '<span class="ss-bm-ico">' + ico + '</span><span>' + esc(name) + '</span>' +
            '</button>'
          ).join('') +
        '</div>' +
      '</div>' +
      '<div class="ss-card ss-note">' + esc(t('browser.tip')) + '</div>' +
    '</div>'
  );
}
