(() => {
  "use strict";

  const PRESETS = {
    slide: "4, 1, 13, 7, 0, 2, 8, 11, 3",
    dup: "3, 1, 2, 2, 4, 2, 5",
    neg: "-4, 2.5, -1, 0, 2.5, 5, 1, 7",
    sorted: "1, 2, 3, 4, 5, 6, 7",
  };

  const MODES = {
    "strict-inc": {
      label: "Strictly Increasing (a < b)",
      cmp: (a, b) => a < b,
      isStrict: true,
      isDecreasing: false,
    },
    "non-dec": {
      label: "Non-Decreasing (a <= b)",
      cmp: (a, b) => a <= b,
      isStrict: false,
      isDecreasing: false,
    },
    "strict-dec": {
      label: "Strictly Decreasing (a > b)",
      cmp: (a, b) => a > b,
      isStrict: true,
      isDecreasing: true,
    },
    "non-inc": {
      label: "Non-Increasing (a >= b)",
      cmp: (a, b) => a >= b,
      isStrict: false,
      isDecreasing: true,
    },
  };

  const MAX_TREE_NODES = 1500;
  const MAX_RECONSTRUCTED_PATHS = 200;

  const state = {
    seq: [],
    mode: "strict-inc",
    treeResult: null,
    dpResult: null,
    bsResult: null,
    selectedSolutionIdx: null,
    selectedPathNodeIds: new Set(),
    // Viewport & zoom state
    viewBox: { x: 0, y: 0, w: 900, h: 480 },
    fullBounds: { x: 0, y: 0, w: 900, h: 480 },
    isDragging: false,
    dragStart: { x: 0, y: 0 },
    dragViewStart: { x: 0, y: 0 },
    // Animation state
    animTimer: null,
    visibleLimit: Infinity,
  };

  const el = {
    seqInput: document.getElementById("seqInput"),
    modeSelect: document.getElementById("modeSelect"),
    inputError: document.getElementById("inputError"),
    btnAnalyze: document.getElementById("btnAnalyze"),
    btnRandom: document.getElementById("btnRandom"),
    randCount: document.getElementById("randCount"),
    randMin: document.getElementById("randMin"),
    randMax: document.getElementById("randMax"),
    fileInput: document.getElementById("fileInput"),
    btnShowAllPaths: document.getElementById("btnShowAllPaths"),
    solutionCountBadge: document.getElementById("solutionCountBadge"),
    solutionList: document.getElementById("solutionList"),
    benchmarkTable: document.getElementById("benchmarkTable"),
    statLength: document.getElementById("statLength"),
    statSolutions: document.getElementById("statSolutions"),
    statVE: document.getElementById("statVE"),
    statLeaves: document.getElementById("statLeaves"),
    activePathLabel: document.getElementById("activePathLabel"),
    sequenceStrip: document.getElementById("sequenceStrip"),
    treeWarning: document.getElementById("treeWarning"),
    canvasViewport: document.getElementById("canvasViewport"),
    treeSvg: document.getElementById("treeSvg"),
    nodeInspector: document.getElementById("nodeInspector"),
    dpTable: document.getElementById("dpTable"),
    btnAnimPlay: document.getElementById("btnAnimPlay"),
    btnAnimStep: document.getElementById("btnAnimStep"),
    btnAnimReset: document.getElementById("btnAnimReset"),
    btnZoomIn: document.getElementById("btnZoomIn"),
    btnZoomOut: document.getElementById("btnZoomOut"),
    btnZoomReset: document.getElementById("btnZoomReset"),
    btnExportSvg: document.getElementById("btnExportSvg"),
    btnExportJson: document.getElementById("btnExportJson"),
  };

  function formatNum(n) {
    if (typeof n === "number" && Number.isFinite(n)) {
      return Number.isInteger(n) ? String(n) : String(n);
    }
    return String(n);
  }

  function parseSequence(raw) {
    const tokens = raw
      .replace(/[,;\n\r\t]+/g, " ")
      .trim()
      .split(/\s+/)
      .filter(Boolean);

    if (tokens.length === 0) {
      throw new Error("Urutan bilangan tidak boleh kosong.");
    }

    const result = [];
    for (const tok of tokens) {
      const num = Number(tok);
      if (!Number.isFinite(num)) {
        throw new Error(`Token "${tok}" bukan bilangan yang valid.`);
      }
      result.push(num);
    }
    return result;
  }

  // 1. Algoritma Tree (sesuai TG 02 Tree.pptx Slide 3)
  function buildLmisTree(seq, modeKey, maxNodes = MAX_TREE_NODES) {
    const cmp = MODES[modeKey].cmp;
    const t0 = performance.now();
    const n = seq.length;

    let nextId = 0;
    const root = {
      id: nextId++,
      value: null,
      index: -1,
      depth: 0,
      parent: null,
      children: [],
      onOptimalPath: false,
      x: 0,
      y: 0,
    };

    const allNodes = [root];
    let aborted = false;

    function expand(node) {
      if (aborted) return;
      for (let j = node.index + 1; j < n; j++) {
        if (node.index === -1 || cmp(node.value, seq[j])) {
          if (allNodes.length >= maxNodes) {
            aborted = true;
            return;
          }
          const child = {
            id: nextId++,
            value: seq[j],
            index: j,
            depth: node.depth + 1,
            parent: node,
            children: [],
            onOptimalPath: false,
            x: 0,
            y: 0,
          };
          node.children.push(child);
          allNodes.push(child);
          expand(child);
          if (aborted) return;
        }
      }
    }

    expand(root);

    if (aborted) {
      return {
        built: false,
        root: null,
        nodes: [],
        vertexCount: allNodes.length,
        edgeCount: allNodes.length - 1,
        leafCount: 0,
        internalCount: 0,
        height: 0,
        optimalPaths: [],
        elapsedMs: performance.now() - t0,
        truncatedReason: `Jumlah simpul tree melebihi batas visualisasi aman (${maxNodes} simpul). Hasil optimal tetap dihitung akurat menggunakan Dynamic Programming O(n²) dan Patience Sorting O(n log n).`,
      };
    }

    let maxDepth = 0;
    let leafCount = 0;
    let internalCount = 0;

    for (const node of allNodes) {
      if (node.depth > maxDepth) maxDepth = node.depth;
      if (node.children.length === 0) leafCount++;
      else internalCount++;
    }

    const optimalPaths = [];
    const pathBuf = [];

    function markOptimal(node) {
      if (node.index !== -1) pathBuf.push({ index: node.index, value: node.value, nodeId: node.id });
      let isOpt = false;
      if (node.children.length === 0) {
        if (node.depth === maxDepth && maxDepth > 0) {
          isOpt = true;
          optimalPaths.push([...pathBuf]);
        }
      } else {
        for (const child of node.children) {
          if (markOptimal(child)) isOpt = true;
        }
      }
      node.onOptimalPath = isOpt;
      if (node.index !== -1) pathBuf.pop();
      return isOpt;
    }

    markOptimal(root);

    return {
      built: true,
      root,
      nodes: allNodes,
      vertexCount: allNodes.length,
      edgeCount: allNodes.length - 1,
      leafCount,
      internalCount,
      height: maxDepth,
      optimalPaths,
      elapsedMs: performance.now() - t0,
      truncatedReason: null,
    };
  }

  // 2. Algoritma Dynamic Programming O(n^2)
  function solveDP(seq, modeKey, maxPaths = MAX_RECONSTRUCTED_PATHS) {
    const cmp = MODES[modeKey].cmp;
    const t0 = performance.now();
    const n = seq.length;

    const dp = new Array(n).fill(1);
    const counts = new Array(n).fill(1);
    const preds = Array.from({ length: n }, () => []);

    for (let i = 0; i < n; i++) {
      let best = 1;
      for (let j = 0; j < i; j++) {
        if (cmp(seq[j], seq[i])) {
          const cand = dp[j] + 1;
          if (cand > best) {
            best = cand;
            preds[i] = [j];
          } else if (cand === best) {
            preds[i].push(j);
          }
        }
      }
      dp[i] = best;
      if (preds[i].length > 0) {
        counts[i] = preds[i].reduce((acc, p) => acc + counts[p], 0);
      }
    }

    const maxLen = n > 0 ? Math.max(...dp) : 0;
    const endIndices = [];
    let totalOpt = 0;
    for (let i = 0; i < n; i++) {
      if (dp[i] === maxLen) {
        endIndices.push(i);
        totalOpt += counts[i];
      }
    }

    const canReachOpt = new Array(n).fill(false);
    for (const idx of endIndices) canReachOpt[idx] = true;

    const succs = Array.from({ length: n }, () => []);
    for (let i = n - 1; i >= 0; i--) {
      if (canReachOpt[i]) {
        for (const p of preds[i]) {
          canReachOpt[p] = true;
          succs[p].push(i);
        }
      }
    }
    for (const s of succs) s.sort((a, b) => a - b);

    const startIndices = [];
    for (let i = 0; i < n; i++) {
      if (canReachOpt[i] && dp[i] === 1) startIndices.push(i);
    }

    const optimalPaths = [];
    const buf = [];
    let truncated = false;

    function reconstruct(idx) {
      if (truncated) return;
      buf.push({ index: idx, value: seq[idx] });
      if (dp[idx] === maxLen) {
        if (optimalPaths.length >= maxPaths) {
          truncated = true;
        } else {
          optimalPaths.push([...buf]);
        }
      } else {
        for (const nxt of succs[idx]) {
          reconstruct(nxt);
          if (truncated) break;
        }
      }
      buf.pop();
    }

    for (const s of startIndices) {
      reconstruct(s);
      if (truncated) break;
    }

    return {
      maxLength: maxLen,
      dpTable: dp,
      countTable: counts,
      totalOptimalCount: totalOpt,
      optimalPaths,
      pathsTruncated: truncated || totalOpt > optimalPaths.length,
      elapsedMs: performance.now() - t0,
    };
  }

  // 3. Algoritma Patience Sorting / Binary Search O(n log n)
  function solveBinarySearch(seq, modeKey) {
    const { isStrict, isDecreasing } = MODES[modeKey];
    const t0 = performance.now();
    const n = seq.length;
    if (n === 0) {
      return { maxLength: 0, samplePath: [], elapsedMs: performance.now() - t0 };
    }

    const tailsVal = [];
    const tailsIdx = [];
    const parent = new Array(n).fill(-1);

    for (let i = 0; i < n; i++) {
      const val = isDecreasing ? -seq[i] : seq[i];
      let lo = 0;
      let hi = tailsVal.length;
      while (lo < hi) {
        const mid = (lo + hi) >> 1;
        if (isStrict ? tailsVal[mid] < val : tailsVal[mid] <= val) {
          lo = mid + 1;
        } else {
          hi = mid;
        }
      }
      if (lo === tailsVal.length) {
        tailsVal.push(val);
        tailsIdx.push(i);
      } else {
        tailsVal[lo] = val;
        tailsIdx[lo] = i;
      }
      if (lo > 0) parent[i] = tailsIdx[lo - 1];
    }

    const samplePath = [];
    let cur = tailsIdx[tailsIdx.length - 1];
    while (cur !== -1) {
      samplePath.push({ index: cur, value: seq[cur] });
      cur = parent[cur];
    }
    samplePath.reverse();

    return {
      maxLength: tailsVal.length,
      samplePath,
      elapsedMs: performance.now() - t0,
    };
  }

  // Layout Tree rapi tanpa tabrakan simpul
  function computeTreeLayout(root, seq) {
    const maxChars = Math.max(2, ...seq.map((v) => formatNum(v).length));
    const nodeRadius = Math.max(17, Math.min(24, maxChars * 4 + 10));
    const xSpacing = nodeRadius * 2 + 12;
    const ySpacing = 84;

    let leafCursor = 0;
    let minX = Infinity;
    let maxX = -Infinity;
    let maxY = 0;

    function assign(node) {
      node.y = node.depth * ySpacing;
      if (node.y > maxY) maxY = node.y;

      if (node.children.length === 0) {
        node.x = leafCursor * xSpacing;
        leafCursor++;
      } else {
        for (const child of node.children) assign(child);
        const first = node.children[0].x;
        const last = node.children[node.children.length - 1].x;
        node.x = (first + last) / 2;
      }

      if (node.x < minX) minX = node.x;
      if (node.x > maxX) maxX = node.x;
    }

    assign(root);

    const pad = nodeRadius + 36;
    const bounds = {
      x: minX - pad,
      y: -pad,
      w: Math.max(320, maxX - minX + pad * 2),
      h: Math.max(240, maxY + pad * 2),
    };

    return { nodeRadius, bounds };
  }

  function findNodeIdsForSolution(root, solPath) {
    const ids = new Set();
    if (!root || !solPath) return ids;
    let curr = root;
    ids.add(curr.id);
    for (const step of solPath) {
      const next = curr.children.find((c) => c.index === step.index);
      if (!next) break;
      ids.add(next.id);
      curr = next;
    }
    return ids;
  }

  function getPathToNode(node) {
    const path = [];
    let cur = node;
    while (cur && cur.index !== -1) {
      path.push({ index: cur.index, value: cur.value });
      cur = cur.parent;
    }
    path.reverse();
    return path;
  }

  function renderTreeSvg(resetCamera = true) {
    const svg = el.treeSvg;
    svg.innerHTML = "";
    el.nodeInspector.classList.add("hidden");

    const tree = state.treeResult;
    if (!tree || !tree.built || !tree.root) {
      el.treeWarning.textContent = tree ? tree.truncatedReason : "Tree tidak tersedia.";
      el.treeWarning.classList.remove("hidden");
      return;
    }

    el.treeWarning.classList.add("hidden");

    const { nodeRadius, bounds } = computeTreeLayout(tree.root, state.seq);
    state.fullBounds = bounds;
    if (resetCamera) {
      state.viewBox = { ...bounds };
    }
    applyViewBox();

    const ns = "http://www.w3.org/2000/svg";
    const edgesGroup = document.createElementNS(ns, "g");
    const nodesGroup = document.createElementNS(ns, "g");
    svg.appendChild(edgesGroup);
    svg.appendChild(nodesGroup);

    const hasSelection = state.selectedSolutionIdx !== null;
    const selIds = state.selectedPathNodeIds;

    // Gambar edge terlebih dahulu agar berada di belakang lingkaran node
    for (const node of tree.nodes) {
      if (node.id > state.visibleLimit) continue;
      if (!node.parent) continue;

      const line = document.createElementNS(ns, "line");
      line.setAttribute("x1", node.parent.x);
      line.setAttribute("y1", node.parent.y);
      line.setAttribute("x2", node.x);
      line.setAttribute("y2", node.y);

      const classes = ["tree-edge"];
      const isEdgeSelected = hasSelection && selIds.has(node.id) && selIds.has(node.parent.id);
      if (isEdgeSelected) {
        classes.push("selected");
      } else if (hasSelection) {
        classes.push("dimmed");
      } else if (node.onOptimalPath && node.parent.onOptimalPath) {
        classes.push("optimal");
      }
      line.setAttribute("class", classes.join(" "));
      edgesGroup.appendChild(line);
    }

    // Gambar simpul
    for (const node of tree.nodes) {
      if (node.id > state.visibleLimit) continue;

      const g = document.createElementNS(ns, "g");
      g.setAttribute("transform", `translate(${node.x}, ${node.y})`);

      const classes = ["tree-node"];
      if (node.index === -1) classes.push("root");
      if (hasSelection && selIds.has(node.id)) {
        classes.push("selected");
      } else if (hasSelection) {
        classes.push("dimmed");
      } else if (node.onOptimalPath && node.index !== -1) {
        classes.push("optimal");
      }
      g.setAttribute("class", classes.join(" "));

      const circle = document.createElementNS(ns, "circle");
      circle.setAttribute("r", node.index === -1 ? nodeRadius + 2 : nodeRadius);
      g.appendChild(circle);

      const text = document.createElementNS(ns, "text");
      text.textContent = node.index === -1 ? "ROOT" : formatNum(node.value);
      g.appendChild(text);

      g.addEventListener("click", (evt) => {
        evt.stopPropagation();
        showNodeInspector(node);
      });

      nodesGroup.appendChild(g);
    }
  }

  function showNodeInspector(node) {
    if (node.index === -1) {
      el.nodeInspector.innerHTML = `
        <strong>Root (Dummy)</strong> &bull; Level 0<br/>
        Anak langsung: ${node.children.length} elemen input &bull; Total simpul: ${state.treeResult.vertexCount}
      `;
    } else {
      const path = getPathToNode(node);
      const pathStr = path.map((p) => formatNum(p.value)).join(" &rarr; ");
      const idxStr = path.map((p) => p.index).join(", ");
      const nodeType = node.children.length === 0 ? "Pendant Vertex (Leaf)" : `Internal Vertex (${node.children.length} anak)`;
      const optBadge = node.onOptimalPath ? " &bull; <strong>Jalur LMIS Optimal</strong>" : "";
      el.nodeInspector.innerHTML = `
        <strong>Nilai ${formatNum(node.value)}</strong> (indeks ${node.index}) &bull; Level ${node.depth}${optBadge}<br/>
        Tipe: ${nodeType}<br/>
        Subsekuensi dari Root: <strong>${pathStr}</strong> (indeks: [${idxStr}])
      `;
    }
    el.nodeInspector.classList.remove("hidden");
  }

  function applyViewBox() {
    const { x, y, w, h } = state.viewBox;
    el.treeSvg.setAttribute("viewBox", `${x} ${y} ${w} ${h}`);
  }

  function renderStats() {
    const dp = state.dpResult;
    const tree = state.treeResult;

    el.statLength.textContent = String(dp.maxLength);
    el.statSolutions.textContent = String(dp.totalOptimalCount);

    if (tree.built) {
      el.statVE.textContent = `${tree.vertexCount} / ${tree.edgeCount}`;
      el.statLeaves.textContent = `${tree.internalCount} / ${tree.leafCount}`;
    } else {
      el.statVE.textContent = `>${MAX_TREE_NODES}`;
      el.statLeaves.textContent = "Dibatasi";
    }
  }

  function renderSequenceStrip() {
    el.sequenceStrip.innerHTML = "";
    const dp = state.dpResult;

    const optimalIndexSet = new Set();
    for (const path of dp.optimalPaths) {
      for (const item of path) optimalIndexSet.add(item.index);
    }

    const selectedIndexSet = new Set();
    if (state.selectedSolutionIdx !== null && dp.optimalPaths[state.selectedSolutionIdx]) {
      for (const item of dp.optimalPaths[state.selectedSolutionIdx]) {
        selectedIndexSet.add(item.index);
      }
      const chosen = dp.optimalPaths[state.selectedSolutionIdx];
      el.activePathLabel.textContent = `Solusi #${state.selectedSolutionIdx + 1}: ${chosen
        .map((p) => formatNum(p.value))
        .join(" → ")}`;
    } else {
      el.activePathLabel.textContent = "Menampilkan semua jalur optimal";
    }

    state.seq.forEach((val, idx) => {
      const cell = document.createElement("div");
      cell.className = "seq-cell";
      if (selectedIndexSet.has(idx)) {
        cell.classList.add("in-selected");
      } else if (state.selectedSolutionIdx === null && optimalIndexSet.has(idx)) {
        cell.classList.add("in-optimal");
      }
      cell.innerHTML = `<span class="seq-idx">i=${idx}</span><span class="seq-val">${formatNum(val)}</span>`;
      el.sequenceStrip.appendChild(cell);
    });
  }

  function renderSolutionList() {
    const dp = state.dpResult;
    el.solutionList.innerHTML = "";
    el.solutionCountBadge.textContent = `${dp.totalOptimalCount} solusi`;

    dp.optimalPaths.forEach((path, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "solution-item" + (state.selectedSolutionIdx === idx ? " active" : "");
      const vals = path.map((p) => formatNum(p.value)).join(" → ");
      const idxs = path.map((p) => p.index).join(", ");
      btn.innerHTML = `
        <div class="solution-values">${idx + 1}. ${vals}</div>
        <div class="solution-meta">Indeks: [${idxs}] &bull; Panjang: ${path.length}</div>
      `;
      btn.addEventListener("click", () => selectSolution(idx));
      el.solutionList.appendChild(btn);
    });

    if (dp.pathsTruncated) {
      const note = document.createElement("div");
      note.className = "hint";
      note.style.marginTop = "6px";
      note.textContent = `Menampilkan ${dp.optimalPaths.length} dari ${dp.totalOptimalCount} total solusi optimal.`;
      el.solutionList.appendChild(note);
    }
  }

  function renderBenchmarks() {
    const tree = state.treeResult;
    const dp = state.dpResult;
    const bs = state.bsResult;

    const rows = [
      {
        name: "Tree DFS (TG 02 Slide 3)",
        sub: tree.built ? `${tree.vertexCount} simpul, e = ${tree.edgeCount}` : "Melebihi batas simpul",
        time: tree.built ? `${tree.elapsedMs.toFixed(3)} ms` : "Dibatasi",
      },
      {
        name: "Dynamic Programming O(n²)",
        sub: `len = ${dp.maxLength}, ${dp.totalOptimalCount} solusi`,
        time: `${dp.elapsedMs.toFixed(3)} ms`,
      },
      {
        name: "Patience Sorting O(n log n)",
        sub: `len = ${bs.maxLength} (optimal)`,
        time: `${bs.elapsedMs.toFixed(3)} ms`,
      },
    ];

    el.benchmarkTable.innerHTML = rows
      .map(
        (r) => `
      <div class="bench-row">
        <div>
          <div class="bench-name">${r.name}</div>
          <div class="bench-sub">${r.sub}</div>
        </div>
        <div class="bench-time">${r.time}</div>
      </div>`
      )
      .join("");
  }

  function renderDpTable() {
    const dp = state.dpResult;
    const n = state.seq.length;
    if (n === 0) {
      el.dpTable.innerHTML = "";
      return;
    }

    const rowIndex = `<tr><th>Indeks (i)</th>${state.seq.map((_, i) => `<td>${i}</td>`).join("")}</tr>`;
    const rowValue = `<tr><th>Nilai a[i]</th>${state.seq.map((v) => `<td>${formatNum(v)}</td>`).join("")}</tr>`;
    const rowDp = `<tr><th>dp[i]</th>${dp.dpTable
      .map((d) => `<td class="${d === dp.maxLength ? "dp-max" : ""}">${d}</td>`)
      .join("")}</tr>`;
    const rowCnt = `<tr><th>count[i]</th>${dp.countTable.map((c) => `<td>${c}</td>`).join("")}</tr>`;

    el.dpTable.innerHTML = `<tbody>${rowIndex}${rowValue}${rowDp}${rowCnt}</tbody>`;
  }

  function selectSolution(idx) {
    if (state.selectedSolutionIdx === idx) {
      state.selectedSolutionIdx = null;
      state.selectedPathNodeIds = new Set();
    } else {
      state.selectedSolutionIdx = idx;
      const sol = state.dpResult.optimalPaths[idx];
      state.selectedPathNodeIds =
        state.treeResult && state.treeResult.built
          ? findNodeIdsForSolution(state.treeResult.root, sol)
          : new Set();
    }
    renderSolutionList();
    renderSequenceStrip();
    renderTreeSvg(false);
  }

  function stopAnimation() {
    if (state.animTimer !== null) {
      clearInterval(state.animTimer);
      state.animTimer = null;
      el.btnAnimPlay.innerHTML = "&#9654; Animasi";
    }
  }

  function runAnalysis() {
    stopAnimation();
    el.inputError.classList.add("hidden");

    let seq;
    try {
      seq = parseSequence(el.seqInput.value);
    } catch (err) {
      el.inputError.textContent = err.message;
      el.inputError.classList.remove("hidden");
      return;
    }

    state.seq = seq;
    state.mode = el.modeSelect.value;
    state.selectedSolutionIdx = null;
    state.selectedPathNodeIds = new Set();
    state.visibleLimit = Infinity;

    state.treeResult = buildLmisTree(seq, state.mode);
    state.dpResult = solveDP(seq, state.mode);
    state.bsResult = solveBinarySearch(seq, state.mode);

    renderStats();
    renderSequenceStrip();
    renderSolutionList();
    renderBenchmarks();
    renderDpTable();
    renderTreeSvg(true);
  }

  // Zoom & Pan interaksi pada kanvas SVG
  function zoomBy(factor, clientX = null, clientY = null) {
    const rect = el.canvasViewport.getBoundingClientRect();
    const rx = clientX !== null ? (clientX - rect.left) / rect.width : 0.5;
    const ry = clientY !== null ? (clientY - rect.top) / rect.height : 0.5;

    const newW = state.viewBox.w * factor;
    const newH = state.viewBox.h * factor;
    state.viewBox.x += (state.viewBox.w - newW) * rx;
    state.viewBox.y += (state.viewBox.h - newH) * ry;
    state.viewBox.w = newW;
    state.viewBox.h = newH;
    applyViewBox();
  }

  el.canvasViewport.addEventListener(
    "wheel",
    (e) => {
      e.preventDefault();
      const factor = e.deltaY > 0 ? 1.12 : 0.89;
      zoomBy(factor, e.clientX, e.clientY);
    },
    { passive: false }
  );

  el.canvasViewport.addEventListener("mousedown", (e) => {
    if (e.button !== 0) return;
    state.isDragging = true;
    el.canvasViewport.classList.add("dragging");
    state.dragStart = { x: e.clientX, y: e.clientY };
    state.dragViewStart = { x: state.viewBox.x, y: state.viewBox.y };
  });

  window.addEventListener("mousemove", (e) => {
    if (!state.isDragging) return;
    const rect = el.canvasViewport.getBoundingClientRect();
    const dx = ((e.clientX - state.dragStart.x) / rect.width) * state.viewBox.w;
    const dy = ((e.clientY - state.dragStart.y) / rect.height) * state.viewBox.h;
    state.viewBox.x = state.dragViewStart.x - dx;
    state.viewBox.y = state.dragViewStart.y - dy;
    applyViewBox();
  });

  window.addEventListener("mouseup", () => {
    if (!state.isDragging) return;
    state.isDragging = false;
    el.canvasViewport.classList.remove("dragging");
  });

  el.canvasViewport.addEventListener("click", () => {
    el.nodeInspector.classList.add("hidden");
  });

  // Kontrol Animasi Step-by-Step
  el.btnAnimPlay.addEventListener("click", () => {
    if (!state.treeResult || !state.treeResult.built) return;
    if (state.animTimer !== null) {
      stopAnimation();
      return;
    }

    const total = state.treeResult.vertexCount;
    if (state.visibleLimit >= total - 1) {
      state.visibleLimit = 0;
      renderTreeSvg(false);
    }

    el.btnAnimPlay.innerHTML = "&#10074;&#10074; Jeda";
    const intervalMs = total > 80 ? 45 : 140;
    state.animTimer = setInterval(() => {
      state.visibleLimit++;
      renderTreeSvg(false);
      if (state.visibleLimit >= total - 1) {
        state.visibleLimit = Infinity;
        stopAnimation();
      }
    }, intervalMs);
  });

  el.btnAnimStep.addEventListener("click", () => {
    if (!state.treeResult || !state.treeResult.built) return;
    stopAnimation();
    const total = state.treeResult.vertexCount;
    if (state.visibleLimit >= total - 1) {
      state.visibleLimit = 0;
    } else {
      state.visibleLimit++;
    }
    renderTreeSvg(false);
  });

  el.btnAnimReset.addEventListener("click", () => {
    stopAnimation();
    state.visibleLimit = Infinity;
    renderTreeSvg(false);
  });

  // Zoom tombol
  el.btnZoomIn.addEventListener("click", () => zoomBy(0.82));
  el.btnZoomOut.addEventListener("click", () => zoomBy(1.22));
  el.btnZoomReset.addEventListener("click", () => {
    state.viewBox = { ...state.fullBounds };
    applyViewBox();
  });

  // Event tombol utama & preset
  el.btnAnalyze.addEventListener("click", runAnalysis);
  el.modeSelect.addEventListener("change", runAnalysis);

  el.btnShowAllPaths.addEventListener("click", () => {
    state.selectedSolutionIdx = null;
    state.selectedPathNodeIds = new Set();
    renderSolutionList();
    renderSequenceStrip();
    renderTreeSvg(false);
  });

  document.querySelectorAll(".chip[data-preset]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const key = btn.dataset.preset;
      if (PRESETS[key]) {
        el.seqInput.value = PRESETS[key];
        runAnalysis();
      }
    });
  });

  el.btnRandom.addEventListener("click", () => {
    const count = Math.max(1, Math.min(200, Number(el.randCount.value) || 9));
    let lo = Number(el.randMin.value);
    let hi = Number(el.randMax.value);
    if (!Number.isFinite(lo)) lo = 0;
    if (!Number.isFinite(hi)) hi = 20;
    if (lo > hi) [lo, hi] = [hi, lo];

    const arr = [];
    for (let i = 0; i < count; i++) {
      arr.push(Math.floor(Math.random() * (hi - lo + 1)) + lo);
    }
    el.seqInput.value = arr.join(", ");
    runAnalysis();
  });

  el.fileInput.addEventListener("change", (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      el.seqInput.value = String(reader.result || "").trim();
      runAnalysis();
    };
    reader.readAsText(file);
    e.target.value = "";
  });

  // Ekspor SVG (dengan inline style agar tampil identik di PowerPoint / browser)
  el.btnExportSvg.addEventListener("click", () => {
    if (!state.treeResult || !state.treeResult.built) {
      alert("Diagram Tree tidak tersedia untuk diekspor pada ukuran input ini.");
      return;
    }
    const clone = el.treeSvg.cloneNode(true);
    const { x, y, w, h } = state.fullBounds;
    clone.setAttribute("viewBox", `${x} ${y} ${w} ${h}`);
    clone.setAttribute("width", Math.ceil(w));
    clone.setAttribute("height", Math.ceil(h));

    const styleEl = document.createElementNS("http://www.w3.org/2000/svg", "style");
    styleEl.textContent = `
      .tree-edge { fill: none; stroke: #94a3b8; stroke-width: 1.6; }
      .tree-edge.optimal { stroke: #10b981; stroke-width: 2.6; }
      .tree-edge.selected { stroke: #f59e0b; stroke-width: 3.6; }
      .tree-edge.dimmed { opacity: 0.22; }
      .tree-node circle { fill: #ffffff; stroke: #334155; stroke-width: 1.8; }
      .tree-node.root circle { fill: #1e293b; stroke: #0f172a; }
      .tree-node.optimal circle { fill: #d1fae5; stroke: #059669; stroke-width: 2.4; }
      .tree-node.selected circle { fill: #fef3c7; stroke: #d97706; stroke-width: 3.2; }
      .tree-node.dimmed { opacity: 0.28; }
      .tree-node text { font-family: Segoe UI, sans-serif; font-size: 12px; font-weight: 700; fill: #0f172a; text-anchor: middle; dominant-baseline: central; }
      .tree-node.root text { fill: #ffffff; font-size: 10px; }
    `;
    clone.insertBefore(styleEl, clone.firstChild);

    const blob = new Blob([new XMLSerializer().serializeToString(clone)], {
      type: "image/svg+xml;charset=utf-8",
    });
    downloadBlob(blob, "lmis_tree.svg");
  });

  // Ekspor JSON
  el.btnExportJson.addEventListener("click", () => {
    const payload = {
      input: state.seq,
      mode: state.mode,
      modeLabel: MODES[state.mode].label,
      maxLength: state.dpResult.maxLength,
      totalOptimalCount: state.dpResult.totalOptimalCount,
      optimalSubsequences: state.dpResult.optimalPaths.map((p) => ({
        values: p.map((x) => x.value),
        indices: p.map((x) => x.index),
      })),
      dpTable: state.dpResult.dpTable,
      treeProperties: {
        built: state.treeResult.built,
        vertexCount: state.treeResult.vertexCount,
        edgeCount: state.treeResult.edgeCount,
        internalCount: state.treeResult.internalCount,
        leafCount: state.treeResult.leafCount,
        height: state.treeResult.height,
      },
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: "application/json;charset=utf-8",
    });
    downloadBlob(blob, "hasil_lmis.json");
  });

  function downloadBlob(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  // Inisialisasi awal (mendukung parameter URL opsional ?seq=...&mode=...&select=...)
  const urlParams = new URLSearchParams(window.location.search);
  const paramSeq = urlParams.get("seq");
  const paramMode = urlParams.get("mode");
  const paramSelect = urlParams.get("select");

  if (paramSeq) {
    el.seqInput.value = paramSeq;
  }
  if (paramMode && MODES[paramMode]) {
    el.modeSelect.value = paramMode;
  }

  runAnalysis();

  if (paramSelect !== null && state.dpResult) {
    const selIdx = Number(paramSelect);
    if (Number.isInteger(selIdx) && selIdx >= 0 && selIdx < state.dpResult.optimalPaths.length) {
      selectSolution(selIdx);
    }
  }
})();
