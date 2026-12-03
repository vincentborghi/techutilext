// Viewer script for rendering SharePoint ls -lR reports in an extension tab.

function formatDate(isoStr) {
  if (!isoStr) {
    return "---- -- -- --:--";
  }
  return isoStr.slice(0, 16).replace("T", " ");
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

function renderReport(report) {
  const titleEl = document.getElementById("report-title");
  const container = document.getElementById("listing-container");

  document.title = `ls -lR ${report.entityName}`;

  titleEl.textContent = "";
  titleEl.appendChild(
    document.createTextNode(
      `ls -lR: ${report.entityName} (${report.dirCount} dirs, ${report.fileCount} files) - ${formatDate(
        report.generatedAt
      )} UTC - `
    )
  );
  titleEl.appendChild(createLink("file", report.siteUrl, report.siteUrl));

  const fragment = document.createDocumentFragment();

  for (const block of report.blocks) {
    const blkEl = document.createElement("div");
    blkEl.className = "blk";
    blkEl.dataset.dir = block.displayPath;

    const headerEl = document.createElement("div");
    headerEl.className = "lh";
    headerEl.appendChild(createLink("hdr", block.url, block.displayPath));
    headerEl.appendChild(document.createTextNode(":"));
    blkEl.appendChild(headerEl);

    if (block.error) {
      const errEl = document.createElement("div");
      errEl.className = "ln err";
      errEl.textContent = `  [${block.error}]`;
      blkEl.appendChild(errEl);
      fragment.appendChild(blkEl);
      continue;
    }

    const totalEl = document.createElement("div");
    totalEl.className = "lt meta";
    totalEl.textContent = `total ${block.dirs.length + block.files.length}`;
    blkEl.appendChild(totalEl);

    for (const dir of block.dirs) {
      const lineEl = document.createElement("div");
      lineEl.className = "ln";

      const metaEl = document.createElement("span");
      metaEl.className = "meta";
      metaEl.textContent = `drwxr-xr-x ${"-".padStart(10, " ")}  ${formatDate(
        dir.modified
      )}`;

      lineEl.appendChild(metaEl);
      lineEl.appendChild(document.createTextNode("  "));
      lineEl.appendChild(createLink("dir", dir.url, `${dir.name}/`));
      blkEl.appendChild(lineEl);
    }

    for (const file of block.files) {
      const lineEl = document.createElement("div");
      lineEl.className = "ln";

      const sizeStr = String(file.size || 0).padStart(10, " ");
      const metaEl = document.createElement("span");
      metaEl.className = "meta";
      metaEl.textContent = `-rw-r--r-- ${sizeStr}  ${formatDate(
        file.modified
      )}`;

      const authorEl = document.createElement("span");
      authorEl.className = "meta";
      authorEl.textContent = `[${file.author || "-"}]`;

      lineEl.appendChild(metaEl);
      lineEl.appendChild(document.createTextNode("  "));
      lineEl.appendChild(createLink("file", file.url, file.name));
      lineEl.appendChild(document.createTextNode("  "));
      lineEl.appendChild(authorEl);
      blkEl.appendChild(lineEl);
    }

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
    `# ls -lR: ${report.entityName} (${report.dirCount} dirs, ${report.fileCount} files) - ${formatDate(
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
    lines.push(`total ${block.dirs.length + block.files.length}`);
    for (const d of block.dirs) {
      lines.push(
        `drwxr-xr-x ${"-".padStart(10, " ")}  ${formatDate(d.modified)}  ${d.name}/`
      );
    }
    for (const f of block.files) {
      const sz = String(f.size || 0).padStart(10, " ");
      lines.push(
        `-rw-r--r-- ${sz}  ${formatDate(f.modified)}  ${f.name}  [${f.author || "-"}]`
      );
    }
    lines.push("");
  }

  return lines.join("\n");
}

function buildStandaloneHtml(report) {
  const blocksHtml = report.blocks
    .map((block) => {
      const parts = [
        `<div class="lh"><a class="hdr" href="${escapeHtml(
          block.url
        )}" target="_blank">${escapeHtml(block.displayPath)}</a>:</div>`
      ];
      if (block.error) {
        parts.push(`<div class="ln">  [${escapeHtml(block.error)}]</div>`);
      } else {
        parts.push(
          `<div class="lt meta">total ${block.dirs.length + block.files.length}</div>`
        );
        for (const d of block.dirs) {
          parts.push(
            `<div class="ln"><span class="meta">drwxr-xr-x ${"-".padStart(
              10,
              " "
            )}  ${formatDate(d.modified)}</span>  <a class="dir" href="${escapeHtml(
              d.url
            )}" target="_blank">${escapeHtml(d.name)}/</a></div>`
          );
        }
        for (const f of block.files) {
          const sz = String(f.size || 0).padStart(10, " ");
          parts.push(
            `<div class="ln"><span class="meta">-rw-r--r-- ${sz}  ${formatDate(
              f.modified
            )}</span>  <a class="file" href="${escapeHtml(
              f.url
            )}" target="_blank">${escapeHtml(
              f.name
            )}</a>  <span class="meta">[${escapeHtml(
              f.author || "-"
            )}]</span></div>`
          );
        }
      }
      return `<div class="blk" data-dir="${escapeHtml(
        block.displayPath
      )}">${parts.join("\n")}</div>`;
    })
    .join("\n");

  const filterScript =
    'const q=document.getElementById("q"),st=document.getElementById("st"),blks=[...document.querySelectorAll(".blk")];function run(){const terms=q.value.trim().toLowerCase().split(/\\s+/).filter(Boolean);let vis=0,tot=0;for(const b of blks){const dirTxt=(b.dataset.dir||"").toLowerCase(),lines=b.querySelectorAll(".ln");let bVis=0;for(const l of lines){tot++;const txt=dirTxt+" "+l.textContent.toLowerCase(),ok=!terms.length||terms.every(t=>txt.includes(t));l.style.display=ok?"":"none";if(ok){bVis++;vis++}}const dirMatch=!terms.length||terms.every(t=>dirTxt.includes(t));b.style.display=(bVis>0||(dirMatch&&lines.length===0))?"":"none"}st.textContent=terms.length?(vis+" / "+tot+" matching items"):(tot+" items")}q.addEventListener("input",run);run();';

  return `<!doctype html><html><head><meta charset="utf-8"><title>ls -lR ${escapeHtml(
    report.entityName
  )}</title><style>body{font:13px/1.45 Consolas,Menlo,monospace;margin:0 20px 20px;color:#1f2328;background:#fff}h1{font-size:15px;margin:14px 0 8px}.bar{position:sticky;top:0;background:#fff;padding:10px 0;border-bottom:1px solid #d0d7de;margin-bottom:14px;display:flex;gap:10px;align-items:center;flex-wrap:wrap}#q{font:13px Consolas,Menlo,monospace;padding:6px 10px;width:380px;max-width:95vw;border:1px solid #8c959f;border-radius:5px}#st{color:#656d76;font-size:12px}.blk{margin-bottom:14px}.lh,.lt,.ln{white-space:pre-wrap}a{text-decoration:none}a:hover{text-decoration:underline}a.hdr{color:#111;font-weight:700}a.dir{color:#0969da;font-weight:700}a.file{color:#0550ae}.meta{color:#656d76}</style></head><body><h1>ls -lR: ${escapeHtml(
    report.entityName
  )} (${report.dirCount} dirs, ${report.fileCount} files) - ${formatDate(
    report.generatedAt
  )} UTC - <a href="${escapeHtml(report.siteUrl)}" target="_blank">${escapeHtml(
    report.siteUrl
  )}</a></h1><div class="bar"><input id="q" type="search" placeholder="Filter by folder, file, date, or author..." autofocus><span id="st"></span></div>${blocksHtml}<script>${filterScript}<\/script></body></html>`;
}

function setupActions(report) {
  const copyBtn = document.getElementById("copy-text-btn");
  const downloadBtn = document.getElementById("download-html-btn");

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
    link.download = `ls-lR_${report.entityName.replace(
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
