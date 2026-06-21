# BigQuery Release Pulse

A premium developer dashboard built with **Python Flask** and **Vanilla HTML/JS/CSS** that fetches, parses, and displays BigQuery release notes in a clean, interactive timeline. It also provides the ability to compose and share updates directly on X (Twitter).

## Features

- 🔄 **Real-time Feed Fetching**: Fetches the official Google Cloud BigQuery RSS release feed.
- ⚡ **Caching**: In-memory caching with automatic cache invalidation (5 minutes) and manual force refresh.
- 🏷️ **Multi-category Filters**: Filter updates by category (Features, Announcements, Changes, Issues, Breaking).
- 🔍 **Interactive Search**: Search release notes by keyword, category, or date.
- 🐦 **Tweet Composer Integration**:
  - Compose a tweet from a single release note.
  - Multi-select multiple updates to compile a batch update tweet.
  - 3 pre-built tweet templates (**Professional**, **Excited**, and **Quick Summary**).
  - Circular character progress indicator ensuring updates fit Twitter's 280-character limit.
  - One-click share via Twitter Web Intent.
- 🎨 **Obsidian Dark Aesthetics**: Modern glassmorphic styling, glowing category badges, micro-animations, and responsive layout.

## Project Structure

```text
├── app.py                  # Flask Web Server
├── templates/
│   └── index.html          # Web Application HTML Page
├── static/
│   ├── css/
│   │   └── styles.css      # Custom Styling (Obsidian dark theme, glassmorphism)
│   └── js/
│       └── app.js          # Interactive UI Logic & Twitter Web Intent integration
└── requirements.txt        # Python Dependencies (Flask, requests)
```

## Getting Started

1. Ensure Python 3.8+ is installed.
2. Install dependencies:
   ```bash
   pip install -r requirements.txt
   ```
3. Start the Flask application:
   ```bash
   python app.py
   ```
4. Open your browser and navigate to:
   ```text
   http://127.0.0.1:5000
   ```

## Twitter Web Intent Integration

The tweeting function uses X's **Web Intent API**, meaning it does not require configuring API developer keys or handling OAuth flows locally. When you click **Post to X (Twitter)**, it securely opens an official composer window on `twitter.com` prefilled with your customized release note description.
