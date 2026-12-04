# ReBook

ReBook is a frontend-only book exchange preview. Browse and search books, manage a wishlist, list books, send exchange requests, use the demo wallet, and explore profile and moderation screens. This preview runs without MySQL or an API server; its demo data is stored in this browser.

See [PROJECT_OVERVIEW.md](PROJECT_OVERVIEW.md) for the architecture, feature flow, full file map, theme variables, and optional MySQL/API setup.

## Frontend stack

- React and Vite
- Bootstrap 5 components, existing layout utilities, responsive warm-paper and midnight-navy themes, and a persistent Navbar theme toggle

## Run locally

Requirements: Node.js 20+ and npm.

```powershell
npm install
npm run dev
```

Open [http://localhost:5173](http://localhost:5173). The root `npm run dev` command starts only the frontend.

Use the preview account shown on the sign-in screen:

- Email: `reader@rebook.local`
- Password: `RebookDemo!2026`

Changes made in the preview are saved to this browser's local storage. They are not sent to a server and do not represent real credits or exchanges. Clear the browser's site data to reset the preview.

## Optional API project

The Express/MySQL source remains in `server/`, but it is not started by the frontend command above. The frontend uses its local demo adapter by default; enabling `VITE_DEMO_MODE=false` requires configuring the API and MySQL separately.
