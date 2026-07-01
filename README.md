# YouTube Notes — Chrome Extension

Take timestamped notes while watching YouTube videos, then jump straight back to any moment with one click. All data stays on your machine — no servers, no accounts, no tracking.

## ✨ Features

- **Automatic video detection** — recognizes when you're on a YouTube watch page and pulls the title, thumbnail, and live playback time.
- **Timestamped notes** — every note captures the exact second you wrote it.
- **Jump to timestamp** — click any note's timestamp to seek the video instantly.
- **Search** — filter notes by text or timestamp as you type.
- **Edit & delete** — update notes anytime; deletions require confirmation.
- **Export** — download notes per-video as `.txt`, `.json`, or `.md`.
- **Import** — re-import a previously exported JSON file; duplicates are skipped automatically.
- **Dark mode** — toggle and persist your preferred theme.
- **Statistics** — total notes, first/last timestamp, word and character counts at a glance.
- **Keyboard shortcuts** — `Ctrl+Enter` to save, `Esc` to clear the note box.
- **Fully local storage** — built on the Chrome Storage API; nothing leaves your browser.

## 🛠 Installation (Load Unpacked)

1. Download or clone this project folder.
2. Open Chrome and go to `chrome://extensions`.
3. Enable **Developer mode** (top-right toggle).
4. Click **Load unpacked** and select the `youtube-notes-extension` folder.
5. Pin the extension from the toolbar puzzle-piece icon for quick access.
6. Open any YouTube video and click the extension icon to start taking notes.

## 📁 Folder Structure

```
youtube-notes-extension/
├── manifest.json
├── popup/
│   ├── popup.html
│   ├── popup.css
│   └── popup.js
├── content/
│   └── content.js
├── background/
│   └── background.js
├── utils/
│   ├── storage.js
│   └── export.js
├── assets/
│   ├── icon16.png
│   ├── icon48.png
│   └── icon128.png
└── README.md
```

## 🧰 Technologies Used

- Chrome Extension Manifest V3
- HTML5, CSS3
- Bootstrap 5 + Bootstrap Icons (via CDN)
- Vanilla JavaScript (ES6)
- Chrome Storage API, Tabs API, Scripting API, Runtime Messaging

## 🗃 Storage Structure

Notes are grouped by YouTube video ID:

```json
{
  "videoId": {
    "title": "Video Title",
    "url": "https://youtube.com/watch?v=xxxxx",
    "notes": [
      {
        "id": "unique-id",
        "timestamp": "03:25",
        "seconds": 205,
        "text": "Note text",
        "createdAt": "2026-06-30T12:45:00.000Z"
      }
    ]
  }
}
```

## 📸 Screenshots

_Add screenshots of the popup (light & dark mode) here after first run._

## 🚀 Future Improvements

- Favorite / pin important notes
- Color labels and tags
- Voice-to-text note capture
- AI-generated summaries of all notes for a video
- Screenshot attachments per note
- PDF export

## 📄 License

MIT License — free to use, modify, and distribute.
