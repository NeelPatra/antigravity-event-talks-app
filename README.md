# BigQuery Release Insights Dashboard

A sleek, self-hosted web dashboard for tracking, filtering, searching, and sharing Google BigQuery's official release notes. Built using a light Python Flask backend and a modern frosted-glass dark theme frontend.

![BigQuery Release Insights UI Preview](https://raw.githubusercontent.com/NeelPatra/antigravity-event-talks-app/main/static/images/preview.png) *(Note: Placeholder description. Run the project locally to see the glassmorphic rendering in action.)*

---

## 🚀 Key Features

*   **Real-time Scraper & Atom Feed Integration:** Periodically fetches and parses the official Google Cloud BigQuery RSS/Atom XML feed.
*   **Granular Update Splitting:** Automatically splits day-grouped Google releases into separate, focused updates by analyzing HTML `<h3>` tags.
*   **Smart Title Extraction:** Strips HTML formatting, extracts the first sentence of the update, and cleanly truncates it to a maximum of 120 characters on word boundaries to generate readable titles.
*   **Stats Dashboard Metrics:** Tracks total updates, feature additions, fixes/changes, and sync status at a glance.
*   **Instant Search & Pill Filter:** Search across titles and content bodies instantly. Filter updates by Features, Changes, Deprecations, or General pills.
*   **Copy to Clipboard:** Instantly copy formatted release notes (combining category, date, title, clean plain content, and links) to your system clipboard, showing a checkmark animation upon success.
*   **Export to CSV:** Export your currently filtered and sorted release notes directly into an RFC-4180 compliant CSV document with full double-quote text escaping.
*   **X (Twitter) Customizer & Live Preview:**
    *   Select any release card to customize it for sharing.
    *   Generates a Twitter-compliant post format including hashtags (`#BigQuery #GCP`).
    *   Provides a live-rendered mock X card displaying character count bounds (280-char limit) and dynamic error flags before posting.
    *   Utilizes secure Twitter Web Intent integrations.
*   **Light & Dark Mode support:** A dynamic header sun/moon button that swaps the color scheme of all glassmorphic components instantly by modifying CSS root variables, persisting user settings across sessions using `localStorage`.
*   **Glassmorphic Design:** Smooth animations, loading skeletons, layout transitions, and a premium dark UI interface using the *Outfit* and *JetBrains Mono* font families.

---

## 🛠️ Technology Stack

*   **Backend:** Python 3, Flask, Requests, ElementTree, Regular Expressions (re)
*   **Frontend:** Vanilla HTML5, CSS3 Custom Properties (Variables), JavaScript (ES6+), FontAwesome Icons

---

## 📂 Project Structure

```text
bq-releases-notes/
├── app.py                  # Flask Application & XML Parser Engine
├── templates/
│   └── index.html          # Dashboard HTML skeleton and Customizer modals
└── static/
    ├── css/
    │   └── style.css       # Layouts, responsive design, and glassmorphic colors
    └── js/
        └── app.js          # App state, filters, sorting, DOM manipulation, and sharing
```

---

## ⚙️ Installation & Setup

Follow these simple steps to run the dashboard locally on your system:

### 1. Prerequisites
Ensure you have **Python 3.x** and `pip` installed.

### 2. Clone and Setup Environment
Navigate to the project workspace directory:
```bash
# Verify files are present
ls -la
```

### 3. Install Dependencies
Install the required packages (`Flask` and `Requests`):
```bash
pip install flask requests
```

### 4. Run the Application
Start the local server:
```bash
python app.py
```
By default, the server runs on: **[http://127.0.0.1:5000/](http://127.0.0.1:5000/)**

---

## 📖 How It Works

1.  **Ingestion:** The Flask backend reaches out to Google's BigQuery Release Notes RSS Feed, retrieves the XML, parses and structures the individual update elements, and strips tag structures.
2.  **API Delivery:** The server returns the list of parsed nodes via the `/api/release-notes` JSON endpoint.
3.  **UI Paint:** The client-side logic captures the payload, displays statistical counters, and renders the interactive cards.
4.  **Interaction & Share:** Selecting an item highlights the card, bringing up the sticky action drawer to customize a tweet preview and publish it to X.
