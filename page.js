'use strict';

(() => {
  document.documentElement?.setAttribute('data-yt-tweaks', document.getElementById('movie_player') ? 'late' : 'ready');

  const SKIP_SELECTOR = [
    '.ytp-skip-ad-button',
    '.ytp-ad-skip-button',
    '.ytp-ad-skip-button-modern',
    '.ytp-ad-skip-button-slot button',
    '.ytp-ad-skip-button-container button',
    'button[id^="skip-button"]',
  ].join(',');

  let showYouTubeTooltip = null;
  let lastMouseover = null;

  const clickListeners = new WeakMap();

  const addEventListener = EventTarget.prototype.addEventListener;
  EventTarget.prototype.addEventListener = function (type, listener, options) {
    if (typeof listener === 'function' && this instanceof Element) {
      if (type === 'click') {
        let list = clickListeners.get(this);
        if (!list) clickListeners.set(this, (list = []));
        list.push(listener);
      } else if (!showYouTubeTooltip && this.classList.contains('ytp-button')) {
        if (type === 'mouseover') {
          lastMouseover = { el: this, listener };
        } else if (type === 'focus' && lastMouseover?.el === this && lastMouseover.listener === listener) {
          showYouTubeTooltip = listener;
          lastMouseover = null;
          bindTooltips();
        }
      }
    }
    return addEventListener.call(this, type, listener, options);
  };

  function bindTooltips() {
    if (!showYouTubeTooltip) return;
    for (const btn of document.querySelectorAll('.ytp-tweaks-button')) {
      if (btn.dataset.yttTooltip) continue;
      btn.dataset.yttTooltip = '1';
      addEventListener.call(btn, 'mouseover', showYouTubeTooltip);
      addEventListener.call(btn, 'focus', showYouTubeTooltip);
    }
  }

  function trustedClick(target, currentTarget) {
    const event = new MouseEvent('click', { bubbles: true, cancelable: true, view: window });
    return new Proxy(event, {
      get(e, key) {
        if (key === 'isTrusted') return true;
        if (key === 'target' || key === 'srcElement') return target;
        if (key === 'currentTarget') return currentTarget;
        const value = Reflect.get(e, key, e);
        return typeof value === 'function' ? value.bind(e) : value;
      },
    });
  }

  function skipAd() {
    const player = document.getElementById('movie_player');
    if (!player?.classList.contains('ad-showing')) return;
    const btn = [...player.querySelectorAll(SKIP_SELECTOR)].find((b) => b.getClientRects().length);
    if (!btn) return;
    for (let el = btn; el && el !== player && !el.classList.contains('video-ads'); el = el.parentElement) {
      for (const listener of clickListeners.get(el) ?? []) {
        try {
          listener.call(el, trustedClick(btn, el));
        } catch (e) {
          console.debug('[yt-tweaks] skip', e);
        }
      }
    }
  }

  let audioDoneFor = null;

  const trackInfo = (track) => Object.values(track ?? {})
    .find((v) => v && typeof v === 'object' && typeof v.id === 'string' && 'isAutoDubbed' in v);
  const isOriginal = (track) => {
    const info = trackInfo(track);
    return !!info && (/\.4$/.test(info.id) || /original/i.test(info.name ?? ''));
  };

  function originalAudio() {
    const player = document.getElementById('movie_player');
    if (!player?.getAvailableAudioTracks || player.classList.contains('ad-showing')) return;
    const videoId = player.getVideoData?.()?.video_id;
    if (!videoId || videoId === audioDoneFor) return;
    const tracks = player.getAvailableAudioTracks();
    if (!tracks.length) return;
    audioDoneFor = videoId;
    const original = tracks.find(isOriginal);
    if (original && !isOriginal(player.getAudioTrack?.())) player.setAudioTrack(original);
  }

  const RESUME_KEY = 'ytTweaksResume';
  const params = () => new URLSearchParams(location.search);
  const startVideoId = location.pathname === '/watch' ? params().get('v') : null;
  let keepTime = null;
  let resumeChecked = !startVideoId;

  const readResume = () => {
    try {
      return JSON.parse(sessionStorage.getItem(RESUME_KEY));
    } catch {
      return null;
    }
  };
  const writeResume = (value) => {
    try {
      if (value) sessionStorage.setItem(RESUME_KEY, JSON.stringify(value));
      else sessionStorage.removeItem(RESUME_KEY);
    } catch {
    }
  };

  function isLive(player) {
    const data = player.getVideoData?.();
    const details = player.getPlayerResponse?.()?.videoDetails;
    return !!(data?.isLive || details?.isLive || details?.isUpcoming) || !Number.isFinite(player.getDuration());
  }

  function watching() {
    const player = document.getElementById('movie_player');
    if (location.pathname !== '/watch' || !player?.getVideoData || !player.getCurrentTime || !player.getDuration) return null;
    if (player.classList.contains('ad-showing') || player.classList.contains('ad-interrupting')) return null;
    const videoId = player.getVideoData()?.video_id;
    if (!videoId || videoId !== params().get('v')) return null;
    return { player, videoId, live: isLive(player) };
  }

  function restoreTime() {
    if (resumeChecked || keepTime === null) return;
    const w = watching();
    if (!w || !w.player.getDuration()) return;
    resumeChecked = true;
    if (!keepTime) return;
    const saved = readResume();
    if (saved && saved.videoId !== w.videoId) return writeResume(null);
    if (!saved || w.live || w.videoId !== startVideoId || params().has('t')) return;
    if (saved.time > 1 && saved.time < w.player.getDuration() - 1) w.player.seekTo(saved.time, true);
  }

  function saveTime() {
    if (!keepTime || !resumeChecked) return;
    const w = watching();
    if (!w) return;
    if (w.live) {
      if (readResume()?.videoId !== w.videoId) writeResume(null);
      return;
    }
    writeResume({ videoId: w.videoId, time: w.player.getCurrentTime() });
  }

  for (const type of ['loadedmetadata', 'playing', 'timeupdate']) {
    addEventListener.call(document, type, (e) => {
      if (!(e.target instanceof HTMLVideoElement)) return;
      restoreTime();
      if (type === 'timeupdate') saveTime();
    }, true);
  }
  addEventListener.call(document, 'ended', (e) => {
    if (e.target instanceof HTMLVideoElement && keepTime && resumeChecked && watching()) writeResume(null);
  }, true);

  const VIEWER_WINDOW_MS = 1500;
  const currentId = () => document.getElementById('movie_player')?.getVideoData?.()?.video_id ?? null;

  function forcedOff(name, isOn, turnOff) {
    const f = { on: false, wantedFor: null, input: null };
    const state = (player) => {
      try {
        return !!isOn(player);
      } catch {
        return false;
      }
    };
    f.check = (markOnly = false) => {
      const player = document.getElementById('movie_player');
      if (!f.on || !player || player.classList.contains('ad-showing')) return;
      const videoId = currentId();
      if (!videoId || videoId === f.wantedFor || !state(player)) return;
      const i = f.input;
      if (i && !i.wasOn && i.videoId === videoId && performance.now() - i.at < VIEWER_WINDOW_MS) {
        f.wantedFor = videoId;
      } else if (!markOnly) {
        try {
          turnOff(player);
        } catch (e) {
          console.debug(`[yt-tweaks] ${name}`, e);
        }
      }
    };
    f.recordInput = () => {
      const player = document.getElementById('movie_player');
      f.input = { at: performance.now(), videoId: currentId(), wasOn: !!player && state(player) };
      for (const ms of [50, 300, 1000]) setTimeout(() => f.check(true), ms);
    };
    f.set = (on) => {
      if (on && !f.on) f.wantedFor = null;
      f.on = on;
      f.check();
    };
    return f;
  }

  const noSubtitles = forcedOff('subtitles', (p) => p.isSubtitlesOn?.(), (p) => p.toggleSubtitles());
  const autonavToggle = (p) => p.querySelector('.ytp-autonav-toggle-button');
  const noAutoplay = forcedOff(
    'autoplay',
    (p) => autonavToggle(p)?.getAttribute('aria-checked') === 'true',
    (p) => autonavToggle(p)?.closest('.ytp-autonav-toggle-button-container, button')?.click(),
  );
  const forcedOffs = [noSubtitles, noAutoplay];

  for (const type of ['pointerdown', 'click', 'keydown']) {
    addEventListener.call(window, type, (e) => {
      if (!e.isTrusted || (type === 'keydown' && /^(Shift|Control|Alt|Meta)$/.test(e.key))) return;
      for (const f of forcedOffs) if (f.on) f.recordInput();
    }, true);
  }

  const QUALITY_HEIGHTS = {
    highres: 4320, hd2880: 2880, hd2160: 2160, hd1440: 1440, hd1080: 1080, hd720: 720,
    large: 480, medium: 360, small: 240, tiny: 144,
  };
  let quality = 'auto';
  let qualityDoneFor = null;

  function applyQuality() {
    const player = document.getElementById('movie_player');
    if (quality === 'auto' || !player?.setPlaybackQualityRange || player.classList.contains('ad-showing')) return;
    const videoId = currentId();
    if (!videoId || videoId === qualityDoneFor) return;
    const data = player.getAvailableQualityData?.();
    const names = Array.isArray(data) && data.length
      ? data.filter((d) => d.isPlayable !== false).map((d) => d.quality)
      : player.getAvailableQualityLevels?.() ?? [];
    const levels = [...new Set(names)].filter((q) => q in QUALITY_HEIGHTS)
      .sort((a, b) => QUALITY_HEIGHTS[b] - QUALITY_HEIGHTS[a]);
    if (!levels.length) return;
    qualityDoneFor = videoId;
    const max = quality === 'highest' ? Infinity : Number(quality);
    const pick = levels.find((q) => QUALITY_HEIGHTS[q] <= max) ?? levels[levels.length - 1];
    try {
      if (player.getPlaybackQuality?.() !== pick || player.getPreferredQuality?.() !== pick) {
        player.setPlaybackQualityRange(pick, pick);
      }
    } catch (e) {
      console.debug('[yt-tweaks] quality', e);
    }
  }

  const PAUSED_KEY = 'ytTweaksPaused';
  const PAUSED_VIDEOS_KEY = 'ytTweaksPausedVideos';
  const PAUSED_VIDEOS_MAX = 50;
  const PAUSED_VIDEO_TTL = 14 * 24 * 60 * 60 * 1000;
  let rememberPaused = null;

  const readJSON = (store, key) => {
    try {
      return JSON.parse(store.getItem(key));
    } catch {
      return null;
    }
  };
  const writeJSON = (store, key, value) => {
    try {
      if (value) store.setItem(key, JSON.stringify(value));
      else store.removeItem(key);
    } catch {
    }
  };

  function pausedVideos() {
    const list = readJSON(localStorage, PAUSED_VIDEOS_KEY);
    const now = Date.now();
    const fresh = {};
    if (list && typeof list === 'object' && !Array.isArray(list)) {
      for (const [id, at] of Object.entries(list)) if (now - at < PAUSED_VIDEO_TTL) fresh[id] = at;
    }
    return fresh;
  }
  const savePausedVideos = (list) => writeJSON(localStorage, PAUSED_VIDEOS_KEY, Object.keys(list).length ? list : null);

  function writePaused(videoId, paused) {
    const list = pausedVideos();
    if (paused) {
      if (!(videoId in list) && Object.keys(list).length >= PAUSED_VIDEOS_MAX) paused = false;
      else list[videoId] = Date.now();
    }
    if (!paused) delete list[videoId];
    savePausedVideos(list);
    writeJSON(sessionStorage, PAUSED_KEY, { videoId, paused });
  }
  function forgetAllPaused() {
    writeJSON(sessionStorage, PAUSED_KEY, null);
    writeJSON(localStorage, PAUSED_VIDEOS_KEY, null);
  }

  let holdPaused = (() => {
    if (!startVideoId) return false;
    const tab = readJSON(sessionStorage, PAUSED_KEY);
    const list = pausedVideos();
    const nav = performance.getEntriesByType?.('navigation')?.[0]?.type;
    const restored = nav === 'reload' || nav === 'back_forward';
    let hold;
    if (tab?.videoId === startVideoId) hold = !!tab.paused;
    else hold = restored && startVideoId in list;
    if (hold) list[startVideoId] = Date.now();
    else if (!restored) delete list[startVideoId];
    savePausedVideos(list);
    return hold;
  })();

  const isHeldVideo = (video) => holdPaused && rememberPaused !== false && location.pathname === '/watch'
    && params().get('v') === startVideoId && !!video.closest?.('#movie_player');

  const release = () => {
    holdPaused = false;
  };
  addEventListener.call(window, 'pointerdown', (e) => {
    if (e.isTrusted && e.target.closest?.('#movie_player')) release();
  }, true);
  addEventListener.call(window, 'keydown', (e) => {
    if (!e.isTrusted || e.ctrlKey || e.altKey || e.metaKey) return;
    const t = e.target;
    if (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)) return;
    if (e.code === 'KeyK' || e.code === 'Space' || e.key === 'MediaPlayPause' || e.key === 'MediaPlay') release();
  }, true);
  if (navigator.mediaSession?.setActionHandler) {
    const setActionHandler = navigator.mediaSession.setActionHandler.bind(navigator.mediaSession);
    navigator.mediaSession.setActionHandler = (action, handler) => setActionHandler(action,
      action === 'play' && typeof handler === 'function' ? function (...args) { release(); return handler.apply(this, args); } : handler);
  }

  const play = HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play = function () {
    if (this instanceof HTMLVideoElement && isHeldVideo(this)) {
      const id = document.getElementById('movie_player')?.getVideoData?.()?.video_id;
      if (id && id !== startVideoId) release();
      else {
        setTimeout(() => {
          const player = document.getElementById('movie_player');
          if (holdPaused && player?.classList.contains('playing-mode')) player.pauseVideo?.();
        }, 0);
        return Promise.reject(new DOMException('Kept paused by Tweaks for YouTube', 'NotAllowedError'));
      }
    }
    return play.call(this);
  };

  for (const type of ['play', 'playing', 'pause']) {
    addEventListener.call(document, type, (e) => {
      const video = e.target;
      if (!(video instanceof HTMLVideoElement)) return;
      if (isHeldVideo(video)) {
        if (!video.paused) video.pause();
        return;
      }
      if (!rememberPaused || (type === 'pause' && video.ended)) return;
      const w = watching();
      if (w && !w.live) writePaused(w.videoId, type === 'pause');
    }, true);
  }
  addEventListener.call(document, 'ended', (e) => {
    const w = e.target instanceof HTMLVideoElement && rememberPaused ? watching() : null;
    if (w) writePaused(w.videoId, false);
  }, true);

  for (const type of ['loadedmetadata', 'loadeddata', 'canplay', 'playing', 'pause', 'timeupdate']) {
    addEventListener.call(document, type, (e) => {
      if (!(e.target instanceof HTMLVideoElement)) return;
      for (const f of forcedOffs) f.check();
      applyQuality();
    }, true);
  }

  function runCommand(command) {
    try {
      document.querySelector('ytd-app')?.handleCommandWithCommandHandler?.(command);
    } catch (err) {
      console.error('[yt-tweaks] message', err);
    }
  }

  function showMessage(text, durationSeconds) {
    runCommand({ hideSnackbarCommand: {} });
    runCommand({ showSnackbarCommand: { content: { snackbarViewModel: { text: { content: text } } }, durationSeconds } });
  }

  window.addEventListener('message', (e) => {
    if (e.source !== window) return;
    if (e.data?.ytTweaks === 'show-message') showMessage(String(e.data.text), Number(e.data.seconds));
    if (e.data?.ytTweaks === 'hide-message') runCommand({ hideSnackbarCommand: {} });
    if (e.data?.ytTweaks === 'no-subtitles') noSubtitles.set(!!e.data.on);
    if (e.data?.ytTweaks === 'no-autoplay') noAutoplay.set(!!e.data.on);
    if (e.data?.ytTweaks === 'quality' && e.data.value !== quality) {
      quality = String(e.data.value);
      qualityDoneFor = null;
      applyQuality();
    }
    if (e.data?.ytTweaks === 'remember-paused') {
      rememberPaused = !!e.data.on;
      if (!rememberPaused) forgetAllPaused();
    }
    if (e.data?.ytTweaks === 'skip-ad') skipAd();
    if (e.data?.ytTweaks === 'bind-tooltips') bindTooltips();
    if (e.data?.ytTweaks === 'original-audio') originalAudio();
    if (e.data?.ytTweaks === 'keep-time') {
      keepTime = !!e.data.on;
      if (!keepTime) writeResume(null);
      restoreTime();
    }
  });
})();
