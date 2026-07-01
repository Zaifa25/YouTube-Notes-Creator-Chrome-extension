/**
 * content.js
 * -----------------------------------------------------------------------
 * Injected into every YouTube page. Responsible for:
 *  - Reading video metadata (title, id, current time, duration)
 *  - Seeking the YouTube player to a specific timestamp
 *  - Responding to messages from the popup via chrome.runtime
 * -----------------------------------------------------------------------
 */

// Utility: extract the YouTube video ID from the current URL
function getVideoIdFromUrl() {
  const url = new URL(window.location.href);
  return url.searchParams.get("v");
}

// Utility: grab the <video> element currently playing on the page
function getVideoElement() {
  return document.querySelector("video.html5-main-video") || document.querySelector("video");
}

// Utility: grab the video title from the watch page
function getVideoTitle() {
  const titleEl =
    document.querySelector("h1.ytd-watch-metadata yt-formatted-string") ||
    document.querySelector("h1.title") ||
    document.querySelector("meta[name='title']");

  if (titleEl) {
    return titleEl.textContent ? titleEl.textContent.trim() : titleEl.getAttribute("content");
  }
  return document.title.replace(" - YouTube", "").trim();
}

// Build a response payload describing the current video state
function buildVideoInfo() {
  const videoId = getVideoIdFromUrl();
  const video = getVideoElement();

  if (!videoId || !video) {
    return { onYouTube: true, videoLoaded: false };
  }

  return {
    onYouTube: true,
    videoLoaded: true,
    videoId,
    title: getVideoTitle(),
    url: `https://www.youtube.com/watch?v=${videoId}`,
    thumbnail: `https://img.youtube.com/vi/${videoId}/mqdefault.jpg`,
    currentTime: video.currentTime,
    duration: video.duration
  };
}

// Seek the player to a specific number of seconds and play if paused
function seekTo(seconds) {
  const video = getVideoElement();
  if (!video) return false;
  video.currentTime = seconds;
  return true;
}

// Listen for messages coming from the popup
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  try {
    switch (message.type) {
      case "GET_VIDEO_INFO":
        sendResponse(buildVideoInfo());
        break;

      case "SEEK_TO_TIME":
        sendResponse({ success: seekTo(message.seconds) });
        break;

      default:
        sendResponse({ error: "Unknown message type" });
    }
  } catch (err) {
    sendResponse({ error: err.message });
  }

  // Return true to indicate we may respond asynchronously (not needed here,
  // but kept for safety/future-proofing).
  return true;
});
