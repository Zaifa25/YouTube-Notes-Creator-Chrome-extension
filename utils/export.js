/**
 * export.js
 * -----------------------------------------------------------------------
 * Handles generating downloadable files (TXT, JSON, Markdown) from a
 * video's notes, and parsing imported JSON files.
 * -----------------------------------------------------------------------
 */

/** Trigger a browser download for the given text content. */
function downloadFile(filename, content, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);

  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);

  URL.revokeObjectURL(url);
}

/** Build a safe filename fragment from a video title. */
function sanitizeFilename(title) {
  return (title || "youtube-notes").replace(/[^\w\- ]+/g, "").trim().slice(0, 60) || "youtube-notes";
}

/** Export notes for a video as plain text. */
function exportAsTxt(videoData) {
  const { title, url, notes } = videoData;
  let content = `Video Title: ${title}\nVideo URL: ${url}\nExported: ${new Date().toLocaleString()}\n`;
  content += "=".repeat(50) + "\n\n";

  notes.forEach((note) => {
    content += `[${note.timestamp}] (${new Date(note.createdAt).toLocaleString()})\n${note.text}\n\n`;
  });

  downloadFile(`${sanitizeFilename(title)}.txt`, content, "text/plain");
}

/** Export notes for a video as JSON (re-importable). */
function exportAsJson(videoId, videoData) {
  const payload = { [videoId]: videoData };
  const content = JSON.stringify(payload, null, 2);
  downloadFile(`${sanitizeFilename(videoData.title)}.json`, content, "application/json");
}

/** Export notes for a video as Markdown. */
function exportAsMarkdown(videoData) {
  const { title, url, notes } = videoData;
  let content = `# ${title}\n\n`;
  content += `**Video URL:** [${url}](${url})\n\n`;
  content += `**Exported:** ${new Date().toLocaleString()}\n\n---\n\n`;

  notes.forEach((note) => {
    content += `### ⏱ ${note.timestamp}\n`;
    content += `*${new Date(note.createdAt).toLocaleString()}*\n\n`;
    content += `${note.text}\n\n---\n\n`;
  });

  downloadFile(`${sanitizeFilename(title)}.md`, content, "text/markdown");
}

/** Read an uploaded JSON file and parse it into a notes data object. */
function parseImportedJsonFile(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onload = (event) => {
      try {
        const data = JSON.parse(event.target.result);
        resolve(data);
      } catch (err) {
        reject(new Error("Invalid JSON file. Please select a valid exported notes file."));
      }
    };

    reader.onerror = () => reject(new Error("Failed to read the file."));
    reader.readAsText(file);
  });
}

// Expose functions globally for popup.js
window.NotesExport = {
  exportAsTxt,
  exportAsJson,
  exportAsMarkdown,
  parseImportedJsonFile
};
