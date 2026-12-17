# Room planner

A to-scale room and furniture planner that runs in your browser, with a floor plan, a Wall view (each wall seen straight on) and a 3D view (click a door to open or close it, or use “Open all doors”). Switch between Floor plan, Wall view, Both or 3D in the toolbar.

**Open it:** https://nmate11.github.io/room-planner/

- **Whole home:** plan several rooms grouped under one home. Use the switcher at the top left to move between rooms or the whole home. In the whole-home view you add rooms and drag them into place (they snap together wall to wall); double-click a room to open it. Wall view is available inside a single room.
- **Any room shape:** start from a rectangle, L or U, or click **Edit walls** to drag corners, add corners on any wall and delete them. Walls can be at any angle.
- **Doors, windows and openings:** as many as you like per room, or none. Each one can be measured from either corner of its wall, and doors have a hinge side and open inward or outward.
- **Connected rooms:** a door on a wall shared with another room automatically appears in that room too, including its swing.
- **3D view:** see the room (or, in the whole-home view, every room) in 3D: walls at ceiling height with door and window openings, and your furniture at its real size and height. Drag to orbit, scroll to zoom, right-drag to pan, and click a piece of furniture to select it.
- Set the ceiling height and the snapping grid in Room settings on the right.
- Add furniture from the palette, then drag it in the floor plan or in Wall view. Rotate the selected item with the ⟲ ⟳ buttons next to it, or press R.
- The planner warns about collisions, a blocked door swing, blocked drawers or wardrobe doors, items taller than the ceiling, and furniture in front of the window.
- **Share link:** copies a link that opens your current layout for anyone. The layout is packed into the link itself, so nothing is uploaded or stored on a server, and anyone with the link can see it. The recipient can save it to their own layouts.
- Save several layouts and compare them. Export a layout as PNG or JSON, or import a JSON layout someone shared.

## Accounts and cloud sync (optional)

Without an account, everything stays in your own browser, as before.

Sign in with your email (magic link, no password) on the website to:

- Auto-save your homes to the cloud and open them on any device.
- Keep several homes, for example your current flat and a new one.
- Restore earlier versions. A snapshot is taken at most every 10 minutes and the latest 20 are kept.
- Sync your saved room layouts.
- Create **live links** that always show the latest version of a home or room, and revoke them at any time. Snapshot links keep working without an account.

If you edit the same home on two devices, the planner detects it and asks which version to keep.

**Privacy:** data is stored in a Supabase database in Frankfurt (EU). Row-level security ensures that each account can only read and change its own homes, layouts and links. Live links expose only the home or room they were created for, and only until they're revoked. The key in the page is Supabase's public *publishable* key; it grants no access by itself.

## Development

The app is built with React 18, TypeScript and Vite. State lives in a small Zustand store with an undo history; the floor plan and Wall view are SVG rendered by React, and the 3D view uses three.js through @react-three/fiber and drei.

```sh
npm ci
npm run dev           # local dev server
npm run typecheck     # TypeScript (strict)
npm test              # unit tests (Vitest)
npm run build         # website build in dist/ (served from /room-planner/)
npm run build:single  # one self-contained offline file: dist-single/room-planner.html
```

- `src/model`: pure geometry, openings, checks, migration of older saved data, the furniture catalog and presets.
- `src/store`: the app state, undo history and localStorage.
- `src/cloud`: Supabase sign-in and sync, and share links.
- `src/views/plan`, `src/views/wall`, `src/views/three`: the floor plan, Wall view and 3D view.
- `src/ui`: panels, toolbar, menus and form controls.
- `legacy/index.html`: the original single-file version of the app, kept for reference.

The 3D view is loaded on demand, so three.js is not part of the main bundle on the website. In the single offline file everything is inlined, including the 3D view, so that file is larger (about 1.3 MB). Cloud sync and sign-in only work on the website; the offline file works locally and its share links point to the website.

Furniture can optionally carry a 3D model reference (`model: { url, scale }`). The 3D view draws every item as a box for now; `src/views/three/Item3D.tsx` is where glTF models will be loaded.

Saved data stays compatible with the original app: the same localStorage keys, share-link format and cloud tables are used, and older single-room data is upgraded automatically.

Pushing to `main` builds the site and deploys `dist/` to GitHub Pages (`.github/workflows/deploy.yml`).
