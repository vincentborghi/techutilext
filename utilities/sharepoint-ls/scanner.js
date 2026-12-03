// SharePoint recursive listing (ls -lR) scanner injected into the active tab.

(function () {
  if (window.__techUtilRunSharePointLs) {
    return;
  }

  let isRunning = false;

  function encodeODataPath(path) {
    return encodeURIComponent(path.replace(/'/g, "''"));
  }

  function buildFullUrl(serverRelativePath) {
    return (
      location.origin +
      serverRelativePath.split("/").map(encodeURIComponent).join("/")
    );
  }

  function createToast(onCancel) {
    const container = document.createElement("div");
    container.id = "techutil-sp-ls-toast";
    container.style.cssText = [
      "position:fixed",
      "top:12px",
      "right:12px",
      "z-index:2147483647",
      "background:#1e1e1e",
      "color:#ffffff",
      "padding:10px 14px",
      "border-radius:6px",
      "font:13px/1.4 Consolas,Menlo,monospace",
      "box-shadow:0 4px 12px rgba(0,0,0,0.35)",
      "display:flex",
      "align-items:center",
      "gap:12px",
      "border-left:4px solid #f97316"
    ].join(";");

    const textEl = document.createElement("span");
    textEl.textContent = "SP ls -lR: starting...";

    const cancelBtn = document.createElement("button");
    cancelBtn.type = "button";
    cancelBtn.textContent = "Cancel";
    cancelBtn.style.cssText = [
      "background:#333",
      "color:#fff",
      "border:1px solid #555",
      "border-radius:4px",
      "padding:2px 8px",
      "cursor:pointer",
      "font:12px Consolas,Menlo,monospace"
    ].join(";");
    cancelBtn.addEventListener("click", onCancel);

    container.appendChild(textEl);
    container.appendChild(cancelBtn);
    document.body.appendChild(container);

    return {
      setText(msg) {
        textEl.textContent = msg;
      },
      hideCancel() {
        cancelBtn.style.display = "none";
      },
      removeAfter(ms) {
        setTimeout(() => {
          container.remove();
        }, ms);
      }
    };
  }

  window.__techUtilRunSharePointLs = async function (detectedWebAbsoluteUrl) {
    if (isRunning) {
      return;
    }
    isRunning = true;

    const abortController = new AbortController();
    let cancelled = false;

    const toast = createToast(() => {
      cancelled = true;
      abortController.abort();
      toast.setText("SP ls -lR: cancelling...");
      toast.hideCancel();
    });

    try {
      const searchParams = new URLSearchParams(location.search);
      const siteUrl = (
        detectedWebAbsoluteUrl ||
        location.origin + location.pathname.split("/").slice(0, 3).join("/")
      ).replace(/\/+$/, "");

      const siteRelPath = new URL(siteUrl).pathname.replace(/\/+$/, "");
      const pathname = decodeURIComponent(location.pathname);
      const idParam = searchParams.get("id");
      const isSiteWide =
        !idParam &&
        (/\/_layouts\//i.test(pathname) ||
          /\/SitePages\//i.test(pathname) ||
          pathname.replace(/\/+$/, "").toLowerCase() ===
            siteRelPath.toLowerCase());

      const headers = { Accept: "application/json;odata=nometadata" };
      const blocks = [];
      let dirCount = 0;
      let fileCount = 0;

      async function walk(relPath, displayPath, isLibraryRoot) {
        if (cancelled) {
          return;
        }

        dirCount++;
        toast.setText(
          `SP ls -lR: scanning... (${dirCount} dirs, ${fileCount} files)`
        );

        const apiUrl = `${siteUrl}/_api/web/GetFolderByServerRelativePath(decodedurl='${encodeODataPath(
          relPath
        )}')?$expand=Folders,Files,Files/ModifiedBy`;

        let data;
        try {
          const response = await fetch(apiUrl, {
            headers,
            credentials: "same-origin",
            signal: abortController.signal
          });
          if (!response.ok) {
            blocks.push({
              displayPath,
              url: buildFullUrl(relPath),
              error: `ERROR ${response.status} ${response.statusText}`,
              dirs: [],
              files: []
            });
            return;
          }
          data = await response.json();
        } catch (err) {
          if (cancelled || err.name === "AbortError") {
            return;
          }
          blocks.push({
            displayPath,
            url: buildFullUrl(relPath),
            error: `FETCH ERROR: ${err.message}`,
            dirs: [],
            files: []
          });
          return;
        }

        const dirs = (data.Folders || [])
          .filter((f) => !(isLibraryRoot && f.Name === "Forms"))
          .sort((a, b) => a.Name.localeCompare(b.Name));

        const files = (data.Files || []).sort((a, b) =>
          a.Name.localeCompare(b.Name)
        );

        const dirEntries = dirs.map((d) => ({
          name: d.Name,
          url: buildFullUrl(d.ServerRelativeUrl),
          modified: d.TimeLastModified || null
        }));

        const fileEntries = files.map((f) => {
          fileCount++;
          return {
            name: f.Name,
            url: buildFullUrl(f.ServerRelativeUrl),
            size: Number(f.Length || 0),
            modified: f.TimeLastModified || null,
            author:
              f.ModifiedBy && f.ModifiedBy.Title ? f.ModifiedBy.Title : "-"
          };
        });

        blocks.push({
          displayPath,
          url: buildFullUrl(relPath),
          error: null,
          dirs: dirEntries,
          files: fileEntries
        });

        for (const d of dirs) {
          if (cancelled) {
            return;
          }
          const nextDisplay =
            displayPath === "." ? `./${d.Name}` : `${displayPath}/${d.Name}`;
          await walk(d.ServerRelativeUrl, nextDisplay, false);
        }
      }

      let entityName = "sharepoint";

      if (isSiteWide) {
        const libsUrl = `${siteUrl}/_api/web/lists?$select=Title,BaseTemplate,RootFolder/ServerRelativeUrl&$expand=RootFolder&$filter=Hidden eq false and (BaseTemplate eq 101 or BaseTemplate eq 109 or BaseTemplate eq 119)`;
        const libsResp = await fetch(libsUrl, {
          headers,
          credentials: "same-origin",
          signal: abortController.signal
        });

        if (!libsResp.ok) {
          toast.hideCancel();
          toast.setText(
            `SP ls -lR: ERROR ${libsResp.status} (not a SharePoint site or access denied)`
          );
          toast.removeAfter(5000);
          return;
        }

        const libsJson = await libsResp.json();
        const libs = (libsJson.value || []).sort((a, b) =>
          a.Title.localeCompare(b.Title)
        );

        for (const lib of libs) {
          if (cancelled) {
            break;
          }
          if (lib.RootFolder && lib.RootFolder.ServerRelativeUrl) {
            await walk(
              lib.RootFolder.ServerRelativeUrl,
              `./${lib.Title}`,
              true
            );
          }
        }
        entityName = "SITE_" + (siteRelPath.split("/").pop() || "root");
      } else {
        const relPath = (
          idParam || pathname.replace(/\/Forms\/.*$/i, "")
        ).replace(/\/+$/, "");
        await walk(relPath, ".", !idParam);
        entityName = relPath.split("/").pop() || "folder";
      }

      if (cancelled) {
        toast.hideCancel();
        toast.setText("SP ls -lR: Cancelled");
        toast.removeAfter(2500);
        return;
      }

      toast.hideCancel();
      toast.setText(
        `SP ls -lR: Done (${dirCount} dirs, ${fileCount} files) - opening tab...`
      );

      const payload = {
        entityName,
        siteUrl,
        sourceUrl: location.href,
        generatedAt: new Date().toISOString(),
        dirCount,
        fileCount,
        blocks
      };

      const resp = await chrome.runtime.sendMessage({
        type: "SHAREPOINT_LS_RESULT",
        payload
      });

      if (!resp || !resp.ok) {
        toast.setText(
          `SP ls -lR: Failed to open tab (${(resp && resp.error) || "unknown error"})`
        );
        toast.removeAfter(6000);
        return;
      }

      toast.setText(`SP ls -lR: Done (${dirCount} dirs, ${fileCount} files)`);
      toast.removeAfter(4000);
    } catch (err) {
      toast.hideCancel();
      if (cancelled || err.name === "AbortError") {
        toast.setText("SP ls -lR: Cancelled");
        toast.removeAfter(2500);
      } else {
        toast.setText(`SP ls -lR: ERROR (${err.message})`);
        toast.removeAfter(6000);
      }
    } finally {
      isRunning = false;
    }
  };
})();
