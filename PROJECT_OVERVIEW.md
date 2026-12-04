# ReBook project overview

This guide explains the current ReBook implementation: its languages and frameworks, how the frontend and optional API fit together, where the main features and theme styles live, and how to run or revise the project.

## 1. Current run mode

ReBook is a React book-exchange interface with a browser-based demo mode. The normal root command starts **only the frontend**; it does not start Express or connect to MySQL. The frontend demo stores its users, books, requests, wallet entries, and other sample data in this browser's `localStorage`.

An Express/MySQL API is also present under `server/`, but it is optional and is not started by `npm run dev`. The demo is useful for exploring the UI; demo credits and exchanges are not real transactions and are not shared across browsers.

## 2. Languages and technologies

| Area | Technologies |
| --- | --- |
| Frontend | JavaScript (ES modules), React 18, Vite |
| Styling | CSS custom properties, Tailwind CSS utility classes, Bootstrap 5 |
| Icons | `lucide-react` |
| API server (optional) | JavaScript, Node.js, Express 5 |
| Database (optional) | MySQL with `mysql2/promise` |
| API validation and security | Zod, JWT, bcrypt, Helmet, CORS, Express rate limiting |

There is no TypeScript in the current client or server source.

## 3. Application flow

```mermaid
flowchart LR
  Browser[React interface] --> Adapter[client/src/api.js]
  Adapter -->|default: demo mode| Demo[client/src/demoApi.js]
  Demo --> Storage[(Browser localStorage)]
  Adapter -->|VITE_DEMO_MODE=false| API[Express REST API]
  API --> Routes[server/src/routes]
  Routes --> MySQL[(MySQL database)]
```

In demo mode, `api.js` forwards the same frontend API calls to `demoApi.js`, which updates a local in-browser data model. To use the optional API, the client must be configured with `VITE_DEMO_MODE=false`, the Express server must be running, and MySQL must be configured and initialized.

## 4. Source file map

### Project root

| File/folder | Purpose |
| --- | --- |
| `package.json` | npm workspaces and root commands. `npm run dev` starts the client; `npm run build` builds it; `npm run db:init` and `npm run start` target the optional server. |
| `package-lock.json` | Locked dependency versions for npm. |
| `.env.example` | Safe template for optional API and MySQL settings. Copy it to `.env` and replace placeholders before starting the API. |
| `README.md` | Quick start and demo information. |
| `PROJECT_OVERVIEW.md` | This architecture, feature, theme, and file-location guide. |
| `client/` | React/Vite frontend. |
| `server/` | Optional Express/MySQL backend source and tests. |

### Frontend

| File | What is written there |
| --- | --- |
| `client/index.html` | Browser document title and metadata. Its small startup script reads `rebook-theme` and sets `data-theme` before React renders, reducing a light/dark theme flash. |
| `client/src/main.jsx` | React entry point. Imports Bootstrap CSS, global ReBook styles, and mounts `App` inside React Strict Mode. |
| `client/src/App.jsx` | Main UI and application state: navigation/page selection, theme toggle, book discovery and filters, wishlist, account state, requests, wallet, profile, admin tools, forms, and modals. |
| `client/src/api.js` | Frontend API adapter. Uses the demo adapter by default; otherwise sends HTTP requests to `VITE_API_URL` and attaches a bearer token when available. |
| `client/src/demoApi.js` | Local demo API implementation. Initializes sample accounts/books, validates demo operations, and saves the application state using the `rebook-frontend-demo` localStorage key. |
| `client/src/components/BookCard.jsx` | Reusable book tile: cover image/fallback, condition, category, credit badge, wishlist control, and book selection. |
| `client/src/styles.css` | Global design system and component styling: theme variables, page surfaces, typography, navbar, cards, filters, forms, modals, status badges, wallet, animations, and responsive breakpoints. |
| `client/tailwind.config.js` | Maps utility names such as `bg-canvas`, `text-ink`, `bg-accent`, and `border-line` to CSS variables; also defines font families and card shadow tokens. |
| `client/postcss.config.js` | Tailwind and Autoprefixer processing for the stylesheet. |
| `client/vite.config.js` | Vite development/build configuration. |

### Optional API and database

| File/folder | Purpose |
| --- | --- |
| `server/src/index.js` | Starts the Express API and closes the HTTP server and MySQL pool during shutdown. |
| `server/src/app.js` | Express middleware, health endpoint, route mounting, 404 handling, and error handling. |
| `server/src/config.js` | Loads root `.env`, checks required values, and exposes API/JWT/MySQL configuration. |
| `server/src/routes/` | REST endpoints, grouped into `auth.js`, `users.js`, `books.js`, `wishlist.js`, `exchanges.js`, `wallet.js`, `community.js`, and `admin.js`. |
| `server/src/middleware/` | JWT authentication/admin authorization and consistent API error responses. |
| `server/src/domain/exchangeRules.js` | Pure exchange checks: no self-requests, valid exchange shape, sufficient credits, and dual handover completion. |
| `server/src/db/pool.js` | MySQL connection pool, query helper, and transaction helper. |
| `server/src/db/migrations/001_initial_schema.sql` | MySQL schema for users, books, wishlists, exchange requests, wallet ledger, reviews, and reports. |
| `server/src/db/init.js` | Applies SQL migrations and optionally seeds demo users/books when `SEED_DEMO_DATA=true`. |
| `server/test/exchangeRules.test.js` | Node test-runner coverage for key exchange rules. |

The REST API is mounted at `/api`. Route groups cover `/auth`, `/users`, `/books`, `/wishlist`, `/exchanges`, `/wallet`, `/community`, and `/admin`; `/api/health` checks the API and database connection.

## 5. Frontend features

- **Discover:** Search books and authors, filter by category and condition, sort by newest or credit price, and open a book for details.
- **Listings:** Add a book and view/remove your own listings.
- **Wishlist:** Save a book and revisit saved items.
- **Exchange requests:** Request a book using credits or select a direct-swap listing; owners can accept or decline requests.
- **Handover confirmation:** Each side confirms the handover. For credit exchanges, the owner's credit award is made only after both confirmations.
- **Credit wallet:** Displays the current demo balance and a ledger of welcome credits, holds, and awards.
- **Accounts and profiles:** Sign in/register, edit profile details, and view community reputation/reviews.
- **Community moderation:** Submit reports and use the admin view to review them.
- **Responsive interface:** Layouts adapt for desktop, tablet, and mobile. Book covers accept image URLs and fall back to generated cover artwork if an image cannot load.

The demo's built-in preview users are listed on the sign-in screen. The default reader is `reader@rebook.local` with password `RebookDemo!2026`; the demo state is local to this browser.

## 6. Theme system and where to change colors

The Navbar theme button switches between **Light** and **Dark**. The selected theme is saved as `localStorage['rebook-theme']` and applied as `data-theme="light"` or `data-theme="dark"` on the `<html>` element. The HTML startup script applies the saved value before the React bundle loads; `App.jsx` keeps it in React state and updates the saved preference when changed.

All central theme values are in `client/src/styles.css`:

| CSS variable | Light (`:root[data-theme="light"]`) | Dark (`:root[data-theme="dark"]`) | Used for |
| --- | --- | --- | --- |
| `--bg-page` | `#f4f1ea` | `#0b1120` | App canvas and its background glow |
| `--bg-surface` | `#ffffff` | `#131c31` | Cards, panels, and modal surfaces |
| `--bg-input` | `#f8fafc` | `#1a253c` | Search, form controls, and inset panels |
| `--bg-nav` | `rgba(255, 255, 255, .88)` | `rgba(11, 17, 32, .88)` | Blurred sticky navigation |
| `--primary` | `#0f172a` | `#f8fafc` | Primary headings and emphasized text |
| `--accent` | `#be185d` | `#e11d48` | Berry/rose buttons, active states, and highlights |
| `--accent-hover` | `#9d174d` | `#f43f5e` | Accent hover and pressed states |
| `--accent-gold` | `#fbbf24` | `#fbbf24` | Credit and rating highlights |
| `--text-main` | `#0f172a` | `#f8fafc` | Main readable text |
| `--text-muted` | `#475569` | `#94a3b8` | Metadata, helper text, and placeholders |
| `--border` | `#e2dcd0` | `rgba(244, 114, 182, .18)` | Card, input, and divider borders |
| `--shadow-card` | `0 8px 24px rgba(15, 23, 42, .08)` | `0 12px 28px rgba(2, 6, 23, .55)` | Elevated card shadows |

| Variable / selector | Purpose |
| --- | --- |
| `:root` and `:root[data-theme="light"]` | Light defaults: warm parchment page (`--bg-page`), elevated card (`--bg-surface`), input (`--bg-input`), nav glass (`--bg-nav`), ink (`--text-main`), secondary text (`--text-muted`), berry CTA (`--accent`), border, and card shadow. |
| `:root[data-theme="dark"]` | Midnight navy page/cards/inputs, pearl text, silver-muted text, rose accent and border, and darker card shadow. |
| `--primary`, `--accent`, `--accent-hover` | Headings, primary interactive color, and hover color. |
| `--text-main`, `--text-muted`, `--border` | Main text, supporting text, and component borders. |
| `--surface-deep`, `--surface-deep-hover` | Dark action surfaces and their hover color. |
| `--hero-gradient`, `--hero-text`, `--hero-text-muted` | Consistent navy-to-berry hero and readable text on dark/colored surfaces. |
| `--success-*`, `--warning-*`, `--info-*`, `--rejected-*`, `--credit-*` | Theme-adjusted status and credit badge colors. |
| `.theme-toggle`, `.book-card`, `.filter-toolbar`, `.auth-modal`, `.form-control`, `.form-input` | Component-level layouts, hover/focus states, transitions, and input contrast. |

`client/tailwind.config.js` connects utility classes to those variables, so switching the root theme updates surfaces and text without changing React logic. The application-specific `text-on-accent` and `text-on-dark` classes keep text readable on buttons, hero areas, wallet panels, and other dark surfaces.

## 7. Running and building

From the project root in PowerShell:

```powershell
npm install
npm run dev
```

Open [http://localhost:5173](http://localhost:5173). This command starts only the frontend in demo mode. To build the frontend bundle:

```powershell
npm run build
```

### Optional MySQL/API mode

1. Install and start MySQL, then create the database named in `MYSQL_DATABASE` (the example uses `rebook`).
2. Copy `.env.example` to `.env`; configure `MYSQL_*` and replace `JWT_SECRET` with a long private random value.
3. Configure the Vite variables in `client/.env.local` (not the root `.env`, since Vite loads its variables from `client/`):

   ```dotenv
   VITE_DEMO_MODE=false
   VITE_API_URL=http://localhost:4000/api
   ```

4. Initialize schema (and optional sample backend data if `SEED_DEMO_DATA=true`):

   ```powershell
   npm run db:init
   ```

5. In a separate terminal, start the API:

   ```powershell
   npm run dev -w server
   ```

6. In another terminal, run the frontend with `npm run dev`.

The API listens on port 4000 by default. `client/.env.local` and root `.env` are ignored by Git; do not commit real credentials. The frontend-only mode does not need MySQL or an API process.

## 8. Useful commands

```powershell
npm run dev             # Frontend only, at http://localhost:5173
npm run build           # Production frontend build
npm test                # Optional server exchange-rule tests
npm run db:init         # Apply MySQL migrations; requires configured MySQL
npm run dev -w server   # Start the optional API; requires configured MySQL
```

