Brand assets live here. These are the final marks from 2026-12-08:

| File | Use |
| :--- | :--- |
| `neatsprint-logo.png` | Square sign-in tile (640 px, transparent rounded corners) |
| `neatsprint-icon.png` | Square mark for the app shell and favicon source (512 px) |
| `neatsprint-icon-192.png` | Android/PWA launcher size |

`src/app/icon.png` and `src/app/apple-icon.png` are generated from the same master, and the desktop
tray icons come from `scripts/brand_assets.py` plus `npx tauri icon`. The master is
`reference/neatsprint-logo-new.jpg`; `reference/neatsprint-app-icon-1024.png` is the flat,
high-legibility alternative if the tile ever gets too busy at 16 px. Never hand-edit the derived
files: replace the master in `reference/` and re-run the script, then regenerate the desktop icon set
from the masked master:

```bash
uv run --with pillow python scripts/brand_assets.py
cd services/neatsprint-desktop && npx tauri icon ../../reference/neatsprint-app-icon-alpha.png
```

See `docs/UI_UX_DESIGN.md` §2.1 for the mark, lockup and colour rules.
