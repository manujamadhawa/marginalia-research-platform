# Marginalia

**Illuminated Manuscript meets Modern Scholarship** — A zero-config, collaborative research reading, margin annotation, and synthesis platform.

![React](https://img.shields.io/badge/React-19-2A4D9B?style=flat-square&logo=react&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-6-C9A227?style=flat-square&logo=vite&logoColor=2B2118)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-v4-2F5D46?style=flat-square&logo=tailwindcss&logoColor=white)
![Framer Motion](https://img.shields.io/badge/Framer_Motion-12-9E3B2E?style=flat-square)
![PDF.js](https://img.shields.io/badge/PDF.js-5-5C3D28?style=flat-square)
![Node.js](https://img.shields.io/badge/Node.js-22%2B_ESM-2B2118?style=flat-square&logo=node.js&logoColor=white)
![Express](https://img.shields.io/badge/Express-5-7A6A55?style=flat-square)
![Socket.io](https://img.shields.io/badge/Socket.io-4.8-2A4D9B?style=flat-square&logo=socket.io&logoColor=white)
![SQLite](https://img.shields.io/badge/SQLite-node%3Asqlite-9E3B2E?style=flat-square&logo=sqlite&logoColor=white)

---

## The Problem & Unique Value Proposition

Modern academic reading tools bury peer commentary in flat, disconnected comment drawers or ephemeral email threads. **Marginalia** restores the medieval *glossa ordinaria*: **the margin is the interface**.

- **Zero-Config Local-First Architecture:** Runs out of the box with Node's built-in `node:sqlite` (`DatabaseSync` in WAL mode) — no Docker, no external database, and automatic idempotent seeding on first boot.
- **Bilateral Scholarship:** Personal notes live in the left margin; shared circle disputation lives in the right margin, connected to exact text spans by live SVG Bezier ink lines and marginal manicules (`☞` / `☜`).

---

## Key Features & Engineering Highlights

1. **The "Scriptorium" Oak Bookshelf & Reading Debt Ledger**
   - Tactile oak shelves display each volume as a bound spine with gilt bands, annotation counts, and a hanging **Silk Bookmark Ribbon** scaled to reading progress.
   - Hovering a spine pulls the volume forward via Framer Motion to reveal an abstract preview and annotation breakdown.
   - Tracks unread pages, estimated reading hours remaining, and weekly scholarly pace.
2. **Browser-Side PDF Text Reconstruction (`pdfjs-dist`)**
   - Drag-and-drop PDF ingestion extracts per-page text layers locally in the browser into structured manuscript folios—or paste raw manuscript prose directly.
3. **3-Column Illuminated Manuscript Reader**
   - **Offset + Fingerprint Anchoring:** Inline highlights (`Question`, `Claim`, `Counter-evidence`, `Method`) reconstruct cleanly from `(start_offset, end_offset)` with `quote_text` fallback.
   - **Live SVG Bezier Ink Connectors & Manicules:** Dynamically measures bounding rects (`ResizeObserver` + `requestAnimationFrame`) to draw organic ink curves from highlights to margin cards, illuminating in each note type's pigment on hover.
   - **Animated Wax-Seal Resolution & Wet-Ink Micro-Interactions:** Reviewers and Owners stamp resolved threads with a scalloped crimson SVG wax seal; keyboard shortcuts (`Q`, `C`, `E`, `M`, `←`/`→`, `Esc`) speed up annotation.
4. **Live Reading Circles (`Socket.io`) & Accessibility Suite**
   - Real-time document rooms (`doc:${id}`) sync live annotations, presence quill badges, and **Lead Circle / Follow Leader** folio synchronization, plus a 1-click **Simulate Peer Scholar** mode.
   - Persisted **Reading Comfort (`Aa`)** controls: Dyslexia-Friendly Typography (`Atkinson Hyperlegible`), Reduced Motion, and Adjustable Margin Width (`Compact` | `Balanced` | `Wide`).
5. **Citation Graph, Contradictions Engine & 1-Click Synthesis Export**
   - Interactive SVG network with draggable codex nodes and typed edges (`supports`, `extends`, `contradicts`, `cites`).
   - Side-by-side **Contradictions Engine** pairing explicit `contradicts` edges and cross-paper `Claim` vs. `Counter-evidence` term overlaps with **Jump to Folio →** navigation and Owner/Reviewer adjudication.
   - **Synthesis Studio** compiling selected manuscripts and glosses into **Markdown (`.md`)**, **LaTeX (`.tex`)**, or **BibTeX (`.bib`)** with 1-click copy, file download, and snapshot archiving.

---

## System Architecture & Tech Stack

| Layer | Technology | Purpose |
| :--- | :--- | :--- |
| **Frontend** | React 19, Vite 6, Tailwind CSS v4 | Responsive 3-column UI & Illuminated Manuscript theme |
| **Animation & State** | Framer Motion 12, Zustand 5 | Spring book pulls, page-turn transitions, wax seals, global store |
| **PDF & Icons** | `pdfjs-dist`, `lucide-react` | Client-side PDF text-layer extraction & scholarly iconography |
| **Backend** | Node.js ESM (v22+), Express 5 | REST APIs, `crypto.scryptSync` auth, 4-role RBAC |
| **Real-Time** | Socket.io 4.8 | Live Reading Circles, presence quills, folio sync, instant glosses |
| **Database** | Built-in `node:sqlite` (`DatabaseSync`) | Zero-config WAL-mode SQLite with auto-schema & idempotent seed |

---

## Screenshots

> *Add portfolio screenshots here after capturing from `http://localhost:5173`:*
> - `docs/screenshots/scriptorium-shelf.png` — The Scriptorium Oak Bookshelf & Reading Debt Ledger
> - `docs/screenshots/manuscript-reader.png` — 3-Column Illuminated Reader with SVG Ink Connectors & Wax Seals
> - `docs/screenshots/citation-contradictions.png` — Citation Graph & Contradictions Adjudication

---

## Quick Start Guide

### Prerequisites
- **Node.js v22.5+** (tested on Node.js `v24.15.0` with built-in `node:sqlite`)

### 1. Clone & Install
```bash
git clone <your-repo-url>
cd marginalia
npm --prefix backend install
npm --prefix frontend install
```

### 2. Start Backend (`:3001`) & Frontend (`:5173`)
In two terminals:
```bash
# Terminal 1 — Backend (auto-creates & seeds backend/data/marginalia.db)
npm --prefix backend start

# Terminal 2 — Frontend
npm --prefix frontend run dev
```

Open **`http://localhost:5173`** in your browser.

---

## Demo Accounts & 4-Role RBAC

Use the **1-Click Demo Role Switcher** in the top-right header, or sign in with password `password123`:

| Role | Display Name | Username | Permissions |
| :--- | :--- | :--- | :--- |
| **Owner** | Dr. Elena Vance | `elena.vance` | Full codex management, ingest, annotate, resolve, adjudicate, host circles |
| **Reader** | Manuja Madhawa | `manuja.madhawa` | Ingest manuscripts, annotate, reply, react, host/join circles |
| **Reviewer** | Prof. Arjuna Silva | `arjuna.silva` | Annotate, reply, react, resolve wax seals, adjudicate contradictions |
| **Guest** | Visiting Scholar | `visiting.scholar` | Read-only access & observer in Reading Circles |
