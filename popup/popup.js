// Popup script for TechUtil toolbar action.

const sharepointLsBtn = document.getElementById("btn-sharepoint-ls");
const statusEl = document.getElementById("popup-status");

sharepointLsBtn.addEventListener("click", () => {
  statusEl.textContent = "";
  chrome.runtime.sendMessage(
    { type: "RUN_UTILITY", utility: "sharepoint-ls" },
    (response) => {
      if (chrome.runtime.lastError) {
        statusEl.textContent = chrome.runtime.lastError.message;
        return;
      }
      if (!response || !response.ok) {
        statusEl.textContent =
          (response && response.error) || "Failed to run utility.";
        return;
      }
      window.close();
    }
  );
});
