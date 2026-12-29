# PortSim Desktop Packaging Guide (Tauri v2)

This guide documents how to wrap the existing `dist-web/` streaming build into a lightweight (~8 MB) native macOS / Windows / Linux desktop app using **Tauri v2** (no Electron bloat, native WebView / Metal / WebView2 / WebKitGTK).

## 1. Prerequisites

- Node 24+ and Rust (`rustup`)
- Run `npm run build:web` to generate `dist-web/`

## 2. Minimal `src-tauri/tauri.conf.json`

```json
{
  "$schema": "https://schema.tauri.app/config/2",
  "productName": "Tide Linwan Harbor",
  "version": "1.8.0",
  "identifier": "studio.portsim.linwan",
  "build": {
    "frontendDist": "../dist-web",
    "beforeBuildCommand": "npm run build:web"
  },
  "app": {
    "windows": [
      {
        "title": "潮汐：临湾港 · PortSim",
        "width": 1280,
        "height": 800,
        "minWidth": 390,
        "minHeight": 640,
        "resizable": true
      }
    ],
    "security": {
      "csp": "default-src 'self' data: blob:; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; media-src 'self' data: blob:;"
    }
  },
  "bundle": {
    "active": true,
    "targets": "all",
    "icon": ["../art/runtime/web/icon-512.png"]
  }
}
```

## 3. Distribution Channels

- **Offline single-file HTML**: `dist/index.html` (`npm run build`)
- **Web / PWA / GitHub Pages**: `dist-web/` (`npm run build:web`, `npm run deploy:pages`)
- **itch.io HTML5**: `.local/itch/PortSim-1.8.0-itch-html5.zip` (`npm run build:itch`) — set viewport `1280×800`, enable `Mobile friendly` & `Fullscreen button`.
- **Steam / Desktop**: Wrap `dist-web/` with the Tauri config above, optionally bridging `portsim-medals-v1` to Steam Achievements and `save-transfer.ts` bundles to Steam Cloud.
