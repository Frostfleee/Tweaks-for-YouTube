'use strict';

const YOUTUBE = 'https://www.youtube.com/';
const ANSWER_WITHIN_MS = 5000;

const reloadedKey = (tabId) => `reloaded-${tabId}`;

async function check(tabId) {
  const { reloadOnFail } = await chrome.storage.local.get({ reloadOnFail: true });
  if (!reloadOnFail) return;
  const key = reloadedKey(tabId);
  const answered = await chrome.tabs.sendMessage(tabId, { ytTweaks: 'ping' }).then(() => true, () => false);
  if (answered) return chrome.storage.session.remove(key);
  if ((await chrome.storage.session.get(key))[key]) return;
  const tab = await chrome.tabs.get(tabId).catch(() => null);
  if (!tab || tab.discarded || tab.status !== 'complete' || !tab.url?.startsWith(YOUTUBE)) return;
  await chrome.storage.session.set({ [key]: true });
  await chrome.tabs.reload(tabId);
}

const checkSoon = (tabId) => setTimeout(() => check(tabId).catch(() => {}), ANSWER_WITHIN_MS);

chrome.tabs.onUpdated.addListener((tabId, change, tab) => {
  if (change.status === 'complete' && tab.url?.startsWith(YOUTUBE)) checkSoon(tabId);
});

const SPONSOR_CATEGORIES = ['sponsor', 'selfpromo', 'interaction', 'intro', 'outro'];
const SPONSOR_API = 'https://sponsor.ajay.app/api/skipSegments/';

chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  if (msg?.ytTweaks !== 'sponsor-segments' || !/^[0-9a-f]{4}$/.test(msg.prefix ?? '')) return;
  if (!sender.tab?.url?.startsWith(YOUTUBE)) return;
  const query = `categories=${encodeURIComponent(JSON.stringify(SPONSOR_CATEGORIES))}&actionTypes=${encodeURIComponent('["skip"]')}`;
  fetch(`${SPONSOR_API}${msg.prefix}?${query}`, { signal: AbortSignal.timeout(8000) })
    .then(async (res) => {
      if (res.status === 404) return [];
      return res.ok ? res.json() : null;
    })
    .catch(() => null)
    .then(reply);
  return true;
});

chrome.tabs.onRemoved.addListener((tabId) => chrome.storage.session.remove(reloadedKey(tabId)));

chrome.runtime.onStartup.addListener(async () => {
  for (const tab of await chrome.tabs.query({ url: `${YOUTUBE}*`, status: 'complete', discarded: false })) {
    checkSoon(tab.id);
  }
});
