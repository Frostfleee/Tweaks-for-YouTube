<div align="center">

<img src="icons/icon128.png" width="112" alt="Tweaks for YouTube icon">

# Tweaks for YouTube

**The YouTube player, with the options it should have had.**

One button in the player bar, one menu that looks exactly like YouTube's own.

[![Chrome Web Store](https://img.shields.io/chrome-web-store/v/gkfjidljlaacpcjjhocadlkeloiepebh?style=for-the-badge&logo=googlechrome&logoColor=white&label=Chrome%20Web%20Store&color=1f1f1f)](https://chromewebstore.google.com/detail/tweaks-for-youtube/gkfjidljlaacpcjjhocadlkeloiepebh)
[![Users](https://img.shields.io/chrome-web-store/users/gkfjidljlaacpcjjhocadlkeloiepebh?style=for-the-badge&color=1f1f1f)](https://chromewebstore.google.com/detail/tweaks-for-youtube/gkfjidljlaacpcjjhocadlkeloiepebh)
[![Rating](https://img.shields.io/chrome-web-store/rating/gkfjidljlaacpcjjhocadlkeloiepebh?style=for-the-badge&color=1f1f1f)](https://chromewebstore.google.com/detail/tweaks-for-youtube/gkfjidljlaacpcjjhocadlkeloiepebh)
[![License: MIT](https://img.shields.io/badge/license-MIT-1f1f1f?style=for-the-badge)](LICENSE)

[**Install**](https://chromewebstore.google.com/detail/tweaks-for-youtube/gkfjidljlaacpcjjhocadlkeloiepebh) · [Changelog](CHANGELOG.md) · [Privacy](privacy-policy.html) · [Report a bug](../../issues/new/choose)

</div>

---

## ✨ Features

No setup and no options page. Open a video, click the button next to the settings gear, flip what you want.

### ▶️ Playback

| Option | What it does |
|---|---|
| **Volume boost** | Up to 600% for videos that are way too quiet, with a limiter that keeps loud parts from distorting. A small badge on the volume icon shows when it's on. |
| **Advanced playback speed** | Anything from 0.1x to 10x, with a slider and quick presets. YouTube's own menu stops at 2x. |
| **Default quality** | Every video starts at the quality you pick: Auto, Highest, or anything from 144p to 8K. |
| **Force no autoplay** | The next video never starts on its own. |
| **Picture-in-picture** | Press <kbd>P</kbd>. The key can be turned off. |

### ⏩ Ads and sponsors

| Option | What it does |
|---|---|
| **Ad auto-skip** | Presses Skip the instant it shows up. Unskippable ads are left alone. |
| **Mute ads** / **Double ad playback speed** | Mutes ads or plays them at 2x, then puts your volume and speed back. |
| **Sponsor auto-skip** | Jumps over sponsor segments, using the community [SponsorBlock](https://sponsor.ajay.app) database. |
| **Self-promotion**, **Subscribe reminder**, **Intro** and **Outro auto-skip** | The same for those parts, each with its own switch. Off by default. |
| **SponsorBlock notifications** | Says what was skipped, with an **Undo** button that brings that part back. |

### 🎧 Audio and subtitles

| Option | What it does |
|---|---|
| **Force original audio** | Always the creator's own voice, never an auto-dubbed track. |
| **Mono audio** | Left and right mixed into one. Great with one earbud. |
| **Force no subtitles** | Subtitles stay off, unless you turn them on yourself for a video. |

### ⏸️ Pick up where you left off

| Option | What it does |
|---|---|
| **Keep duration on reload** | Reload or restore a tab and the video comes back at the same spot. |
| **Remember paused state** | A paused video stays paused after a reload or a browser restart. |

### ⚙️ Handy extras

- Switch YouTube's **theme** (light, dark, auto) and **site language** right from the player.
- **Extension fail auto-fix**: reloads a tab once if the browser opened YouTube before the extension was ready.
- The menu speaks **30 languages**, following YouTube's own.

> [!TIP]
> Turned subtitles or autoplay on for one video? That choice sticks for that video, and the next one starts clean again.

## 📦 Install

**From the Chrome Web Store** (recommended): [Tweaks for YouTube](https://chromewebstore.google.com/detail/tweaks-for-youtube/gkfjidljlaacpcjjhocadlkeloiepebh)

**From source:**

1. Download this repository ([Code → Download ZIP](../../archive/refs/heads/main.zip)) and unzip it.
2. Open `chrome://extensions` and turn on **Developer mode**.
3. Click **Load unpacked** and pick the unzipped folder.

Works in Chrome and other Chromium browsers (Edge, Brave, Opera, Vivaldi).

## 🔒 Privacy

No accounts, no tracking, no analytics, no ads. Your settings stay on your device.

The only outside request goes to SponsorBlock, and it sends just the first 4 characters of a hash of the video ID, which matches many videos, so nobody can tell what you're watching. Turn off every SponsorBlock skip and nothing leaves your browser at all. Full details in the [privacy policy](privacy-policy.html).

## 🛠️ How it's built

Plain JavaScript, no build step, no dependencies.

| File | Role |
|---|---|
| `content.js` | The menu, settings, volume boost, mono audio, speed and ad handling |
| `page.js` | Runs in the page itself to use the player's own API: skip, captions, autoplay, quality, resume |
| `background.js` | SponsorBlock lookups and the reload-on-fail check |
| `i18n.js` | Menu text in 30 languages |

## 🙌 Credits

Sponsor segment data from [SponsorBlock](https://sponsor.ajay.app), used under [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/).

## 📄 License

[MIT](LICENSE) © Frostfleee

<sub>Tweaks for YouTube is not affiliated with, endorsed by or sponsored by YouTube or Google.</sub>
