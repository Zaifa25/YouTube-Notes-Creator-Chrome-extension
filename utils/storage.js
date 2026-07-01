/**
 * storage.js
 * -----------------------------------------------------------------------
 * Wrapper around chrome.storage.local for all note-related data.
 *
 * Data shape stored under the "notesData" key:
 * {
 *   "<videoId>": {
 *     title: "Video Title",
 *     url: "https://youtube.com/watch?v=xxxx",
 *     notes: [
 *       {
 *         id: "uuid",
 *         timestamp: "03:25",
 *         seconds: 205,
 *         text: "Note text",
 *         createdAt: "ISO date string",
 *         updatedAt: "ISO date string" (optional)
 *       }
 *     ]
 *   }
 * }
 * -----------------------------------------------------------------------
 */

const STORAGE_KEY = "notesData";
const SETTINGS_KEY = "settings";

/** Generate a reasonably unique ID without external libraries. */
function generateId() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

/** Read the entire notes object from storage. */
async function getAllNotesData() {
  const result = await chrome.storage.local.get(STORAGE_KEY);
  return result[STORAGE_KEY] || {};
}

/** Persist the entire notes object back to storage. */
async function saveAllNotesData(data) {
  await chrome.storage.local.set({ [STORAGE_KEY]: data });
}

/** Get notes (and metadata) for a single video ID. */
async function getVideoNotes(videoId) {
  const all = await getAllNotesData();
  return all[videoId] || { title: "", url: "", notes: [] };
}

/**
 * Add a new note for a given video, creating the video entry if it
 * doesn't exist yet.
 */
async function addNote(videoId, videoTitle, videoUrl, noteText, timestampLabel, seconds) {
  const all = await getAllNotesData();

  if (!all[videoId]) {
    all[videoId] = { title: videoTitle, url: videoUrl, notes: [] };
  }

  const newNote = {
    id: generateId(),
    timestamp: timestampLabel,
    seconds,
    text: noteText,
    createdAt: new Date().toISOString()
  };

  all[videoId].notes.unshift(newNote); // newest first
  all[videoId].title = videoTitle; // keep title fresh
  all[videoId].url = videoUrl;

  await saveAllNotesData(all);
  return newNote;
}

/** Update the text of an existing note. */
async function updateNote(videoId, noteId, newText) {
  const all = await getAllNotesData();
  const videoEntry = all[videoId];
  if (!videoEntry) return null;

  const note = videoEntry.notes.find((n) => n.id === noteId);
  if (!note) return null;

  note.text = newText;
  note.updatedAt = new Date().toISOString();

  await saveAllNotesData(all);
  return note;
}

/** Delete a note by ID. */
async function deleteNote(videoId, noteId) {
  const all = await getAllNotesData();
  const videoEntry = all[videoId];
  if (!videoEntry) return false;

  const before = videoEntry.notes.length;
  videoEntry.notes = videoEntry.notes.filter((n) => n.id !== noteId);

  await saveAllNotesData(all);
  return videoEntry.notes.length < before;
}

/**
 * Merge an imported notes object into existing storage, skipping notes
 * that already exist (matched by id) to avoid duplicates.
 */
async function importNotesData(importedData) {
  const all = await getAllNotesData();

  for (const videoId of Object.keys(importedData)) {
    const incoming = importedData[videoId];
    if (!all[videoId]) {
      all[videoId] = { title: incoming.title, url: incoming.url, notes: [] };
    }

    const existingIds = new Set(all[videoId].notes.map((n) => n.id));

    incoming.notes.forEach((note) => {
      if (!existingIds.has(note.id)) {
        all[videoId].notes.push(note);
      }
    });

    // Keep newest-first ordering after merge
    all[videoId].notes.sort(
      (a, b) => new Date(b.createdAt) - new Date(a.createdAt)
    );
  }

  await saveAllNotesData(all);
  return all;
}

/** Get/save the user's theme preference. */
async function getSettings() {
  const result = await chrome.storage.local.get(SETTINGS_KEY);
  return result[SETTINGS_KEY] || { theme: "light" };
}

async function saveSettings(settings) {
  await chrome.storage.local.set({ [SETTINGS_KEY]: settings });
}

// Expose functions globally for popup.js (classic script, no modules)
window.NotesStorage = {
  getAllNotesData,
  getVideoNotes,
  addNote,
  updateNote,
  deleteNote,
  importNotesData,
  getSettings,
  saveSettings,
  generateId
};
