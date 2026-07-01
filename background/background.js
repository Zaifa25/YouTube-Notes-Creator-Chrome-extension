/**
 * background.js
 * -----------------------------------------------------------------------
 * Service worker for the YouTube Notes extension.
 * Currently handles install-time setup (default settings) and acts as a
 * lightweight message relay if ever needed between popup and content
 * script in more complex scenarios.
 * -----------------------------------------------------------------------
 */

// Set sensible defaults the first time the extension is installed
chrome.runtime.onInstalled.addListener(async (details) => {
  if (details.reason === "install") {
    const defaults = {
      theme: "light"
    };

    const existing = await chrome.storage.local.get("settings");
    if (!existing.settings) {
      await chrome.storage.local.set({ settings: defaults });
    }
  }
});

// Optional relay: allows future features (e.g. context menus) to forward
// messages between parts of the extension without duplicating logic.
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === "PING") {
    sendResponse({ ok: true });
  }
  return true;
});
