'use strict';

const DEFAULTS = {
  adSkip: true,
  sponsorSkip: true,
  introSkip: false,
  outroSkip: false,
  promoSkip: false,
  reminderSkip: false,
  skipMessage: true,
  originalAudio: true,
  noSubtitles: false,
  noAutoplay: false,
  adSpeed: true,
  muteAds: true,
  monoAudio: false,
  quality: 'auto',
  reloadOnFail: true,
  keepTime: true,
  rememberPaused: true,
  pipShortcut: true,
  boost: 100,
  speed: 1,
};
const MENU_CLASS = 'ytp-tweaks-button';
const PANEL_CLASS = 'ytp-tweaks-panel';
const SKIP_SELECTOR = [
  '.ytp-skip-ad-button',
  '.ytp-ad-skip-button',
  '.ytp-ad-skip-button-modern',
  '.ytp-ad-skip-button-slot button',
  '.ytp-ad-skip-button-container button',
  'button[id^="skip-button"]',
].join(',');

let settings = { ...DEFAULTS };
let player = null;
let panel = null;

const getVideo = () => player?.querySelector('video') || document.querySelector('video');

function saveSetting(key, value) {
  settings[key] = value;
  applySettings();
  try {
    chrome.storage.local.set({ [key]: value }).catch(() => {});
  } catch {
  }
}

/* ---------- Tooltips ---------- */

function setTooltip(btn, text, key = '') {
  btn.setAttribute('data-tooltip-title', key ? `${text} (${key})` : text);
  btn.setAttribute('data-title-no-tooltip', text);
  if (key) btn.setAttribute('aria-keyshortcuts', key);
}

const bindTooltips = () => window.postMessage({ ytTweaks: 'bind-tooltips' }, '*');

/* ---------- Picture in Picture shortcut ---------- */

const pipVideo = () => [getVideo(), ...document.querySelectorAll('video')]
  .find((v) => v?.readyState && v.getClientRects().length && !v.closest('ytd-video-preview'));

async function togglePiP() {
  if (document.pictureInPictureElement) {
    await document.exitPictureInPicture().catch(() => {});
    return;
  }
  const video = pipVideo();
  if (video) await video.requestPictureInPicture().catch((e) => console.error('[yt-tweaks] pip', e));
}

document.addEventListener('keydown', (e) => {
  if (!settings.pipShortcut) return;
  if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || e.repeat || e.code !== 'KeyP') return;
  const t = e.target;
  if (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)) return;
  if (!document.pictureInPictureElement && !pipVideo()) return;
  e.preventDefault();
  togglePiP();
}, true);

/* ---------- Tweaks menu (lives in the player bar) ---------- */

function buildMenuButton() {
  const btn = document.createElement('button');
  btn.className = `ytp-button ${MENU_CLASS}`;
  btn.setAttribute('aria-label', 'Tweaks for YouTube');
  setTooltip(btn, 'Tweaks for YouTube');
  btn.setAttribute('aria-haspopup', 'true');
  btn.setAttribute('aria-expanded', 'false');
  btn.innerHTML = `
    <svg viewBox="19 18 68 68" xmlns="http://www.w3.org/2000/svg">
      <path d="M32 42Q32 22 49.2 32.3L64.8 41.7Q82 52 64.8 62.3L49.2 71.7Q32 82 32 62Z" fill="none" stroke="white" stroke-width="5.67" stroke-linejoin="round"/>
    </svg>`;
  btn.addEventListener('click', () => (isPanelOpen() ? closePanel() : openPanel()));
  return btn;
}

const PIXEL_GLYPHS = {
  0: ['.##.', '#..#', '#..#', '#..#', '.##.'],
  1: ['..#.', '.##.', '..#.', '..#.', '.###'],
  2: ['###.', '...#', '.##.', '#...', '####'],
  3: ['###.', '...#', '.##.', '...#', '###.'],
  4: ['#..#', '#..#', '####', '...#', '...#'],
  5: ['####', '#...', '###.', '...#', '###.'],
  6: ['.##.', '#...', '###.', '#..#', '.##.'],
  7: ['####', '...#', '..#.', '.#..', '.#..'],
  8: ['.##.', '#..#', '.##.', '#..#', '.##.'],
  9: ['.##.', '#..#', '.###', '...#', '.##.'],
  '.': ['.', '.', '.', '.', '#'],
  x: ['...', '#.#', '.#.', '#.#', '...'],
};

function pixelBadge(text) {
  const white = new Set();
  let x = 2;
  for (const ch of text) {
    const glyph = PIXEL_GLYPHS[ch];
    if (!glyph) continue;
    glyph.forEach((row, r) => [...row].forEach((c, i) => c === '#' && white.add(`${x + i},${2 + r}`)));
    x += glyph[0].length + 1;
  }
  const width = x + 1;
  const shadow = [...white].map((p) => p.split(',').map(Number)).map(([px, py]) => `${px},${py + 1}`)
    .filter((p) => !white.has(p));
  const path = (pixels) => [...new Set(pixels)].map((p) => { const [px, py] = p.split(','); return `M${px} ${py}h1v1h-1z`; }).join('');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} 9">`
    + `<path fill-opacity=".647" d="${path(shadow)}"/><path fill="#fff" d="${path(white)}"/></svg>`;
  return { uri: `data:image/svg+xml;base64,${btoa(svg)}`, width };
}

const ICONS = {
  adSkip: '<path d="M5 6.3v11.4a1 1 0 0 0 1.5.86l8.2-5.7a1 1 0 0 0 0-1.72L6.5 5.44A1 1 0 0 0 5 6.3ZM19 6v12"/>',
  sponsorSkip: '<path d="m12.1 3.6 8.3 8.3a2 2 0 0 1 0 2.82l-5.8 5.8a2 2 0 0 1-2.82 0l-8.3-8.3A2 2 0 0 1 3 10.8V5a2 2 0 0 1 2-2h5.7a2 2 0 0 1 1.4.6Z"/><circle cx="7.5" cy="7.5" r="1.25"/>',
  introSkip: '<path d="M5 6v12M9.5 6.3v11.4a1 1 0 0 0 1.5.86l8.2-5.7a1 1 0 0 0 0-1.72L11 5.44a1 1 0 0 0-1.5.86Z"/>',
  outroSkip: '<path d="M5 21V4h14l-3 4.75 3 4.75H5"/>',
  promoSkip: '<path d="M6 8h12l1 12H5ZM9 11V7a3 3 0 0 1 6 0v4"/>',
  reminderSkip: '<path d="M6 16v-5a6 6 0 0 1 12 0v5l1.5 2h-15ZM10 21h4"/>',
  skipMessage: '<path d="M5 4h14a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-6l-5 4v-4H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2ZM8 10.5h8"/>',
  pipShortcut: '<rect x="2" y="5" width="20" height="14" rx="1.5"/><rect x="13" y="12" width="6" height="4" fill="white" stroke="none"/>',
  ads: '<circle cx="12" cy="12" r="8.5"/><path stroke-width="1.8" d="M14.6 9.6C14.1 8.6 13.2 8.2 12 8.2c-1.5 0-2.6.6-2.6 1.8s1.1 1.7 2.6 2 2.6.8 2.6 2-1.1 1.8-2.6 1.8c-1.2 0-2.1-.4-2.6-1.4M12 6.5v1.7M12 15.8v1.7"/>',
  audio: '<path d="M9 18V5l11-2v13"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="17.5" cy="16" r="2.5"/>',
  more: '<path d="M5 12h.01M12 12h.01M19 12h.01" stroke-width="3.5"/>',
  originalAudio: '<circle cx="9" cy="8" r="3.5"/><path d="M3 20a5 5 0 0 1 5-5h2a5 5 0 0 1 5 5M16.5 5.5a3.5 3.5 0 0 1 0 5M19.5 3a7 7 0 0 1 0 10"/>',
  adSpeed: '<path d="M3 6.5v11l8-5.5ZM12 6.5v11l8-5.5Z"/>',
  muteAds: '<path fill="white" stroke="none" d="M11.48 2.14 3.91 6.68A6 6 0 0 0 1 11.83v.33a6 6 0 0 0 2.91 5.14l7.57 4.54A1 1 0 0 0 13 21V3a1 1 0 0 0-1.51-.85ZM4.94 8.4 11 4.76v14.46l-6.05-3.63A4 4 0 0 1 3 12.16v-.33a4 4 0 0 1 1.94-3.42Z"/><path d="m16.5 9 6 6M22.5 9l-6 6"/>',
  reloadOnFail: '<path d="M20 12a8 8 0 1 1-2.34-5.66M20 4v4.5h-4.5"/>',
  keepTime: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 3"/>',
  rememberPaused: '<rect x="5" y="3" width="5" height="18" rx="1.5" fill="white" stroke="none"/><rect x="14" y="3" width="5" height="18" rx="1.5" fill="white" stroke="none"/>',
  noAutoplay: '<path d="M3 6h14M3 12h8M3 18h8M15 13.5v6l5-3Z"/>',
  monoAudio: '<path d="M4 5c6 0 5 7 10 7h6M4 19c6 0 5-7 10-7M17 9l3 3-3 3"/>',
  quality: '<path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="2.5"/><circle cx="8" cy="17" r="2.5"/>',
  theme: '<circle cx="12" cy="12" r="8.5"/><path d="M12 3.5v17a8.5 8.5 0 0 0 0-17Z" fill="white"/>',
  language: '<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.3 2.4 3.5 5.2 3.5 8.5s-1.2 6.1-3.5 8.5c-2.3-2.4-3.5-5.2-3.5-8.5s1.2-6.1 3.5-8.5Z"/>',
};
const icon = (svg) => `<div class="ytp-menuitem-icon"><svg height="24" viewBox="0 0 24 24" width="24" fill="none" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${svg}</svg></div>`;
const BOOST_ICON = `<div class="ytp-menuitem-icon"><svg fill="currentColor" height="24" viewBox="0 0 24 24" width="24"><path d="M11.48 2.14 3.91 6.68A6 6 0 0 0 1 11.83v.33a6 6 0 0 0 2.91 5.14l7.57 4.54A1 1 0 0 0 13 21V3a1.00 1.00 0 0 0-1.51-.85Zm6.88 2.07a1 1 0 0 0-.00 1.41 9 9 0 0 1 0 12.72 1 1 0 0 0 1.41 1.41 11 11 0 0 0 0-15.55 1 1 0 0 0-1.41 0ZM4.94 8.40l.00-.00L11 4.76v14.46l-6.05-3.63A4 4 0 0 1 3 12.16v-.33a4 4 0 0 1 1.94-3.42ZM15.53 7.05a1 1 0 0 0 0 1.41 5 5 0 0 1 0 7.07 1 1 0 0 0 1.41 1.41 6.99 6.99 0 0 0 0-9.9 1 1 0 0 0-1.41 0Z"/></svg></div>`;
const SUBTITLES_ICON = `<div class="ytp-menuitem-icon"><svg fill="white" height="24" viewBox="0 0 24 24" width="24"><path d="M21.20 3.01L21 3H3L2.79 3.01C2.30 3.06 1.84 3.29 1.51 3.65C1.18 4.02 .99 4.50 1 5V19L1.01 19.20C1.05 19.66 1.26 20.08 1.58 20.41C1.91 20.73 2.33 20.94 2.79 20.99L3 21H21L21.20 20.98C21.66 20.94 22.08 20.73 22.41 20.41C22.73 20.08 22.94 19.66 22.99 19.20L23 19V5C23.00 4.50 22.81 4.02 22.48 3.65C22.15 3.29 21.69 3.06 21.20 3.01ZM3 19V5H21V19H3ZM6.97 8.34C6.42 8.64 5.96 9.09 5.64 9.63L5.50 9.87C5.16 10.53 4.99 11.26 5 12L5.00 12.27C5.04 12.92 5.21 13.55 5.50 14.12L5.64 14.36C5.96 14.90 6.42 15.35 6.97 15.65L7.21 15.77C7.79 16.01 8.43 16.06 9.03 15.91L9.29 15.83C9.88 15.61 10.39 15.23 10.77 14.73C10.93 14.53 11.00 14.27 10.97 14.02C10.94 13.77 10.82 13.53 10.63 13.37C10.44 13.20 10.19 13.11 9.93 13.12C9.68 13.13 9.44 13.24 9.26 13.43L9.19 13.50C9.05 13.70 8.85 13.85 8.62 13.94L8.54 13.97C8.35 14.02 8.16 14.00 7.99 13.92L7.91 13.88C7.67 13.75 7.48 13.56 7.35 13.32L7.28 13.20C7.11 12.88 7.02 12.52 7.00 12.16L7 12C6.99 11.58 7.09 11.16 7.28 10.79L7.35 10.67C7.48 10.43 7.67 10.24 7.91 10.11C8.10 10.00 8.32 9.97 8.54 10.02L8.62 10.05C8.81 10.12 8.98 10.24 9.11 10.39L9.19 10.49L9.26 10.57C9.43 10.74 9.66 10.85 9.91 10.87C10.15 10.89 10.40 10.81 10.59 10.66C10.79 10.51 10.92 10.29 10.96 10.05C11.01 9.80 10.96 9.55 10.83 9.34L10.77 9.26L10.60 9.05C10.24 8.65 9.79 8.35 9.29 8.16L9.03 8.08C8.34 7.91 7.60 8.00 6.97 8.34ZM14.97 8.34C14.42 8.64 13.96 9.09 13.64 9.63L13.50 9.87C13.16 10.53 12.99 11.26 13 12L13.00 12.27C13.04 12.92 13.21 13.55 13.50 14.12L13.64 14.36C13.96 14.90 14.42 15.35 14.97 15.65L15.21 15.77C15.79 16.01 16.43 16.06 17.03 15.91L17.29 15.83C17.88 15.61 18.39 15.23 18.77 14.73C18.93 14.53 19.00 14.27 18.97 14.02C18.94 13.77 18.82 13.53 18.63 13.37C18.44 13.20 18.19 13.11 17.93 13.12C17.68 13.13 17.44 13.24 17.26 13.43L17.19 13.50C17.05 13.70 16.85 13.85 16.62 13.94L16.54 13.97C16.35 14.02 16.16 14.00 15.99 13.92L15.91 13.88C15.67 13.75 15.48 13.56 15.35 13.32L15.28 13.20C15.11 12.88 15.02 12.52 15.00 12.16L15 12C14.99 11.58 15.09 11.16 15.28 10.79L15.35 10.67C15.48 10.43 15.67 10.24 15.91 10.11C16.10 10.00 16.32 9.97 16.54 10.02L16.62 10.05C16.81 10.12 16.98 10.24 17.11 10.39L17.19 10.49L17.26 10.57C17.43 10.74 17.66 10.85 17.91 10.87C18.15 10.89 18.40 10.81 18.59 10.66C18.79 10.51 18.92 10.29 18.96 10.05C19.01 9.80 18.96 9.55 18.83 9.34L18.77 9.26L18.60 9.05C18.24 8.65 17.79 8.35 17.29 8.16L17.03 8.08C16.34 7.91 15.60 8.00 14.97 8.34Z"/></svg></div>`;
const SPEED_ICON =`<div class="ytp-menuitem-icon"><svg fill="currentColor" height="24" viewBox="0 0 24 24" width="24"><path d="M12 1c1.44 0 2.87.28 4.21.83a11 11 0 0 1 3.45 2.27l-1.81 1.05A9 9 0 0 0 3 12a9 9 0 0 0 18-.00l-.01-.44a8.99 8.99 0 0 0-.14-1.20l1.81-1.05A11.00 11.00 0 0 1 10.51 22.9 11 11 0 0 1 12 1Zm7.08 6.25-7.96 3.25a1.74 1.74 0 1 0 1.73 2.99l6.8-5.26a.57.57 0 0 0-.56-.98Z"/></svg></div>`;

const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
const roundSpeed = (v) => clamp(Math.round(v * 20) / 20, 0.1, 10);
const speedText = (v) => `${Number(v.toFixed(2))}x`;

const SLIDERS = {
  boost: {
    title: tr('boost'),
    toSlider: (v) => ((v - 100) / 500) * 1000,
    fromSlider: (s) => Math.round((100 + (s / 1000) * 500) / 10) * 10,
    step: (v, dir) => clamp(v + dir * 10, 100, 600),
    display: (v) => `${v}%`,
    label: (v) => (v > 100 ? `${v}%` : tr('off')),
    chips: [{ value: 100, note: tr('off') }, { value: 150 }, { value: 200 }, { value: 300 }],
    chipText: (v) => `${v}%`,
  },
  speed: {
    title: tr('speed'),
    toSlider: (v) => (Math.log(v / 0.1) / Math.log(100)) * 1000,
    fromSlider: (s) => roundSpeed(0.1 * 100 ** (s / 1000)),
    step: (v, dir) => roundSpeed(v + dir * ((dir > 0 ? v < 2 : v <= 2) ? 0.05 : 0.25)),
    display: (v) => `${v.toFixed(2)}x`,
    label: (v) => (v === 1 ? tr('normal') : speedText(v)),
    chips: [{ value: 0.1 }, { value: 0.5 }, { value: 1, note: tr('normal') }, { value: 5 }, { value: 10 }],
    chipText: (v) => String(v),
  },
};

/* ---------- Site theme and language ---------- */

const THEME_DARK = 0x400;
const THEME_LIGHT = 0x80000;

function readPref() {
  const raw = document.cookie.split('; ').find((c) => c.startsWith('PREF='))?.slice(5) ?? '';
  return new URLSearchParams(raw);
}

function writePref(pref) {
  document.cookie = `PREF=${pref.toString().replace(/%2C/g, ',')}; domain=.youtube.com; path=/; max-age=63072000; secure`;
  location.reload();
}

const qualityTag = (text) => ` <sup class="ytp-swatch-color-white">${text}</sup>`;

const CHOICES = {
  quality: {
    title: tr('quality'),
    width: 260,
    options: [
      ['highest', tr('highest')], ['4320', `4320p${qualityTag('8K')}`], ['2160', `2160p${qualityTag('4K')}`],
      ['1440', `1440p${qualityTag('HD')}`], ['1080', `1080p${qualityTag('HD')}`], ['720', '720p'], ['480', '480p'],
      ['360', '360p'], ['240', '240p'], ['144', '144p'], ['auto', tr('auto')],
    ],
    get: () => settings.quality,
    set(value) {
      saveSetting('quality', value);
      showView(parentView('quality'), true);
    },
  },
  theme: {
    title: tr('theme'),
    width: 260,
    options: [['auto', tr('auto')], ['light', tr('light')], ['dark', tr('dark')]],
    get() {
      const f6 = parseInt(readPref().get('f6') || '0', 16);
      if (f6 & THEME_DARK) return 'dark';
      return f6 & THEME_LIGHT ? 'light' : 'auto';
    },
    set(value) {
      const pref = readPref();
      let f6 = parseInt(pref.get('f6') || '0', 16) & ~THEME_DARK & ~THEME_LIGHT;
      if (value === 'dark') f6 |= THEME_DARK;
      if (value === 'light') f6 |= THEME_LIGHT;
      if (f6) pref.set('f6', f6.toString(16));
      else pref.delete('f6');
      writePref(pref);
    },
  },
  language: {
    title: tr('language'),
    width: 280,
    options: [
      ['en', 'English (US)'], ['en-GB', 'English (UK)'], ['pt', 'Português (Brasil)'], ['pt-PT', 'Português'],
      ['es', 'Español (España)'], ['es-419', 'Español (Latinoamérica)'], ['fr', 'Français'], ['de', 'Deutsch'],
      ['it', 'Italiano'], ['nl', 'Nederlands'], ['pl', 'Polski'], ['sv', 'Svenska'], ['da', 'Dansk'],
      ['no', 'Norsk'], ['fi', 'Suomi'], ['cs', 'Čeština'], ['hu', 'Magyar'], ['ro', 'Română'],
      ['el', 'Ελληνικά'], ['tr', 'Türkçe'], ['ru', 'Русский'], ['uk', 'Українська'], ['he', 'עברית'],
      ['ar', 'العربية'], ['hi', 'हिन्दी'], ['id', 'Indonesia'], ['vi', 'Tiếng Việt'], ['th', 'ไทย'],
      ['ja', '日本語'], ['ko', '한국어'], ['zh-CN', '中文 (简体)'], ['zh-TW', '中文 (繁體)'],
    ],
    get() {
      const hl = (readPref().get('hl') || document.documentElement.lang || 'en').toLowerCase().replace('_', '-');
      const codes = this.options.map(([code]) => code);
      return codes.find((c) => c.toLowerCase() === hl) ?? codes.find((c) => c === hl.split('-')[0]) ?? hl;
    },
    set(value) {
      const pref = readPref();
      pref.set('hl', value);
      writePref(pref);
    },
  },
};

const GROUPS = {
  ads: {
    title: tr('groupAds'),
    rows: ['adSkip', 'muteAds', 'adSpeed', 'sponsorSkip', 'promoSkip', 'reminderSkip', 'introSkip', 'outroSkip', 'skipMessage'],
  },
  audio: { title: tr('groupAudio'), rows: ['originalAudio', 'monoAudio', 'noSubtitles'] },
  more: {
    title: tr('groupMore'),
    rows: ['noAutoplay', 'keepTime', 'rememberPaused', 'pipShortcut', 'reloadOnFail', 'theme', 'language'],
  },
};

const parentView = (view) => Object.keys(GROUPS).find((g) => GROUPS[g].rows.includes(view)) ?? 'main';
const viewDepth = (view) => (view === 'main' ? 0 : 1 + viewDepth(parentView(view)));

const choiceLabel = (key) => {
  const value = CHOICES[key].get();
  return CHOICES[key].options.find(([v]) => v === value)?.[1] ?? value;
};

const choiceView = (key) => `
  <div class="ytp-panel" data-view="${key}">
    <div class="ytp-panel-header">
      <div class="ytp-panel-back-button-container">
        <button class="ytp-button ytp-panel-back-button" aria-label="${tr('back')}"></button>
      </div>
      <span class="ytp-panel-title" role="heading" aria-level="2">${CHOICES[key].title}</span>
    </div>
    <div class="ytp-panel-menu" role="menu">
      ${CHOICES[key].options.map(([value, label]) => `
        <div class="ytp-menuitem" role="menuitemradio" aria-checked="false" tabindex="0"
          data-choice="${key}" data-value="${value}">
          <div class="ytp-menuitem-label">${label}</div>
        </div>`).join('')}
    </div>
  </div>`;

const toggleRow = (key, iconHtml = icon(ICONS[key])) => `
  <div class="ytp-menuitem" role="menuitemcheckbox" aria-checked="false" tabindex="0" data-key="${key}">
    ${iconHtml}
    <div class="ytp-menuitem-label">${tr(key)}</div>
    <div class="ytp-menuitem-content"><div class="ytp-menuitem-toggle-checkbox"></div></div>
  </div>`;

const submenuRow = (key, iconHtml) => `
  <div class="ytp-menuitem" role="menuitem" aria-haspopup="true" tabindex="0" data-open="${key}">
    ${iconHtml}
    <div class="ytp-menuitem-label">${(SLIDERS[key] ?? CHOICES[key] ?? GROUPS[key]).title}</div>
    <div class="ytp-menuitem-content" data-label="${key}"></div>
  </div>`;

const groupView = (key) => `
  <div class="ytp-panel" data-view="${key}">
    <div class="ytp-panel-header">
      <div class="ytp-panel-back-button-container">
        <button class="ytp-button ytp-panel-back-button" aria-label="${tr('back')}"></button>
      </div>
      <span class="ytp-panel-title" role="heading" aria-level="2">${GROUPS[key].title}</span>
    </div>
    <div class="ytp-panel-menu" role="menu">
      ${GROUPS[key].rows.map((row) => {
        if (CHOICES[row]) return submenuRow(row, icon(ICONS[row]));
        return row === 'noSubtitles' ? toggleRow(row, SUBTITLES_ICON) : toggleRow(row);
      }).join('')}
    </div>
  </div>`;

const sliderView = (key) => {
  const s = SLIDERS[key];
  const button = (dir, sign, verb) => `
    <button class="ytp-button ytp-variable-speed-panel-button ytp-variable-speed-panel-increment-button"
      data-slider="${key}" data-dir="${dir}" aria-label="${tr(verb)}: ${s.title}"><span>${sign}</span></button>`;
  return `
    <div class="ytp-panel" data-view="${key}">
      <div class="ytp-panel-header">
        <div class="ytp-panel-back-button-container">
          <button class="ytp-button ytp-panel-back-button" aria-label="${tr('back')}"></button>
        </div>
        <span class="ytp-panel-title" role="heading" aria-level="2">${s.title}</span>
      </div>
      <div class="ytp-variable-speed-panel-content">
        <div class="ytp-speed-display-container">
          <div class="ytp-variable-speed-panel-display" aria-live="polite"><span data-display="${key}"></span></div>
        </div>
        <div class="ytp-variable-speed-panel-slider-container">
          ${button(-1, '-', 'decrease')}
          <div class="ytp-input-slider-section">
            <input class="ytp-input-slider ytp-speedslider ytp-varispeed-input-slider" type="range"
              min="0" max="1000" step="1" data-range="${key}" aria-label="${s.title}">
          </div>
          ${button(1, '+', 'increase')}
        </div>
        <div class="ytp-variable-speed-panel-chips">
          ${s.chips.map(({ value, note }) => `
            <div class="ytp-variable-speed-panel-preset-button-wrapper">
              <button class="ytp-button ytp-variable-speed-panel-preset-button ytp-variable-speed-panel-button"
                data-chip="${key}" data-value="${value}"><span>${s.chipText(value)}</span></button>
              ${note ? `<div class="ytp-variable-speed-panel-preset-button-label-text">${note}</div>` : ''}
            </div>`).join('')}
        </div>
      </div>
    </div>`;
};

const VIEW_WIDTH = { main: 360, ads: 360, audio: 360, more: 360, boost: 269, speed: 320 };

function buildPanel() {
  const el = document.createElement('div');
  el.className = `ytp-popup ytp-settings-menu ${PANEL_CLASS}`;
  el.style.display = 'none';
  el.innerHTML = `
    <div class="ytp-popup-content">
      <div class="ytp-panel" data-view="main">
        <div class="ytp-panel-menu" role="menu">
          ${submenuRow('quality', icon(ICONS.quality))}
          ${submenuRow('speed', SPEED_ICON)}
          ${submenuRow('boost', BOOST_ICON)}
          ${Object.keys(GROUPS).map((key) => submenuRow(key, icon(ICONS[key]))).join('')}
        </div>
      </div>
      ${Object.keys(GROUPS).map(groupView).join('')}
      ${sliderView('boost')}
      ${sliderView('speed')}
      ${choiceView('quality')}
      ${choiceView('theme')}
      ${choiceView('language')}
    </div>`;

  for (const type of ['click', 'dblclick', 'mousedown', 'pointerdown', 'keydown', 'wheel']) {
    el.addEventListener(type, (e) => e.stopPropagation());
  }

  el.addEventListener('click', (e) => {
    const t = e.target;
    const toggle = t.closest('[data-key]');
    if (toggle) return saveSetting(toggle.dataset.key, !settings[toggle.dataset.key]);
    const open = t.closest('[data-open]');
    if (open) return showView(open.dataset.open, true);
    if (t.closest('.ytp-panel-header')) return showView(parentView(currentView), true);
    const choice = t.closest('[data-choice]');
    if (choice) {
      const c = CHOICES[choice.dataset.choice];
      if (c.get() === choice.dataset.value) return showView(parentView(currentView), true);
      return c.set(choice.dataset.value);
    }
    const chip = t.closest('[data-chip]');
    if (chip) return saveSetting(chip.dataset.chip, Number(chip.dataset.value));
    const step = t.closest('[data-dir]');
    if (step) {
      const key = step.dataset.slider;
      return saveSetting(key, SLIDERS[key].step(settings[key], Number(step.dataset.dir)));
    }
  });

  el.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') return closePanel(true);
    if ((e.key === 'Enter' || e.key === ' ') && e.target.classList.contains('ytp-menuitem')) {
      e.preventDefault();
      e.target.click();
    }
  });

  for (const range of el.querySelectorAll('[data-range]')) {
    const key = range.dataset.range;
    range.addEventListener('input', () => saveSetting(key, SLIDERS[key].fromSlider(Number(range.value))));
  }
  return el;
}

const SLIDE = 'transform 250ms cubic-bezier(0, 0, 0.2, 1)';
let slideTimer = 0;
let currentView = 'main';

window.addEventListener('resize', () => {
  if (isPanelOpen()) showView(currentView);
});

function showView(view, animate = false) {
  let width = VIEW_WIDTH[view] ?? CHOICES[view].width;
  const panels = [...panel.querySelectorAll('.ytp-panel')];
  const shown = panels.find((p) => p.dataset.view === view);
  const old = animate ? panels.find((p) => p !== shown && p.style.display !== 'none') : null;
  clearTimeout(slideTimer);
  for (const p of panels) {
    p.style.display = p === shown || p === old ? '' : 'none';
    p.style.transition = '';
    p.style.transform = '';
  }
  panel.classList.toggle('ytp-tweaks-animating', !!old);
  shown.style.height = 'auto';
  shown.style.width = 'max-content';
  shown.style.width = `${Math.max(width, view === 'main' || GROUPS[view] ? Math.ceil(shown.getBoundingClientRect().width) : 0)}px`;
  width = parseFloat(shown.style.width);
  const ph = player?.clientHeight ?? 400;
  let cap = Math.round(0.82 * ph - 56);
  if (!player?.classList.contains('ytp-big-mode')) cap = Math.min(cap, 414);
  const height = Math.min(shown.scrollHeight, Math.max(100, cap));
  const dir = viewDepth(view) < viewDepth(currentView) ? -1 : 1;
  const opener = dir < 0 ? shown.querySelector(`[data-open="${currentView}"]`) : null;
  currentView = view;
  shown.style.height = `${height}px`;
  const scrollbar = shown.offsetWidth - shown.clientWidth;
  if (scrollbar > 0) {
    width += scrollbar;
    shown.style.width = `${width}px`;
  }
  if (old) {
    shown.style.transform = `translateX(${dir * 100}%)`;
    shown.getBoundingClientRect();
    for (const p of [shown, old]) p.style.transition = SLIDE;
    shown.style.transform = '';
    old.style.transform = `translateX(${-dir * 100}%)`;
    slideTimer = setTimeout(() => {
      old.style.display = 'none';
      for (const p of [shown, old]) {
        p.style.transition = '';
        p.style.transform = '';
      }
      panel.classList.remove('ytp-tweaks-animating');
    }, 250);
  }
  panel.style.width = `${width}px`;
  panel.style.height = `${height}px`;
  const target = opener ?? shown.querySelector('[data-choice][aria-checked="true"]');
  if (target) shown.scrollTop = target.offsetTop - (shown.clientHeight - target.offsetHeight) / 2;
  (target ?? shown.querySelector('.ytp-menuitem, [data-range]'))?.focus({ preventScroll: true });
}

let openedOn = null;

const isPanelOpen = () => !!panel && panel.style.display !== 'none' && !panel.classList.contains('ytp-tweaks-closing');

const FADE_MS = 100;
let fadeTimer = 0;

function openPanel() {
  const btn = document.querySelector(`.${MENU_CLASS}`);
  if (!btn || !player) return;
  panel ??= buildPanel();
  if (panel.parentNode !== player) player.appendChild(panel);
  clearTimeout(fadeTimer);
  panel.classList.remove('ytp-tweaks-closing');
  renderUI();
  panel.style.display = '';
  openedOn = currentVideoId();
  showView('main');
  btn.setAttribute('aria-expanded', 'true');
}

function closePanel(focusButton = false) {
  if (!isPanelOpen()) return;
  panel.classList.add('ytp-tweaks-closing');
  fadeTimer = setTimeout(() => {
    panel.style.display = 'none';
    panel.classList.remove('ytp-tweaks-closing');
  }, FADE_MS);
  player?.dispatchEvent(new MouseEvent('mousemove', { bubbles: true }));
  const btn = document.querySelector(`.${MENU_CLASS}`);
  btn?.setAttribute('aria-expanded', 'false');
  if (focusButton) btn?.focus();
}

let swallowClick = false;

const onBarePage = (e) => e.isTrusted && e.target === document.documentElement;
function isOver(el, e, slack = 0) {
  const r = el?.getBoundingClientRect();
  return !!r?.width && e.clientX >= r.left - slack && e.clientX <= r.right + slack
    && e.clientY >= r.top - slack && e.clientY <= r.bottom + slack;
}
const overMenuButton = (e) => isOver(document.querySelector(`.${MENU_CLASS}`), e, 4);

document.addEventListener('click', (e) => {
  if (!onBarePage(e) || !overMenuButton(e)) return;
  if (isPanelOpen()) closePanel();
  else openPanel();
}, true);

document.addEventListener('pointerdown', (e) => {
  swallowClick = false;
  if (!isPanelOpen()) return;
  if (panel.contains(e.target) || e.target.closest?.(`.${MENU_CLASS}`)) return;
  if (onBarePage(e) && (isOver(panel, e) || overMenuButton(e))) return;
  closePanel();
  if (player?.contains(e.target) && !e.target.closest('.ytp-chrome-bottom, .ytp-chrome-top')) {
    swallowClick = true;
    e.stopImmediatePropagation();
  }
}, true);
for (const type of ['mousedown', 'mouseup', 'pointerup', 'click', 'dblclick']) {
  document.addEventListener(type, (e) => {
    if (!swallowClick) return;
    e.stopImmediatePropagation();
    e.preventDefault();
  }, true);
}
document.addEventListener('fullscreenchange', () => closePanel());

function renderUI() {
  const { boost } = settings;
  const badge = document.querySelector('.ytp-tweaks-badge');
  if (badge) {
    const on = boost > 100;
    badge.hidden = !on;
    if (on) {
      const { uri, width } = pixelBadge(`${boost / 100}x`);
      badge.style.backgroundImage = `url("${uri}")`;
      badge.style.width = `${width}px`;
    }
  }
  if (!panel) return;
  for (const [key, s] of Object.entries(SLIDERS)) {
    const v = settings[key];
    panel.querySelector(`[data-label="${key}"]`).textContent = s.label(v);
    panel.querySelector(`[data-display="${key}"]`).textContent = s.display(v);
    const range = panel.querySelector(`[data-range="${key}"]`);
    const pos = s.toSlider(v);
    range.value = pos;
    range.setAttribute('aria-valuetext', s.display(v));
    range.style.setProperty('--yt-slider-shape-gradient-percent', `${pos / 10}%`);
  }
  for (const key of Object.keys(CHOICES)) {
    const value = CHOICES[key].get();
    panel.querySelector(`[data-label="${key}"]`).innerHTML = choiceLabel(key);
    for (const row of panel.querySelectorAll(`[data-choice="${key}"]`)) {
      row.setAttribute('aria-checked', String(row.dataset.value === value));
    }
  }
  for (const row of panel.querySelectorAll('[data-key]')) {
    row.setAttribute('aria-checked', String(!!settings[row.dataset.key]));
  }
}

function injectButtons() {
  const left = document.querySelector('.ytp-right-controls-left');
  const controls = left || document.querySelector('.ytp-right-controls');
  if (!controls) return;
  let menu = controls.querySelector(`.${MENU_CLASS}`);
  if (!menu) {
    const ref = left ? left.children[2] : controls.firstElementChild;
    menu = buildMenuButton();
    controls.insertBefore(menu, ref || null);
    renderUI();
    bindTooltips();
  }
  const mute = player?.querySelector('.ytp-mute-button');
  if (mute && !mute.querySelector('.ytp-tweaks-badge')) {
    const badge = document.createElement('span');
    badge.className = 'ytp-tweaks-badge';
    badge.hidden = true;
    mute.appendChild(badge);
    renderUI();
  }
  const pip = player?.querySelector('.ytp-pip-button');
  if (!pip) return;
  if (menu.nextElementSibling !== pip) menu.after(pip);
  const title = pip.getAttribute('data-tooltip-title');
  const plain = title?.replace(/ \(p\)$/, '');
  const wanted = plain && settings.pipShortcut ? `${plain} (p)` : plain;
  if (wanted !== title && title) pip.setAttribute('data-tooltip-title', wanted);
  if (!settings.pipShortcut) pip.removeAttribute('aria-keyshortcuts');
  else if (pip.getAttribute('aria-keyshortcuts') !== 'p') pip.setAttribute('aria-keyshortcuts', 'p');
}

/* ---------- Volume booster ---------- */

let audioCtx = null;
let gainNode = null;
let limiter = null;
let limiting = null;
const hooked = new WeakSet();

function resumeAudio() {
  if (audioCtx?.state === 'suspended') audioCtx.resume().catch(() => {});
}

function applyMono() {
  if (!gainNode) return;
  gainNode.channelCount = settings.monoAudio ? 1 : 2;
  gainNode.channelCountMode = settings.monoAudio ? 'explicit' : 'max';
  gainNode.channelInterpretation = 'speakers';
}

function applyLimiter() {
  if (!gainNode) return;
  const on = settings.boost > 100;
  if (on === limiting) return;
  limiting = on;
  gainNode.disconnect();
  gainNode.connect(on ? limiter : audioCtx.destination);
}

function applyBoost(video = getVideo()) {
  const gain = settings.boost / 100;
  if (gainNode) gainNode.gain.value = gain;
  applyMono();
  applyLimiter();
  if (!video || hooked.has(video) || (gain === 1 && !settings.monoAudio)) return resumeAudio();
  if (!navigator.userActivation?.hasBeenActive) return;
  if (!audioCtx) {
    audioCtx = new AudioContext();
    gainNode = audioCtx.createGain();
    gainNode.gain.value = gain;
    limiter = new DynamicsCompressorNode(audioCtx, { threshold: -3, knee: 0, ratio: 20, attack: 0.001, release: 0.1 });
    limiter.connect(audioCtx.destination);
    applyMono();
    applyLimiter();
  }
  try {
    audioCtx.createMediaElementSource(video).connect(gainNode);
    hooked.add(video);
  } catch (e) {
    console.warn('[yt-tweaks] boost', e);
  }
  resumeAudio();
}

for (const type of ['pointerdown', 'keydown']) {
  document.addEventListener(type, () => applyBoost(), true);
}
document.addEventListener('play', (e) => {
  if (e.target instanceof HTMLVideoElement) applyBoost(e.target);
}, true);

/* ---------- Advanced playback speed ---------- */

let settingRate = false;

const targetSpeed = () => (settings.adSpeed && adShowing() ? 2 : settings.speed);

function applySpeed(video = getVideo()) {
  const rate = targetSpeed();
  if (!video || Math.abs(video.playbackRate - rate) < 0.001) return;
  settingRate = true;
  video.playbackRate = rate;
}

document.addEventListener('ratechange', (e) => {
  const video = e.target;
  if (!(video instanceof HTMLVideoElement)) return;
  if (settingRate) {
    settingRate = false;
    return;
  }
  if (video.currentTime > 1 && !adShowing()) saveSetting('speed', roundSpeed(video.playbackRate));
  else applySpeed(video);
}, true);

for (const type of ['loadedmetadata', 'playing']) {
  document.addEventListener(type, (e) => {
    if (e.target instanceof HTMLVideoElement) applySpeed(e.target);
  }, true);
}

/* ---------- Mute ads ---------- */

let mutedByUs = false;

function muteAds(video = getVideo()) {
  if (!video) return;
  if (settings.muteAds && adShowing()) {
    if (!video.muted) {
      video.muted = true;
      mutedByUs = true;
    }
  } else if (mutedByUs) {
    video.muted = false;
    mutedByUs = false;
  }
}

/* ---------- Ad auto-skipper ---------- */

const SKIP_EVERY_MS = 50;
let skipTimer = 0;

const adShowing = () => !!player?.classList.contains('ad-showing');

function findSkipButton() {
  for (const btn of player.querySelectorAll(SKIP_SELECTOR)) {
    if (btn.getClientRects().length) return btn;
  }
  return null;
}

let lastSkipRequest = 0;

function requestSkip() {
  if (!findSkipButton()) return;
  const now = performance.now();
  if (now - lastSkipRequest < SKIP_EVERY_MS - 5) return;
  lastSkipRequest = now;
  window.postMessage({ ytTweaks: 'skip-ad' }, '*');
}

function skipTick() {
  if (!settings.adSkip || !adShowing()) return stopSkipping();
  requestSkip();
}

function stopSkipping() {
  clearInterval(skipTimer);
  skipTimer = 0;
}

function skipAd() {
  if (!settings.adSkip || !adShowing()) return stopSkipping();
  if (!skipTimer) skipTimer = setInterval(skipTick, SKIP_EVERY_MS);
  requestSkip();
}

/* ---------- Sponsor auto-skipper ---------- */

let sponsor = { videoId: null, segments: [] };
let undone = new Set();

const SKIP_CATEGORIES = {
  sponsorSkip: 'sponsor',
  promoSkip: 'selfpromo',
  reminderSkip: 'interaction',
  introSkip: 'intro',
  outroSkip: 'outro',
};
const skippedCategories = () => Object.keys(SKIP_CATEGORIES).filter((k) => settings[k]).map((k) => SKIP_CATEGORIES[k]);

const currentVideoId = () => (location.pathname === '/watch' ? new URLSearchParams(location.search).get('v') : null);

async function sha256Hex(text) {
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

const SPONSOR_RETRY_MS = [2000, 10000];

async function loadSponsorSegments(attempt = 0) {
  const videoId = currentVideoId();
  if (!skippedCategories().length || !videoId || (!attempt && sponsor.videoId === videoId)) return;
  if (sponsor.videoId !== videoId) undone = new Set();
  sponsor = { videoId, segments: [] };
  try {
    const prefix = (await sha256Hex(videoId)).slice(0, 4);
    const list = await chrome.runtime.sendMessage({ ytTweaks: 'sponsor-segments', prefix });
    if (!Array.isArray(list)) {
      if (attempt < SPONSOR_RETRY_MS.length) {
        setTimeout(() => {
          if (currentVideoId() === videoId) loadSponsorSegments(attempt + 1);
        }, SPONSOR_RETRY_MS[attempt]);
      }
      return;
    }
    const match = list.find((v) => v.videoID === videoId);
    if (match && sponsor.videoId === videoId) sponsor.segments = match.segments;
  } catch {
  }
}

function skipSponsor(video) {
  if (!sponsor.segments.length || adShowing() || sponsor.videoId !== currentVideoId()) return;
  const t = video.currentTime;
  const categories = skippedCategories();
  const endOf = (s) => Math.min(s.segment[1], video.duration || s.segment[1]);
  const seg = sponsor.segments.find((s) => categories.includes(s.category) && !undone.has(s)
    && t >= s.segment[0] && t < endOf(s) - 0.2);
  if (!seg) return;
  const end = endOf(seg);
  video.currentTime = end;
  if (settings.skipMessage) showSkipMessage(video, seg, end);
}

const MESSAGE_SECONDS = 5;
const MESSAGE_WAIT_MS = 8000;
let message = null;
let messageTimer = 0;

function showSkipMessage(video, seg, end) {
  const chained = message && message.videoId === sponsor.videoId && Math.abs(seg.segment[0] - message.end) < 1;
  const key = Object.keys(SKIP_CATEGORIES).find((k) => SKIP_CATEGORIES[k] === seg.category);
  removeUndo();
  const own = !!document.fullscreenElement;
  message = {
    own,
    video,
    videoId: sponsor.videoId,
    start: chained ? message.start : seg.segment[0],
    end,
    text: tr(`${key}ped`),
    until: Date.now() + (own ? MESSAGE_SECONDS * 1000 : MESSAGE_WAIT_MS),
    shown: false,
  };
  if (own) showOwnBox(message.text);
  else window.postMessage({ ytTweaks: 'show-message', text: message.text, seconds: MESSAGE_SECONDS }, '*');
  clearInterval(messageTimer);
  messageTimer = setInterval(tendMessage, 50);
}

const removeUndo = () => {
  for (const el of document.querySelectorAll('.ytp-tweaks-message, .ytp-tweaks-undo')) el.remove();
};

function showOwnBox(text) {
  const box = document.createElement('div');
  box.className = 'ytp-tweaks-message';
  box.setAttribute('role', 'status');
  const label = document.createElement('span');
  label.textContent = text;
  box.append(label, buildUndo());
  const root = document.fullscreenElement;
  (root === document.documentElement ? document.body : root).append(box);
}

function hideMessage() {
  clearInterval(messageTimer);
  removeUndo();
  if (message?.shown) window.postMessage({ ytTweaks: 'hide-message' }, '*');
  message = null;
}

function tendMessage() {
  if (currentVideoId() !== message.videoId) return hideMessage();
  if (message.own) {
    if (Date.now() > message.until) hideMessage();
    return;
  }
  const box = document.querySelector('snackbar-container .ytSnackbarContainerOpened');
  const ours = box?.querySelector('.snackbarViewModelTitle')?.textContent.trim() === message.text;
  if (ours) {
    message.shown = true;
    if (!box.querySelector('.ytp-tweaks-undo')) box.querySelector('.snackbarViewModelEngagementBarWrapper')?.append(buildUndo());
  } else if (message.shown || Date.now() > message.until) {
    clearInterval(messageTimer);
    removeUndo();
    message = null;
  }
}

function buildUndo() {
  const wrap = document.createElement('div');
  wrap.className = 'snackbarViewModelButtonClassWrapper ytp-tweaks-undo';
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.textContent = tr('undo');
  for (const type of ['pointerdown', 'mousedown', 'touchstart', 'keydown', 'keyup']) {
    btn.addEventListener(type, (e) => e.stopPropagation());
  }
  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    undoSkip();
  });
  wrap.append(btn);
  return wrap;
}

function undoSkip() {
  if (!message) return;
  const { video, start, end } = message;
  for (const s of sponsor.segments) {
    if (s.segment[0] < end && s.segment[1] > start) undone.add(s);
  }
  const ended = video.ended;
  video.currentTime = start;
  if (ended) video.play().catch(() => {});
  hideMessage();
}

document.addEventListener('timeupdate', (e) => {
  if (e.target instanceof HTMLVideoElement) skipSponsor(e.target);
}, true);

/* ---------- Original audio track ---------- */

function originalAudio() {
  if (settings.originalAudio && !adShowing()) window.postMessage({ ytTweaks: 'original-audio' }, '*');
}

for (const type of ['loadedmetadata', 'playing']) {
  document.addEventListener(type, (e) => {
    if (e.target instanceof HTMLVideoElement) originalAudio();
  }, true);
}

/* ---------- Keep duration on reload ---------- */

const keepTime = () => window.postMessage({ ytTweaks: 'keep-time', on: !!settings.keepTime }, '*');

/* ---------- Force no subtitles / no autoplay, Remember paused state, Default quality ---------- */

const pageSettings = () => {
  window.postMessage({ ytTweaks: 'no-subtitles', on: !!settings.noSubtitles }, '*');
  window.postMessage({ ytTweaks: 'no-autoplay', on: !!settings.noAutoplay }, '*');
  window.postMessage({ ytTweaks: 'remember-paused', on: !!settings.rememberPaused }, '*');
  window.postMessage({ ytTweaks: 'quality', value: settings.quality }, '*');
};

/* ---------- Reload when fail ---------- */

const AUTO_RELOAD_KEY = 'ytTweaksAutoReload';

function checkLoaded() {
  try {
    if (document.documentElement.dataset.ytTweaks === 'ready') return sessionStorage.removeItem(AUTO_RELOAD_KEY);
    if (!settings.reloadOnFail || sessionStorage.getItem(AUTO_RELOAD_KEY)) return;
    sessionStorage.setItem(AUTO_RELOAD_KEY, '1');
  } catch {
    return;
  }
  location.reload();
}

chrome.runtime.onMessage.addListener((msg, _sender, reply) => {
  if (msg?.ytTweaks === 'ping') reply(true);
});

/* ---------- Wiring ---------- */

function applySettings() {
  injectButtons();
  renderUI();
  applyBoost();
  applySpeed();
  muteAds();
  skipAd();
  loadSponsorSegments();
  originalAudio();
  keepTime();
  pageSettings();
}

const playerObserver = new MutationObserver(() => {
  injectButtons();
  skipAd();
  applySpeed();
  muteAds();
  if (isPanelOpen() && player.classList.contains('ytp-autohide')) player.classList.remove('ytp-autohide');
});

function attachPlayer() {
  const p = document.getElementById('movie_player');
  if (!p) return false;
  if (p !== player) {
    player = p;
    playerObserver.disconnect();
    playerObserver.observe(player, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['class', 'style', 'data-tooltip-title'],
    });
    applySettings();
  }
  return true;
}

const pageObserver = new MutationObserver(() => {
  if (attachPlayer()) pageObserver.disconnect();
});

function findPlayer() {
  if (!attachPlayer()) pageObserver.observe(document.documentElement, { childList: true, subtree: true });
}

document.addEventListener('yt-navigate-finish', () => {
  if (currentVideoId() !== openedOn) closePanel();
  if (message && currentVideoId() !== message.videoId) hideMessage();
  findPlayer();
  injectButtons();
  loadSponsorSegments();
});

chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== 'local') return;
  for (const [key, { newValue }] of Object.entries(changes)) {
    if (key in DEFAULTS) settings[key] = newValue ?? DEFAULTS[key];
  }
  applySettings();
});

chrome.storage.local.get(DEFAULTS).then((stored) => {
  settings = { ...DEFAULTS, ...stored };
  checkLoaded();
  keepTime();
  pageSettings();
  findPlayer();
});
