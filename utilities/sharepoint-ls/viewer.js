// Viewer script for rendering SharePoint listing reports in an extension tab.

function formatDate(isoStr) {
  if (!isoStr) {
    return "-";
  }
  return isoStr.slice(0, 16).replace("T", " ");
}

function formatSize(bytes) {
  const num = Number(bytes || 0);
  if (num < 1024) {
    return `${num} B`;
  }
  const units = ["KB", "MB", "GB", "TB"];
  let value = num / 1024;
  let idx = 0;
  while (value >= 1024 && idx < units.length - 1) {
    value /= 1024;
    idx++;
  }
  return `${value.toFixed(value >= 100 ? 0 : 1)} ${units[idx]}`;
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function createLink(className, href, text) {
  const link = document.createElement("a");
  link.className = className;
  link.href = href;
  link.target = "_blank";
  link.rel = "noopener noreferrer";
  link.textContent = text;
  return link;
}

function createBadge(type) {
  const span = document.createElement("span");
  span.className = type === "DIR" ? "badge badge-dir" : "badge badge-file";
  span.textContent = type;
  return span;
}

function formatBlockSummary(dirCount, fileCount) {
  const parts = [];
  if (dirCount > 0) {
    parts.push(`${dirCount} ${dirCount === 1 ? "folder" : "folders"}`);
  }
  if (fileCount > 0) {
    parts.push(`${fileCount} ${fileCount === 1 ? "file" : "files"}`);
  }
  return parts.length ? parts.join(", ") : "empty";
}

function renderReport(report) {
  const titleEl = document.getElementById("report-title");
  const metaEl = document.getElementById("report-meta");
  const container = document.getElementById("listing-container");

  document.title = `SharePoint: ${report.entityName}`;
  titleEl.textContent = report.entityName;

  metaEl.textContent = "";
  const dirPill = document.createElement("span");
  dirPill.className = "stat-pill";
  dirPill.textContent = `${report.dirCount} folders`;

  const filePill = document.createElement("span");
  filePill.className = "stat-pill";
  filePill.textContent = `${report.fileCount} files`;

  const dateSpan = document.createElement("span");
  dateSpan.textContent = `Generated ${formatDate(report.generatedAt)} UTC`;

  metaEl.appendChild(dirPill);
  metaEl.appendChild(filePill);
  metaEl.appendChild(dateSpan);
  metaEl.appendChild(createLink("", report.siteUrl, report.siteUrl));

  const fragment = document.createDocumentFragment();

  for (const block of report.blocks) {
    const blkEl = document.createElement("section");
    blkEl.className = "blk";
    blkEl.dataset.dir = block.displayPath;

    const headerEl = document.createElement("div");
    headerEl.className = "blk-header";

    const collapseBtn = document.createElement("button");
    collapseBtn.type = "button";
    collapseBtn.className = "collapse-btn";
    collapseBtn.title = "Collapse or expand folder";
    collapseBtn.textContent = "-";
    collapseBtn.addEventListener("click", () => {
      const collapsed = blkEl.classList.toggle("collapsed");
      collapseBtn.textContent = collapsed ? "+" : "-";
    });

    const countEl = document.createElement("span");
    countEl.className = "blk-count";
    countEl.textContent = block.error
      ? "error"
      : formatBlockSummary(block.dirs.length, block.files.length);

    headerEl.appendChild(collapseBtn);
    headerEl.appendChild(createLink("hdr", block.url, block.displayPath));
    headerEl.appendChild(countEl);
    blkEl.appendChild(headerEl);

    const bodyEl = document.createElement("div");
    bodyEl.className = "blk-body";

    if (block.error) {
      const errEl = document.createElement("div");
      errEl.className = "ln err-msg";
      errEl.textContent = block.error;
      bodyEl.appendChild(errEl);
      blkEl.appendChild(bodyEl);
      fragment.appendChild(blkEl);
      continue;
    }

    if (block.dirs.length === 0 && block.files.length === 0) {
      const emptyEl = document.createElement("div");
      emptyEl.className = "empty-msg";
      emptyEl.textContent = "Empty folder";
      bodyEl.appendChild(emptyEl);
      blkEl.appendChild(bodyEl);
      fragment.appendChild(blkEl);
      continue;
    }

    const table = document.createElement("table");
    table.className = "items-table";

    const thead = document.createElement("thead");
    thead.innerHTML =
      '<tr><th class="col-type">Type</th><th>Name</th><th class="col-size">Size</th><th class="col-date">Modified</th><th class="col-author">Modified by</th></tr>';
    table.appendChild(thead);

    const tbody = document.createElement("tbody");

    for (const dir of block.dirs) {
      const row = document.createElement("tr");
      row.className = "ln";

      const typeTd = document.createElement("td");
      typeTd.className = "col-type";
      typeTd.appendChild(createBadge("DIR"));

      const nameTd = document.createElement("td");
      nameTd.appendChild(createLink("dir", dir.url, `${dir.name}/`));

      const sizeTd = document.createElement("td");
      sizeTd.className = "col-size";
      sizeTd.textContent = "-";

      const dateTd = document.createElement("td");
      dateTd.className = "col-date";
      dateTd.textContent = formatDate(dir.modified);

      const authorTd = document.createElement("td");
      authorTd.className = "col-author";
      authorTd.textContent = "-";

      row.appendChild(typeTd);
      row.appendChild(nameTd);
      row.appendChild(sizeTd);
      row.appendChild(dateTd);
      row.appendChild(authorTd);
      tbody.appendChild(row);
    }

    for (const file of block.files) {
      const row = document.createElement("tr");
      row.className = "ln";

      const typeTd = document.createElement("td");
      typeTd.className = "col-type";
      typeTd.appendChild(createBadge("FILE"));

      const nameTd = document.createElement("td");
      nameTd.appendChild(createLink("file", file.url, file.name));

      const sizeTd = document.createElement("td");
      sizeTd.className = "col-size";
      sizeTd.textContent = formatSize(file.size);
      sizeTd.title = `${Number(file.size || 0).toLocaleString("en-US")} bytes`;

      const dateTd = document.createElement("td");
      dateTd.className = "col-date";
      dateTd.textContent = formatDate(file.modified);

      const authorTd = document.createElement("td");
      authorTd.className = "col-author";
      authorTd.textContent = file.author || "-";

      row.appendChild(typeTd);
      row.appendChild(nameTd);
      row.appendChild(sizeTd);
      row.appendChild(dateTd);
      row.appendChild(authorTd);
      tbody.appendChild(row);
    }

    table.appendChild(tbody);
    bodyEl.appendChild(table);
    blkEl.appendChild(bodyEl);
    fragment.appendChild(blkEl);
  }

  container.textContent = "";
  container.appendChild(fragment);
}

function setupFilter() {
  const input = document.getElementById("filter-input");
  const statusEl = document.getElementById("status-count");
  const blocks = [...document.querySelectorAll(".blk")];

  function applyFilter() {
    const terms = input.value
      .trim()
      .toLowerCase()
      .split(/\s+/)
      .filter(Boolean);

    let visible = 0;
    let total = 0;

    for (const blk of blocks) {
      const dirText = (blk.dataset.dir || "").toLowerCase();
      const lines = blk.querySelectorAll(".ln");
      let blkVisible = 0;

      for (const line of lines) {
        total++;
        const combined = `${dirText} ${line.textContent.toLowerCase()}`;
        const matches =
          !terms.length || terms.every((term) => combined.includes(term));
        line.style.display = matches ? "" : "none";
        if (matches) {
          blkVisible++;
          visible++;
        }
      }

      const dirMatches =
        !terms.length || terms.every((term) => dirText.includes(term));
      blk.style.display =
        blkVisible > 0 || (dirMatches && lines.length === 0) ? "" : "none";
    }

    statusEl.textContent = terms.length
      ? `${visible} / ${total} matching items`
      : `${total} items`;
  }

  input.addEventListener("input", applyFilter);
  applyFilter();
}

function buildPlainText(report) {
  const lines = [
    `# SharePoint Listing: ${report.entityName} (${report.dirCount} folders, ${report.fileCount} files) - ${formatDate(
      report.generatedAt
    )} UTC - ${report.siteUrl}`,
    ""
  ];

  for (const block of report.blocks) {
    lines.push(`${block.displayPath}:`);
    if (block.error) {
      lines.push(`  [${block.error}]`);
      lines.push("");
      continue;
    }
    for (const d of block.dirs) {
      lines.push(
        `DIR   ${"-".padStart(10, " ")}  ${formatDate(d.modified).padEnd(
          16,
          " "
        )}  ${d.name}/`
      );
    }
    for (const f of block.files) {
      const sz = formatSize(f.size).padStart(10, " ");
      lines.push(
        `FILE  ${sz}  ${formatDate(f.modified).padEnd(16, " ")}  ${
          f.name
        }  [${f.author || "-"}]`
      );
    }
    lines.push("");
  }

  return lines.join("\n");
}

function buildStandaloneHtml(report) {
  const blocksHtml = report.blocks
    .map((block) => {
      const summary = block.error
        ? "error"
        : formatBlockSummary(block.dirs.length, block.files.length);

      let bodyHtml = "";
      if (block.error) {
        bodyHtml = `<div class="ln err-msg">${escapeHtml(block.error)}</div>`;
      } else if (block.dirs.length === 0 && block.files.length === 0) {
        bodyHtml = '<div class="empty-msg">Empty folder</div>';
      } else {
        const rows = [];
        for (const d of block.dirs) {
          rows.push(
            `<tr class="ln"><td class="col-type"><span class="badge badge-dir">DIR</span></td><td><a class="dir" href="${escapeHtml(
              d.url
            )}" target="_blank" rel="noopener noreferrer">${escapeHtml(
              d.name
            )}/</a></td><td class="col-size">-</td><td class="col-date">${escapeHtml(
              formatDate(d.modified)
            )}</td><td class="col-author">-</td></tr>`
          );
        }
        for (const f of block.files) {
          rows.push(
            `<tr class="ln"><td class="col-type"><span class="badge badge-file">FILE</span></td><td><a class="file" href="${escapeHtml(
              f.url
            )}" target="_blank" rel="noopener noreferrer">${escapeHtml(
              f.name
            )}</a></td><td class="col-size" title="${Number(
              f.size || 0
            )} bytes">${escapeHtml(
              formatSize(f.size)
            )}</td><td class="col-date">${escapeHtml(
              formatDate(f.modified)
            )}</td><td class="col-author">${escapeHtml(
              f.author || "-"
            )}</td></tr>`
          );
        }
        bodyHtml = `<table class="items-table"><thead><tr><th class="col-type">Type</th><th>Name</th><th class="col-size">Size</th><th class="col-date">Modified</th><th class="col-author">Modified by</th></tr></thead><tbody>${rows.join(
          ""
        )}</tbody></table>`;
      }

      return `<section class="blk" data-dir="${escapeHtml(
        block.displayPath
      )}"><div class="blk-header"><a class="hdr" href="${escapeHtml(
        block.url
      )}" target="_blank" rel="noopener noreferrer">${escapeHtml(
        block.displayPath
      )}</a><span class="blk-count">${escapeHtml(
        summary
      )}</span></div><div class="blk-body">${bodyHtml}</div></section>`;
    })
    .join("\n");

  const inlineCss =
    "*{box-sizing:border-box}body{margin:0;font:14px/1.5 -apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#1f2328;background:#f6f8fa}.page-header{background:#fff;border-top:4px solid #f97316;border-bottom:1px solid #d8dee4;padding:16px 24px}.page-header h1{margin:0;font-size:18px}.report-meta{margin-top:4px;font-size:12.5px;color:#656d76;display:flex;gap:12px;flex-wrap:wrap}.report-meta a{color:#0969da;text-decoration:none}.toolbar{position:sticky;top:0;background:rgba(255,255,255,.96);border-bottom:1px solid #d8dee4;padding:10px 24px;display:flex;gap:12px;align-items:center}#q{font:13.5px sans-serif;padding:7px 12px;width:380px;max-width:95vw;border:1px solid #d8dee4;border-radius:6px}#st{font-size:12.5px;color:#656d76}.listing{max-width:1400px;margin:18px auto 36px;padding:0 24px;display:flex;flex-direction:column;gap:14px}.blk{background:#fff;border:1px solid #d8dee4;border-radius:8px;overflow:hidden}.blk-header{display:flex;align-items:center;gap:10px;padding:9px 14px;background:#f6f8fa;border-bottom:1px solid #eaeef2}a.hdr{color:#1f2328;font-weight:600;text-decoration:none}a.hdr:hover{color:#0969da;text-decoration:underline}.blk-count{margin-left:auto;font-size:12px;color:#656d76}.items-table{width:100%;border-collapse:collapse;font-size:13.5px}.items-table th{text-align:left;font-size:11.5px;text-transform:uppercase;color:#656d76;padding:6px 14px;border-bottom:1px solid #eaeef2}.items-table td{padding:6px 14px;border-bottom:1px solid #eaeef2}.items-table tr:last-child td{border-bottom:none}.items-table tbody tr:hover{background:#f6f8fa}.col-type{width:68px}.col-size{text-align:right;width:110px;white-space:nowrap}.col-date{width:155px;white-space:nowrap;color:#656d76}.col-author{width:210px;color:#656d76}.badge{display:inline-block;min-width:42px;text-align:center;font-size:11px;font-weight:700;padding:1px 6px;border-radius:4px;border:1px solid transparent}.badge-dir{background:#fff7ed;color:#c2410c;border-color:#fed7aa}.badge-file{background:#eff6ff;color:#1d4ed8;border-color:#bfdbfe}a.dir{color:#1f2328;font-weight:600;text-decoration:none}a.file{color:#0969da;text-decoration:none}a.dir:hover,a.file:hover{text-decoration:underline}.empty-msg{padding:10px 14px;color:#656d76;font-style:italic}.err-msg{padding:10px 14px;background:#ffebe9;color:#cf222e}";

  const filterScript =
    'const q=document.getElementById("q"),st=document.getElementById("st"),blks=[...document.querySelectorAll(".blk")];function run(){const terms=q.value.trim().toLowerCase().split(/\\s+/).filter(Boolean);let vis=0,tot=0;for(const b of blks){const dirTxt=(b.dataset.dir||"").toLowerCase(),lines=b.querySelectorAll(".ln");let bVis=0;for(const l of lines){tot++;const txt=dirTxt+" "+l.textContent.toLowerCase(),ok=!terms.length||terms.every(t=>txt.includes(t));l.style.display=ok?"":"none";if(ok){bVis++;vis++}}const dirMatch=!terms.length||terms.every(t=>dirTxt.includes(t));b.style.display=(bVis>0||(dirMatch&&lines.length===0))?"":"none"}st.textContent=terms.length?(vis+" / "+tot+" matching items"):(tot+" items")}q.addEventListener("input",run);run();';

  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>SharePoint: ${escapeHtml(
    report.entityName
  )}</title><style>${inlineCss}</style></head><body><header class="page-header"><h1>${escapeHtml(
    report.entityName
  )}</h1><div class="report-meta"><span>${report.dirCount} folders</span><span>${
    report.fileCount
  } files</span><span>Generated ${escapeHtml(
    formatDate(report.generatedAt)
  )} UTC</span><a href="${escapeHtml(
    report.siteUrl
  )}" target="_blank" rel="noopener noreferrer">${escapeHtml(
    report.siteUrl
  )}</a></div></header><div class="toolbar"><input id="q" type="search" placeholder="Filter by folder, file, date, or author..." autofocus><span id="st"></span></div><main class="listing">${blocksHtml}</main><script>${filterScript}<\/script></body></html>`;
}

function setupActions(report) {
  const toggleAllBtn = document.getElementById("toggle-all-btn");
  const copyBtn = document.getElementById("copy-text-btn");
  const downloadBtn = document.getElementById("download-html-btn");
  let allCollapsed = false;

  toggleAllBtn.addEventListener("click", () => {
    allCollapsed = !allCollapsed;
    const blocks = document.querySelectorAll(".blk");
    for (const blk of blocks) {
      blk.classList.toggle("collapsed", allCollapsed);
      const btn = blk.querySelector(".collapse-btn");
      if (btn) {
        btn.textContent = allCollapsed ? "+" : "-";
      }
    }
    toggleAllBtn.textContent = allCollapsed ? "Expand all" : "Collapse all";
  });

  copyBtn.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(buildPlainText(report));
      copyBtn.textContent = "Copied!";
      setTimeout(() => {
        copyBtn.textContent = "Copy text";
      }, 1500);
    } catch (_err) {
      copyBtn.textContent = "Copy failed";
      setTimeout(() => {
        copyBtn.textContent = "Copy text";
      }, 2000);
    }
  });

  downloadBtn.addEventListener("click", () => {
    const html = buildStandaloneHtml(report);
    const blob = new Blob([html], { type: "text/html;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `sharepoint-listing_${report.entityName.replace(
      /[^a-zA-Z0-9._-]+/g,
      "_"
    )}.html`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  });
}

async function init() {
  const params = new URLSearchParams(location.search);
  const reportId = params.get("id");
  const titleEl = document.getElementById("report-title");

  if (!reportId) {
    titleEl.textContent = "Error: missing report ID.";
    return;
  }

  const stored = await chrome.storage.local.get(reportId);
  const report = stored && stored[reportId];

  if (!report) {
    titleEl.textContent =
      "Error: report not found or expired. Re-run SharePoint ls -lR from the source page.";
    return;
  }

  renderReport(report);
  setupFilter();
  setupActions(report);
}

init();
