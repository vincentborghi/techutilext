# TechUtil Chrome Extension

Chrome extension (Manifest V3) providing quick access to technical utilities from the right-click context menu and toolbar icon.

## Utilities

### SharePoint
- **SharePoint: ls -lR (HTML)**
  - Right-click on any SharePoint site or document library page -> **TechUtil** -> **SharePoint: ls -lR (HTML)** (or click the orange `T` toolbar icon).
  - Recursively scans the current folder/library (or all non-hidden document libraries when run from a site home/layouts/SitePages URL).
  - Opens a clean, filterable listing directly in a new browser tab with clickable folder/file links, exact byte sizes, copy-as-text, and optional standalone HTML export.

### Webdev Utils
- **CSS Length Ruler**
  - Displays visual reference bars from `50px` to `1000px` (step `50px`) to gauge CSS widths at a glance.
  - Custom length input (e.g. `224`) showing an instant bar and computed pixel width.
  - Supports multiple CSS units (`px`, `em`, `rem`, `ex`, `ch`, `pt`, `mm`, `cm`, `vw`), configurable base font size, and customizable scale range.
- **Color Wheel & Palette**
  - Interactive HSL color wheel with lightness and opacity sliders, plus screen eyedropper support.
  - 1-click copy for HEX, RGB/RGBA, HSL/HSLA, HSV, and CSS custom property formats, plus live color parser.
  - Automatic color harmonies (complementary, analogous, triadic, split-complementary, tetradic), 50-950 shades/tints scale, WCAG 2.1 contrast checker, and persistent saved palette.

## Installation (Unpacked)

1. Open Chrome and navigate to `chrome://extensions`.
2. Enable **Developer mode** (top right).
3. Click **Load unpacked** and select this repository folder.

## Project Structure

- `manifest.json`: Chrome Extension Manifest V3 definition.
- `background.js`: Service worker managing context menus, script injection, and utility tabs.
- `icons/`: Extension icons (16, 32, 48, 128 px).
- `popup/`: Toolbar popup menu grouped by category.
- `utilities/sharepoint-ls/`: SharePoint recursive listing scanner and tab viewer.
- `utilities/webdev-ruler/`: CSS length ruler utility.
- `utilities/webdev-colorwheel/`: Interactive color wheel, harmonies, and WCAG contrast utility.
