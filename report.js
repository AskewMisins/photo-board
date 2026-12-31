// "Report a problem". Keeps a short list of what the app did on this phone, so a bug can be described.
// Nothing is sent: the page can't connect to anything. You read the report, and you copy it, or you don't.
//
// What may be in it is a fixed list of words (STEPS) with a number at most. So there is no place where a photo,
// a file name, a title you typed or anything about a face could slip in. Error texts go through tidy() first.

const VERSION = '1.2.1';
const PAGE = 'https://github.com/AskewMisins/photo-board';
const STEPS = {
  start: 'app started',
  add: '# photos added',
  bad: 'photo could not be opened, trying again',
  gone: 'photo could not be opened',
  seek: 'face finder failed on a photo',
  ready: 'all photos ready after # s',
  pick: 'opened the picker',
  photos: 'opened Photos',
  faces: 'opened Faces',
  look: 'opened Look',
  save: 'opened Save',
  made: 'pictures made in # s',
  put: '# pictures saved',
  full: 'the phone refused to save a picture',
  back: 'back in the app',
  away: 'left the app',
  killed: 'the app stopped while it was open',
  error: 'error',
};
const WEEK = 7 * 864e5;
// Takes everything out of an error text that could say something about you: addresses, names in quotes, files, long codes.
const tidy = (t) =>
  String(t ?? '')
    .replace(/\b(?:https?|content|file|blob|data|wss?):\S*/gi, '(address)')
    .replace(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g, '(mail address)')
    .replace(/(["'`“‘„«])(?:(?!["'`”’“»]).){1,300}["'`”’“»]/g, '(text)')
    .replace(/(?:[A-Za-z]:)?(?:[\\/][^\s\\/:]+){2,}/g, '(file)')
    .replace(/\S+\.(?:jpe?g|png|heic|heif|webp|gif|mp4|mov|dng|avif)\b/gi, '(file)')
    .replace(/\b\d{1,3}(?:\.\d{1,3}){3}\b|\b(?:[0-9a-f]{0,4}:){3,}[0-9a-f]{0,4}\b/gi, '(address)')
    .replace(/[A-Za-z0-9_\-+/=]{24,}/g, '(code)')
    .replace(/\s+/g, ' ')
    .slice(0, 200);
// Where in the program it went wrong: only the function names and line numbers.
const place_ = (stack) =>
  [...String(stack ?? '').matchAll(/at (?:async )?([\w.$<>]+)?[^\n]*?:(\d+):(\d+)\)?/g)]
    .slice(0, 4)
    .map((m) => `${(m[1] || 'page').slice(0, 40)}:${m[2]}:${m[3]}`)
    .join(' < ');
const trail = {
  get() {
    try {
      const l = JSON.parse(localStorage.getItem('photoboard.trail')) || [];
      return l.filter((s) => Array.isArray(s) && s[0] > Date.now() - WEEK && STEPS[s[1]]);
    } catch {
      return [];
    }
  },
  set(l) {
    try {
      localStorage.setItem('photoboard.trail', JSON.stringify(l.slice(-60)));
    } catch {} // no room: then there is no report, the app goes on
  },
};
function step(what, n, text) {
  const l = trail.get(),
    s = [Date.now(), what];
  if (Number.isFinite(n) || text) s.push(Number.isFinite(n) ? Math.round(n) : null);
  if (text) s.push(text);
  trail.set([...l, s]);
}
let told = 0; // a mistake that repeats itself must not push everything else out of the list
function oops(e, stack) {
  if (told++ > 8) return;
  const at = place_(stack);
  step('error', NaN, tidy(e) + (at ? ` (${at})` : ''));
}
addEventListener('error', (e) => e.message && oops(e.message, e.error?.stack));
addEventListener('unhandledrejection', (e) => oops(e.reason?.message ?? e.reason, e.reason?.stack));

// "Open" is written down while photos are on the screen. Still there at the next start = the app was stopped in the middle.
const alive = (on) => {
  try {
    if (on) localStorage.setItem('photoboard.open', Date.now());
    else localStorage.removeItem('photoboard.open');
  } catch {}
};
let stopped = false;
try {
  stopped = Number(localStorage.getItem('photoboard.open')) > Date.now() - WEEK;
} catch {}
if (stopped) step('killed');
alive(false);
step('start');
document.addEventListener('visibilitychange', () => {
  const on = document.visibilityState === 'visible';
  if (P.length) step(on ? 'back' : 'away');
  alive(on && P.length > 0);
});
addEventListener('pagehide', () => alive(false));

const ago = (ms) => {
  const s = Math.max(0, Math.round(ms / 1000));
  if (s < 60) return `${s} s`;
  if (s < 3600) return `${Math.floor(s / 60)} min ${s % 60} s`;
  return s < 172800 ? `${Math.floor(s / 3600)} h ${Math.floor((s % 3600) / 60)} min` : `${Math.floor(s / 86400)} days`;
};
function report() {
  const l = trail.get(),
    now = Date.now(),
    ua = navigator.userAgent, // inside an Android app it says Version/4.0 before the real Chrome number
    web = (ua.match(/(?:Chrome|Firefox)\/\d+/) || ua.match(/Version\/\d+/))?.[0] || 'unknown';
  let phone = '';
  try {
    phone = window.Phone?.facts?.() || ''; // the Android app: phone, Android, memory, why it was closed
  } catch {}
  return [
    `Photo board ${VERSION} (${window.Phone ? 'Android app' : 'web page'})`,
    ...(phone ? phone.trim().split('\n') : [`System: ${navigator.userAgent.match(/Android|iPhone|iPad|Windows|Mac OS|Linux/)?.[0] || 'unknown'}`]),
    `Web engine: ${web}`,
    `Screen: ${innerWidth} x ${innerHeight}, ${devicePixelRatio.toFixed(1)}`,
    `Photos open now: ${P.length}`,
    '',
    'What happened, and how long ago:',
    ...(l.length
      ? l.map(
          ([t, w, n, text]) =>
            `- ${ago(now - t)}: ${STEPS[w].replace('#', n ?? '?')}${text ? `: ${text}` : ''}`,
        )
      : ['- nothing yet']),
  ].join('\n');
}
const open_ = (u) => (e) => {
  if (window.Phone?.open) {
    e.preventDefault();
    Phone.open(u); // the app can't go online itself, so your browser opens the page
  }
};
const out_ = (text, u) =>
  el('a', { href: PAGE + u, target: '_blank', rel: 'noopener noreferrer', textContent: text, onclick: open_(u) });
// The small grey lines at the bottom of the first page.
function foot() {
  const f = $('#foot');
  if (f.children.length) return;
  f.append(
    out_(`Photo board ${VERSION} · Look for a new version`, '/releases/latest'),
    el('button', { textContent: 'Report a problem', onclick: () => toReport() }),
  );
}
// Once after the app was stopped in the middle, for example because the memory was full.
function stopLine() {
  const s = $('#stop');
  s.hidden = !stopped;
  if (!stopped || s.children.length) return;
  s.append(
    'Photo board stopped last time.',
    el('button', { textContent: 'See the report', onclick: () => toReport() }),
    el('button', {
      textContent: 'Not now',
      onclick: () => {
        stopped = false;
        draw();
      },
    }),
  );
}
function toReport() {
  tab = 'report';
  stopped = false;
  draw();
}
function reportPage() {
  const text = report(),
    copy = el('button', { className: 'btn main', textContent: 'Copy' });
  copy.onclick = async () => {
    let ok = true;
    try {
      if (window.Phone?.copy) Phone.copy(text);
      else await navigator.clipboard.writeText(text);
    } catch {
      getSelection().selectAllChildren($('#rep pre'));
      ok = document.execCommand('copy');
    }
    say(ok ? 'Copied' : 'Select the text and copy it yourself');
  };
  $('#rep').replaceChildren(
    el('h2', { textContent: 'Report a problem' }),
    el('p', {}, el('b', { textContent: 'I can’t see this unless you send it to me.' }), ' Read it first, then copy it.'),
    el('pre', { textContent: text, tabIndex: 0 }),
    el('p', {
      className: 'dim',
      textContent: 'There are no photos in it, no file names, no titles you typed and nothing about faces.',
    }),
    el(
      'div',
      { className: 'acts' },
      copy,
      Object.assign(out_('Open GitHub', '/issues/new'), { className: 'btn' }),
      el('button', {
        className: 'btn',
        textContent: 'Clear',
        onclick: () => {
          trail.set([]);
          try {
            window.Phone?.forget?.();
          } catch {}
          reportPage();
        },
      }),
    ),
    el(
      'p',
      { className: 'dim' },
      'Paste it on GitHub and write what you were doing. Bug reports on GitHub are public. Found a security problem? Use the ',
      out_('private form', '/security/advisories/new'),
      ' instead. Want credit for finding it? Say so, and your name goes in the list of changes.',
    ),
    el('p', { className: 'dim', textContent: 'The list stays on this phone and forgets everything after 7 days.' }),
  );
}
