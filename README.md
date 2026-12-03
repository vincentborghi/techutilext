# TechUtil Chrome Extension

Chrome extension (Manifest V3) providing quick access to technical utilities from the right-click context menu and toolbar icon.

## Utilities

- **SharePoint: ls -lR (HTML)**
  - Right-click on any SharePoint site or document library page -> **TechUtil** -> **SharePoint: ls -lR (HTML)** (or click the orange `T` toolbar icon).
  - Recursively scans the current folder/library (or all non-hidden document libraries when run from a site home/layouts/SitePages URL).
  - Opens the interactive `ls -lR` HTML listing directly in a new browser tab with clickable folder and file links, instant search/filter, copy-as-text, and optional standalone HTML export.

## Installation (Unpacked)

1. Open Chrome and navigate to `chrome://extensions`.
2. Enable **Developer mode** (top right).
3. Click **Load unpacked** and select this repository folder.

## Project Structure

- `manifest.json`: Chrome Extension Manifest V3 definition.
- `background.js`: Service worker managing context menus, script injection, and report tabs.
- `icons/`: Extension icons (16, 32, 48, 128 px).
- `popup/`: Toolbar popup menu.
- `utilities/sharepoint-ls/`: SharePoint recursive listing scanner and tab viewer.
