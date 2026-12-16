// Popup script for TechUtil toolbar action.

const statusEl = document.getElementById("popup-status");
const utilityButtons = document.querySelectorAll(".util-btn[data-utility]");

for (const btn of utilityButtons) {
  btn.addEventListener("click", () => {
    const utility = btn.dataset.utility;
    statusEl.textContent = "";
    chrome.runtime.sendMessage(
      { type: "RUN_UTILITY", utility },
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
}
