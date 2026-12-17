// Background service worker for TechUtil Chrome extension.

const MENU_ROOT_ID = "techutil-root";
const MENU_SHAREPOINT_LS_ID = "sharepoint-ls";
const MENU_WEBDEV_ID = "webdev-utils";
const MENU_WEBDEV_RULER_ID = "webdev-ruler";
const MENU_WEBDEV_COLORWHEEL_ID = "webdev-colorwheel";
const MAX_STORED_REPORTS = 5;

const UTILITY_PAGES = {
  [MENU_WEBDEV_RULER_ID]: {
    path: "utilities/webdev-ruler/ruler.html",
    width: 1220,
    height: 820
  },
  [MENU_WEBDEV_COLORWHEEL_ID]: {
    path: "utilities/webdev-colorwheel/colorwheel.html",
    width: 1120,
    height: 860
  }
};

function registerContextMenus() {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({
      id: MENU_ROOT_ID,
      title: "TechUtil",
      contexts: ["page", "link", "selection"],
      documentUrlPatterns: ["http://*/*", "https://*/*"]
    });

    chrome.contextMenus.create({
      id: MENU_SHAREPOINT_LS_ID,
      parentId: MENU_ROOT_ID,
      title: "SharePoint: ls -lR (HTML)",
      contexts: ["page", "link", "selection"],
      documentUrlPatterns: ["http://*/*", "https://*/*"]
    });

    chrome.contextMenus.create({
      id: MENU_WEBDEV_ID,
      parentId: MENU_ROOT_ID,
      title: "Webdev Utils",
      contexts: ["page", "link", "selection"],
      documentUrlPatterns: ["http://*/*", "https://*/*"]
    });

    chrome.contextMenus.create({
      id: MENU_WEBDEV_RULER_ID,
      parentId: MENU_WEBDEV_ID,
      title: "CSS Length Ruler (px, em, ex...)",
      contexts: ["page", "link", "selection"],
      documentUrlPatterns: ["http://*/*", "https://*/*"]
    });

    chrome.contextMenus.create({
      id: MENU_WEBDEV_COLORWHEEL_ID,
      parentId: MENU_WEBDEV_ID,
      title: "Color Wheel & Palette",
      contexts: ["page", "link", "selection"],
      documentUrlPatterns: ["http://*/*", "https://*/*"]
    });
  });
}

chrome.runtime.onInstalled.addListener(registerContextMenus);
chrome.runtime.onStartup.addListener(registerContextMenus);

async function openUtilityPage(utilityId) {
  const cfg = UTILITY_PAGES[utilityId];
  if (!cfg) {
    throw new Error(`Unknown utility page: ${utilityId}`);
  }
  const url = chrome.runtime.getURL(cfg.path);
  await chrome.windows.create({
    url,
    type: "normal",
    width: cfg.width,
    height: cfg.height,
    focused: true
  });
}

async function runSharePointLs(tabId) {
  let webAbsoluteUrl = null;

  // Read _spPageContextInfo from the page MAIN world when available.
  try {
    const mainResults = await chrome.scripting.executeScript({
      target: { tabId },
      world: "MAIN",
      func: () => {
        try {
          return (
            (window._spPageContextInfo &&
              window._spPageContextInfo.webAbsoluteUrl) ||
            null
          );
        } catch (_err) {
          return null;
        }
      }
    });
    if (mainResults && mainResults[0] && mainResults[0].result) {
      webAbsoluteUrl = mainResults[0].result;
    }
  } catch (err) {
    console.warn("TechUtil: unable to read MAIN world context:", err);
  }

  // Inject the scanner into the ISOLATED world and start scanning.
  await chrome.scripting.executeScript({
    target: { tabId },
    world: "ISOLATED",
    files: ["utilities/sharepoint-ls/scanner.js"]
  });

  await chrome.scripting.executeScript({
    target: { tabId },
    world: "ISOLATED",
    args: [webAbsoluteUrl],
    func: (siteUrl) => {
      if (typeof window.__techUtilRunSharePointLs === "function") {
        window.__techUtilRunSharePointLs(siteUrl);
      }
    }
  });
}

chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (UTILITY_PAGES[info.menuItemId]) {
    openUtilityPage(info.menuItemId).catch((err) => {
      console.error("TechUtil: failed to open utility page:", err);
    });
    return;
  }

  if (!tab || typeof tab.id !== "number") {
    return;
  }

  if (info.menuItemId === MENU_SHAREPOINT_LS_ID) {
    runSharePointLs(tab.id).catch((err) => {
      console.error("TechUtil: failed to launch SharePoint ls -lR:", err);
    });
  }
});

async function storeReportAndOpenTab(reportData) {
  const reportId = `sp_ls_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

  // Prune older reports so chrome.storage.local does not grow unbounded.
  const allItems = await chrome.storage.local.get(null);
  const existingKeys = Object.keys(allItems)
    .filter((k) => k.startsWith("sp_ls_"))
    .sort();

  if (existingKeys.length >= MAX_STORED_REPORTS) {
    const keysToRemove = existingKeys.slice(
      0,
      existingKeys.length - MAX_STORED_REPORTS + 1
    );
    await chrome.storage.local.remove(keysToRemove);
  }

  await chrome.storage.local.set({ [reportId]: reportData });

  const viewerUrl = chrome.runtime.getURL(
    `utilities/sharepoint-ls/viewer.html?id=${encodeURIComponent(reportId)}`
  );
  await chrome.tabs.create({ url: viewerUrl });
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (!message || typeof message.type !== "string") {
    return false;
  }

  if (message.type === "SHAREPOINT_LS_RESULT") {
    storeReportAndOpenTab(message.payload)
      .then(() => sendResponse({ ok: true }))
      .catch((err) => {
        console.error("TechUtil: failed to open report tab:", err);
        sendResponse({ ok: false, error: err.message });
      });
    return true;
  }

  if (message.type === "RUN_UTILITY") {
    if (UTILITY_PAGES[message.utility]) {
      openUtilityPage(message.utility)
        .then(() => sendResponse({ ok: true }))
        .catch((err) => sendResponse({ ok: false, error: err.message }));
      return true;
    }

    if (message.utility === MENU_SHAREPOINT_LS_ID) {
      chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
        const activeTab = tabs && tabs[0];
        if (!activeTab || typeof activeTab.id !== "number") {
          sendResponse({ ok: false, error: "No active tab found." });
          return;
        }
        runSharePointLs(activeTab.id)
          .then(() => sendResponse({ ok: true }))
          .catch((err) => sendResponse({ ok: false, error: err.message }));
      });
      return true;
    }
  }

  return false;
});
