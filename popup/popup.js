/**
 * popup.js
 * -----------------------------------------------------------------------
 * Main controller for the YouTube Notes popup UI.
 * Wires together: video detection, live timestamp, note CRUD, search,
 * stats, export/import, dark mode, and keyboard shortcuts.
 * -----------------------------------------------------------------------
 */

// ---------------------------------------------------------------------
// State
// ---------------------------------------------------------------------
let currentVideo = null; // { videoId, title, url, thumbnail, currentTime, duration }
let allNotesForVideo = []; // notes array for currentVideo.videoId
let searchTerm = "";
let pendingDeleteId = null;
let pendingEditId = null;
let activeTabId = null;
let pollIntervalId = null;

// ---------------------------------------------------------------------
// DOM references
// ---------------------------------------------------------------------
const els = {
  notOnYoutube: document.getElementById("notOnYoutube"),
  mainContent: document.getElementById("mainContent"),
  videoThumbnail: document.getElementById("videoThumbnail"),
  videoTitle: document.getElementById("videoTitle"),
  liveTimestamp: document.getElementById("liveTimestamp"),
  captureTimestamp: document.getElementById("captureTimestamp"),
  noteText: document.getElementById("noteText"),
  noteError: document.getElementById("noteError"),
  saveNoteBtn: document.getElementById("saveNoteBtn"),
  searchInput: document.getElementById("searchInput"),
  statTotal: document.getElementById("statTotal"),
  statFirst: document.getElementById("statFirst"),
  statLast: document.getElementById("statLast"),
  statWords: document.getElementById("statWords"),
  notesList: document.getElementById("notesList"),
  noNotesMsg: document.getElementById("noNotesMsg"),
  noResultsMsg: document.getElementById("noResultsMsg"),
  importFile: document.getElementById("importFile"),
  importStatus: document.getElementById("importStatus"),
  themeToggleBtn: document.getElementById("themeToggleBtn"),
  themeIcon: document.getElementById("themeIcon"),
  editModalOverlay: document.getElementById("editModalOverlay"),
  editNoteTextarea: document.getElementById("editNoteTextarea"),
  cancelEditBtn: document.getElementById("cancelEditBtn"),
  confirmEditBtn: document.getElementById("confirmEditBtn"),
  deleteModalOverlay: document.getElementById("deleteModalOverlay"),
  cancelDeleteBtn: document.getElementById("cancelDeleteBtn"),
  confirmDeleteBtn: document.getElementById("confirmDeleteBtn"),
  toastContainer: document.getElementById("toastContainer")
};

// ---------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------

/** Convert seconds (number) to "MM:SS" or "HH:MM:SS" format. */
function formatTime(totalSeconds) {
  if (!totalSeconds || isNaN(totalSeconds)) return "00:00";
  const hrs = Math.floor(totalSeconds / 3600);
  const mins = Math.floor((totalSeconds % 3600) / 60);
  const secs = Math.floor(totalSeconds % 60);

  const pad = (n) => String(n).padStart(2, "0");

  return hrs > 0 ? `${pad(hrs)}:${pad(mins)}:${pad(secs)}` : `${pad(mins)}:${pad(secs)}`;
}

/** Show a small toast message to the user. */
function showToast(message, type = "success") {
  const toast = document.createElement("div");
  toast.className = `app-toast ${type}`;
  toast.textContent = message;
  els.toastContainer.appendChild(toast);

  setTimeout(() => {
    toast.remove();
  }, 2500);
}

/** Send a message to the active YouTube content script. */
function sendMessageToTab(message) {
  return new Promise((resolve) => {
    if (!activeTabId) {
      resolve({ error: "No active tab" });
      return;
    }
    chrome.tabs.sendMessage(activeTabId, message, (response) => {
      if (chrome.runtime.lastError) {
        resolve({ error: chrome.runtime.lastError.message });
        return;
      }
      resolve(response);
    });
  });
}

// ---------------------------------------------------------------------
// Video detection & live timestamp
// ---------------------------------------------------------------------

async function detectVideo() {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

    if (!tab || !tab.url || !tab.url.includes("youtube.com/watch")) {
      showNotOnYoutube();
      return;
    }

    activeTabId = tab.id;
    const info = await sendMessageToTab({ type: "GET_VIDEO_INFO" });

    if (!info || info.error || !info.onYouTube) {
      showNotOnYoutube();
      return;
    }

    if (!info.videoLoaded) {
      showNotOnYoutube("Video is still loading. Please wait a moment and reopen the popup.");
      return;
    }

    currentVideo = info;
    showMainContent();
    await refreshUI();
    startTimestampPolling();
  } catch (err) {
    showNotOnYoutube();
  }
}

function showNotOnYoutube(customMessage) {
  els.notOnYoutube.classList.remove("d-none");
  els.mainContent.classList.add("d-none");
  if (customMessage) {
    els.notOnYoutube.querySelector("p").textContent = customMessage;
  }
}

function showMainContent() {
  els.notOnYoutube.classList.add("d-none");
  els.mainContent.classList.remove("d-none");
  els.videoTitle.textContent = currentVideo.title;
  els.videoThumbnail.src = currentVideo.thumbnail;
  els.videoThumbnail.alt = currentVideo.title;
}

/** Poll the content script every second for the current playback time. */
function startTimestampPolling() {
  updateLiveTimestamp();
  pollIntervalId = setInterval(updateLiveTimestamp, 1000);
}

async function updateLiveTimestamp() {
  const info = await sendMessageToTab({ type: "GET_VIDEO_INFO" });
  if (!info || info.error || !info.videoLoaded) return;

  currentVideo.currentTime = info.currentTime;
  const label = formatTime(info.currentTime);
  els.liveTimestamp.textContent = label;
  els.captureTimestamp.textContent = label;
}

// ---------------------------------------------------------------------
// Notes: load / render
// ---------------------------------------------------------------------

async function refreshUI() {
  const videoData = await window.NotesStorage.getVideoNotes(currentVideo.videoId);
  allNotesForVideo = videoData.notes || [];
  renderNotesList();
  renderStats();
}

function getFilteredNotes() {
  if (!searchTerm.trim()) return allNotesForVideo;
  const term = searchTerm.toLowerCase();
  return allNotesForVideo.filter(
    (n) => n.text.toLowerCase().includes(term) || n.timestamp.includes(term)
  );
}

function renderNotesList() {
  const filtered = getFilteredNotes();
  els.notesList.innerHTML = "";

  const hasAnyNotes = allNotesForVideo.length > 0;
  const hasFilteredNotes = filtered.length > 0;

  els.noNotesMsg.classList.toggle("d-none", hasAnyNotes);
  els.noResultsMsg.classList.toggle("d-none", !(hasAnyNotes && !hasFilteredNotes));

  filtered.forEach((note) => {
    const item = document.createElement("div");
    item.className = "note-item";
    item.innerHTML = `
      <div class="note-item-header">
        <button class="note-timestamp-btn" data-seconds="${note.seconds}">
          <i class="bi bi-play-fill"></i> ${escapeHtml(note.timestamp)}
        </button>
        <div class="note-actions">
          <button data-action="edit" data-id="${note.id}" title="Edit"><i class="bi bi-pencil"></i></button>
          <button data-action="delete" data-id="${note.id}" title="Delete"><i class="bi bi-trash"></i></button>
        </div>
      </div>
      <p class="note-text">${escapeHtml(note.text)}</p>
      <span class="note-date">${new Date(note.createdAt).toLocaleString()}</span>
    `;
    els.notesList.appendChild(item);
  });
}

function renderStats() {
  const total = allNotesForVideo.length;
  els.statTotal.textContent = total;

  if (total === 0) {
    els.statFirst.textContent = "--:--";
    els.statLast.textContent = "--:--";
    els.statWords.textContent = "0";
    return;
  }

  // Notes are stored newest-first, so sort by seconds for first/last
  const sortedBySeconds = [...allNotesForVideo].sort((a, b) => a.seconds - b.seconds);
  els.statFirst.textContent = sortedBySeconds[0].timestamp;
  els.statLast.textContent = sortedBySeconds[sortedBySeconds.length - 1].timestamp;

  const totalWords = allNotesForVideo.reduce(
    (sum, n) => sum + n.text.trim().split(/\s+/).filter(Boolean).length,
    0
  );
  els.statWords.textContent = totalWords;
}

/** Basic HTML-escaping to prevent markup injection when rendering notes. */
function escapeHtml(str) {
  const div = document.createElement("div");
  div.textContent = str;
  return div.innerHTML;
}

// ---------------------------------------------------------------------
// Notes: save / edit / delete / jump
// ---------------------------------------------------------------------

async function handleSaveNote() {
  const text = els.noteText.value.trim();
  if (!text) {
    els.noteError.classList.remove("d-none");
    return;
  }
  els.noteError.classList.add("d-none");

  const seconds = currentVideo.currentTime || 0;
  const timestampLabel = formatTime(seconds);

  try {
    await window.NotesStorage.addNote(
      currentVideo.videoId,
      currentVideo.title,
      currentVideo.url,
      text,
      timestampLabel,
      seconds
    );
    els.noteText.value = "";
    await refreshUI();
    showToast("Note saved!");
  } catch (err) {
    showToast("Could not save note. Storage error.", "error");
  }
}

async function handleJumpToTimestamp(seconds) {
  const result = await sendMessageToTab({ type: "SEEK_TO_TIME", seconds });
  if (!result || result.error || !result.success) {
    showToast("Could not seek video. Try reopening the YouTube tab.", "error");
  }
}

function openEditModal(noteId) {
  const note = allNotesForVideo.find((n) => n.id === noteId);
  if (!note) return;
  pendingEditId = noteId;
  els.editNoteTextarea.value = note.text;
  els.editModalOverlay.classList.remove("d-none");
}

function closeEditModal() {
  pendingEditId = null;
  els.editModalOverlay.classList.add("d-none");
}

async function confirmEdit() {
  const newText = els.editNoteTextarea.value.trim();
  if (!newText || !pendingEditId) {
    closeEditModal();
    return;
  }
  try {
    await window.NotesStorage.updateNote(currentVideo.videoId, pendingEditId, newText);
    closeEditModal();
    await refreshUI();
    showToast("Note updated.");
  } catch (err) {
    showToast("Could not update note.", "error");
  }
}

function openDeleteModal(noteId) {
  pendingDeleteId = noteId;
  els.deleteModalOverlay.classList.remove("d-none");
}

function closeDeleteModal() {
  pendingDeleteId = null;
  els.deleteModalOverlay.classList.add("d-none");
}

async function confirmDelete() {
  if (!pendingDeleteId) {
    closeDeleteModal();
    return;
  }
  try {
    await window.NotesStorage.deleteNote(currentVideo.videoId, pendingDeleteId);
    closeDeleteModal();
    await refreshUI();
    showToast("Note deleted.");
  } catch (err) {
    showToast("Could not delete note.", "error");
  }
}

// ---------------------------------------------------------------------
// Export / Import
// ---------------------------------------------------------------------

async function handleExport(format) {
  if (!currentVideo || allNotesForVideo.length === 0) {
    showToast("No notes to export yet.", "error");
    return;
  }

  const videoData = await window.NotesStorage.getVideoNotes(currentVideo.videoId);

  switch (format) {
    case "txt":
      window.NotesExport.exportAsTxt(videoData);
      break;
    case "json":
      window.NotesExport.exportAsJson(currentVideo.videoId, videoData);
      break;
    case "md":
      window.NotesExport.exportAsMarkdown(videoData);
      break;
  }
  showToast(`Exported as ${format.toUpperCase()}.`);
}

async function handleImport(event) {
  const file = event.target.files[0];
  if (!file) return;

  try {
    const importedData = await window.NotesExport.parseImportedJsonFile(file);
    await window.NotesStorage.importNotesData(importedData);
    els.importStatus.textContent = "Notes imported successfully.";
    els.importStatus.className = "d-block mt-1 text-success";
    if (currentVideo) await refreshUI();
  } catch (err) {
    els.importStatus.textContent = err.message || "Failed to import file.";
    els.importStatus.className = "d-block mt-1 text-danger";
  } finally {
    event.target.value = "";
  }
}

// ---------------------------------------------------------------------
// Theme (dark mode)
// ---------------------------------------------------------------------

async function initTheme() {
  const settings = await window.NotesStorage.getSettings();
  applyTheme(settings.theme || "light");
}

function applyTheme(theme) {
  document.documentElement.setAttribute("data-theme", theme);
  els.themeIcon.className = theme === "dark" ? "bi bi-sun-fill" : "bi bi-moon-stars-fill";
}

async function toggleTheme() {
  const settings = await window.NotesStorage.getSettings();
  const newTheme = settings.theme === "dark" ? "light" : "dark";
  await window.NotesStorage.saveSettings({ ...settings, theme: newTheme });
  applyTheme(newTheme);
}

// ---------------------------------------------------------------------
// Event listeners
// ---------------------------------------------------------------------

els.saveNoteBtn.addEventListener("click", handleSaveNote);

els.noteText.addEventListener("keydown", (e) => {
  if (e.ctrlKey && e.key === "Enter") {
    e.preventDefault();
    handleSaveNote();
  } else if (e.key === "Escape") {
    els.noteText.value = "";
  }
});

els.searchInput.addEventListener("input", (e) => {
  searchTerm = e.target.value;
  renderNotesList();
});

els.notesList.addEventListener("click", (e) => {
  const timestampBtn = e.target.closest(".note-timestamp-btn");
  if (timestampBtn) {
    handleJumpToTimestamp(Number(timestampBtn.dataset.seconds));
    return;
  }

  const actionBtn = e.target.closest("button[data-action]");
  if (actionBtn) {
    const { action, id } = actionBtn.dataset;
    if (action === "edit") openEditModal(id);
    if (action === "delete") openDeleteModal(id);
  }
});

els.cancelEditBtn.addEventListener("click", closeEditModal);
els.confirmEditBtn.addEventListener("click", confirmEdit);
els.cancelDeleteBtn.addEventListener("click", closeDeleteModal);
els.confirmDeleteBtn.addEventListener("click", confirmDelete);

document.querySelectorAll("[data-export]").forEach((btn) => {
  btn.addEventListener("click", () => handleExport(btn.dataset.export));
});

els.importFile.addEventListener("change", handleImport);
els.themeToggleBtn.addEventListener("click", toggleTheme);

// Clean up polling when popup closes
window.addEventListener("unload", () => {
  if (pollIntervalId) clearInterval(pollIntervalId);
});

// ---------------------------------------------------------------------
// Init
// ---------------------------------------------------------------------

(async function init() {
  await initTheme();
  await detectVideo();
})();
