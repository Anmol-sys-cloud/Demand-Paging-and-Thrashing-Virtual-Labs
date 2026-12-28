(() => {
  "use strict";

  const PROC_COLORS = ["#2563eb", "#16a34a", "#d97706", "#7c3aed"];

  const DEFAULT_PROCESSES = [
    { id: "P1", enabled: true, virtualPages: 6, pattern: "locality", refs: "0, 1, 2, 1, 0, 1, 2, 3, 2, 1, 0, 1" },
    { id: "P2", enabled: true, virtualPages: 6, pattern: "sequential", refs: "0, 1, 2, 3, 4, 5, 0, 1, 2, 3, 4, 5" },
    { id: "P3", enabled: true, virtualPages: 8, pattern: "thrashing", refs: "0, 1, 2, 3, 4, 5, 6, 7, 0, 1, 2, 3" },
    { id: "P4", enabled: false, virtualPages: 5, pattern: "random", refs: "0, 3, 1, 4, 2, 0, 4, 1, 3, 2, 0, 1" }
  ];

  const PRESETS = {
    normal: {
      frames: 10,
      algo: "LRU",
      scope: "GLOBAL",
      alloc: "EQUAL",
      wsWindow: 5,
      pffThreshold: 60,
      autoReduce: true,
      faultCost: 10,
      processes: [
        { id: "P1", enabled: true, virtualPages: 5, pattern: "locality", refs: "0, 1, 2, 1, 0, 1, 2, 1, 0, 1, 2, 1" },
        { id: "P2", enabled: true, virtualPages: 5, pattern: "locality", refs: "0, 2, 3, 2, 0, 2, 3, 2, 0, 2, 3, 2" },
        { id: "P3", enabled: false, virtualPages: 6, pattern: "sequential", refs: "0, 1, 2, 3, 4, 5" },
        { id: "P4", enabled: false, virtualPages: 5, pattern: "random", refs: "0, 3, 1, 4, 2, 0" }
      ]
    },
    thrashing: {
      frames: 6,
      algo: "LRU",
      scope: "GLOBAL",
      alloc: "EQUAL",
      wsWindow: 6,
      pffThreshold: 55,
      autoReduce: true,
      faultCost: 12,
      processes: [
        { id: "P1", enabled: true, virtualPages: 6, pattern: "thrashing", refs: "0, 1, 2, 3, 4, 5, 0, 1, 2, 3, 4, 5, 0, 1, 2, 3" },
        { id: "P2", enabled: true, virtualPages: 6, pattern: "thrashing", refs: "0, 1, 2, 3, 4, 5, 0, 1, 2, 3, 4, 5, 0, 1, 2, 3" },
        { id: "P3", enabled: true, virtualPages: 6, pattern: "thrashing", refs: "0, 1, 2, 3, 4, 5, 0, 1, 2, 3, 4, 5, 0, 1, 2, 3" },
        { id: "P4", enabled: false, virtualPages: 5, pattern: "random", refs: "0, 2, 4, 1, 3, 0" }
      ]
    },
    illegal: {
      frames: 6,
      algo: "FCFS",
      scope: "LOCAL",
      alloc: "PROPORTIONAL",
      wsWindow: 5,
      pffThreshold: 70,
      autoReduce: false,
      faultCost: 10,
      processes: [
        { id: "P1", enabled: true, virtualPages: 4, pattern: "custom", refs: "0, 1, 2, 9, 1, 3, -1, 0, 2, 5" },
        { id: "P2", enabled: true, virtualPages: 6, pattern: "custom", refs: "0, 2, 4, 1, 8, 3, 5, 0, 1, 12" },
        { id: "P3", enabled: false, virtualPages: 6, pattern: "sequential", refs: "0, 1, 2, 3" },
        { id: "P4", enabled: false, virtualPages: 5, pattern: "random", refs: "0, 2, 1, 3" }
      ]
    },
    global: {
      frames: 8,
      algo: "CLOCK",
      scope: "GLOBAL",
      alloc: "PROPORTIONAL",
      wsWindow: 5,
      pffThreshold: 60,
      autoReduce: false,
      faultCost: 10,
      processes: [
        { id: "P1", enabled: true, virtualPages: 4, pattern: "locality", refs: "0, 1, 0, 1, 0, 1, 0, 1, 0, 1" },
        { id: "P2", enabled: true, virtualPages: 8, pattern: "sequential", refs: "0, 1, 2, 3, 4, 5, 6, 7, 0, 1" },
        { id: "P3", enabled: true, virtualPages: 6, pattern: "random", refs: "0, 4, 2, 5, 1, 3, 0, 4, 2, 5" },
        { id: "P4", enabled: false, virtualPages: 5, pattern: "random", refs: "0, 2, 1, 3" }
      ]
    }
  };

  let procConfigs = DEFAULT_PROCESSES.map((p) => ({ ...p }));
  let selectedProcIdx = 0;
  let simState = null;
  let isLoaded = false;
  let snapshots = [];
  let runTimer = null;

  // DOM References
  const frameCountEl = document.getElementById("frame-count");
  const algoSelectEl = document.getElementById("algo-select");
  const scopeSelectEl = document.getElementById("scope-select");
  const allocSelectEl = document.getElementById("alloc-select");
  const wsWindowEl = document.getElementById("ws-window");
  const pffThresholdEl = document.getElementById("pff-threshold");
  const autoReduceEl = document.getElementById("auto-reduce");
  const faultCostEl = document.getElementById("fault-cost");
  const speedSliderEl = document.getElementById("speed-slider");

  const procTabsEl = document.getElementById("proc-tabs");
  const procEditorBodyEl = document.getElementById("proc-editor-body");

  const startBtn = document.getElementById("start-btn");
  const resetBtn = document.getElementById("reset-btn");
  const prevBtn = document.getElementById("prev-btn");
  const nextBtn = document.getElementById("next-btn");
  const pauseBtn = document.getElementById("pause-btn");
  const autoBtn = document.getElementById("auto-btn");
  const manualSuspendBtn = document.getElementById("manual-suspend-btn");

  const alertBox = document.getElementById("alert-box");
  const stepCounterEl = document.getElementById("step-counter");
  const currentRefBadge = document.getElementById("current-ref-badge");
  const frameUsageBadge = document.getElementById("frame-usage-badge");
  const totalWssEl = document.getElementById("total-wss");
  const summaryFramesEl = document.getElementById("summary-frames");
  const thrashingStateEl = document.getElementById("thrashing-state");

  const frameMapEl = document.getElementById("frame-map");
  const wsMonitorEl = document.getElementById("ws-monitor");
  const statsTbody = document.getElementById("stats-tbody");
  const traceTbody = document.getElementById("trace-tbody");
  const resultSummaryBox = document.getElementById("result-summary-box");

  const pipeEls = [
    document.getElementById("pipe-1"),
    document.getElementById("pipe-2"),
    document.getElementById("pipe-3"),
    document.getElementById("pipe-4")
  ];
  const pipeDetailEls = [
    document.getElementById("pipe-1-detail"),
    document.getElementById("pipe-2-detail"),
    document.getElementById("pipe-3-detail"),
    document.getElementById("pipe-4-detail")
  ];

  const utilCanvas = document.getElementById("util-chart");
  const faultsCanvas = document.getElementById("faults-chart");

  function cloneState(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function showAlert(msg) {
    alertBox.textContent = msg;
    alertBox.hidden = false;
  }

  function clearAlert() {
    alertBox.hidden = true;
    alertBox.textContent = "";
  }

  function getStepDelay() {
    const val = Number(speedSliderEl.value) || 880;
    return Math.max(80, 1280 - val);
  }

  function generatePatternRefs(pattern, virtualPages, count = 12) {
    const vp = Math.max(2, virtualPages);
    const arr = [];
    if (pattern === "locality") {
      const hot = Math.min(3, vp);
      for (let i = 0; i < count; i++) {
        arr.push(i % 4 === 3 && vp > hot ? hot : i % hot);
      }
    } else if (pattern === "sequential" || pattern === "thrashing") {
      for (let i = 0; i < count; i++) arr.push(i % vp);
    } else if (pattern === "random") {
      for (let i = 0; i < count; i++) arr.push(Math.floor(Math.random() * vp));
    }
    return arr.join(", ");
  }

  function renderProcEditor() {
    procTabsEl.innerHTML = "";
    procConfigs.forEach((p, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "proc-tab" + (idx === selectedProcIdx ? " active" : "") + (!p.enabled ? " disabled-proc" : "");
      btn.innerHTML = `<span class="tab-dot" style="background:${PROC_COLORS[idx]}"></span>${p.id}`;
      btn.addEventListener("click", () => {
        selectedProcIdx = idx;
        renderProcEditor();
      });
      procTabsEl.appendChild(btn);
    });

    const p = procConfigs[selectedProcIdx];
    procEditorBodyEl.innerHTML = `
      <div class="proc-top-row">
        <span class="proc-badge" style="background:${PROC_COLORS[selectedProcIdx]}">${p.id}</span>
        <label class="proc-active-lbl">
          <input type="checkbox" id="proc-active-chk" ${p.enabled ? "checked" : ""} />
          Active
        </label>
      </div>
      <div class="field-row-2">
        <div class="field">
          <label for="proc-vp-input">Virtual Pages</label>
          <input type="number" id="proc-vp-input" min="2" max="20" value="${p.virtualPages}" />
        </div>
        <div class="field">
          <label for="proc-pattern-sel">Locality Pattern</label>
          <select id="proc-pattern-sel">
            <option value="locality" ${p.pattern === "locality" ? "selected" : ""}>High Locality</option>
            <option value="sequential" ${p.pattern === "sequential" ? "selected" : ""}>Sequential</option>
            <option value="thrashing" ${p.pattern === "thrashing" ? "selected" : ""}>Thrashing Loop</option>
            <option value="random" ${p.pattern === "random" ? "selected" : ""}>Random</option>
            <option value="custom" ${p.pattern === "custom" ? "selected" : ""}>Custom</option>
          </select>
        </div>
      </div>
      <div class="field">
        <label for="proc-refs-input">Reference String</label>
        <input type="text" id="proc-refs-input" value="${p.refs}" />
      </div>
    `;

    document.getElementById("proc-active-chk").addEventListener("change", (e) => {
      procConfigs[selectedProcIdx].enabled = e.target.checked;
      renderProcEditor();
      invalidateLoadedState();
    });
    document.getElementById("proc-vp-input").addEventListener("input", (e) => {
      procConfigs[selectedProcIdx].virtualPages = e.target.value;
      invalidateLoadedState();
    });
    document.getElementById("proc-pattern-sel").addEventListener("change", (e) => {
      const pattern = e.target.value;
      procConfigs[selectedProcIdx].pattern = pattern;
      if (pattern !== "custom") {
        const generated = generatePatternRefs(pattern, procConfigs[selectedProcIdx].virtualPages || 6, 14);
        procConfigs[selectedProcIdx].refs = generated;
        document.getElementById("proc-refs-input").value = generated;
      }
      invalidateLoadedState();
    });
    document.getElementById("proc-refs-input").addEventListener("input", (e) => {
      procConfigs[selectedProcIdx].refs = e.target.value;
      procConfigs[selectedProcIdx].pattern = "custom";
      document.getElementById("proc-pattern-sel").value = "custom";
      invalidateLoadedState();
    });
  }

  function allocateFrames(processes, frames, allocMode) {
    const active = processes.filter((p) => !p.suspended);
    if (active.length === 0) return;

    const totalFrames = frames.length;
    if (allocMode === "EQUAL") {
      const base = Math.floor(totalFrames / active.length);
      let rem = totalFrames % active.length;
      active.forEach((p) => {
        p.allocatedFrames = base + (rem > 0 ? 1 : 0);
        if (rem > 0) rem--;
      });
    } else {
      const totalVp = active.reduce((acc, p) => acc + p.virtualPages, 0);
      let assigned = 0;
      active.forEach((p, idx) => {
        if (idx === active.length - 1) {
          p.allocatedFrames = Math.max(1, totalFrames - assigned);
        } else {
          const share = Math.max(1, Math.floor((p.virtualPages / totalVp) * totalFrames));
          p.allocatedFrames = share;
          assigned += share;
        }
      });
    }

    frames.forEach((f) => (f.assignedTo = null));
    let cursor = 0;
    active.forEach((p) => {
      for (let k = 0; k < p.allocatedFrames && cursor < totalFrames; k++) {
        frames[cursor].assignedTo = p.id;
        cursor++;
      }
    });
  }

  function defaultPipeline() {
    return {
      details: ["Waiting...", "Valid / Fault / Illegal", "Free or victim frame", "Thrashing check"],
      classes: ["", "", "", ""]
    };
  }

  function clearInvalidHighlights() {
    document.querySelectorAll(".input-invalid").forEach((el) => el.classList.remove("input-invalid"));
  }

  function validateIntField(el, label, min, max) {
    const raw = el.value.trim();
    if (raw === "" || !/^-?(0|[1-9]\d*)$/.test(raw)) {
      el.classList.add("input-invalid");
      return { error: `${label} must be a valid whole number (${min}–${max}).` };
    }
    const num = Number(raw);
    if (num < min || num > max) {
      el.classList.add("input-invalid");
      return { error: `${label} must be between ${min} and ${max} (got ${num}).` };
    }
    return { value: num };
  }

  function parseAndValidateRefs(raw, procId) {
    const text = String(raw || "").trim();
    if (text === "") {
      return { error: `${procId}: Reference string cannot be empty.` };
    }
    if (text.startsWith(",")) {
      return { error: `${procId}: Leading comma found in reference string.` };
    }
    if (text.endsWith(",")) {
      return { error: `${procId}: Trailing comma found in reference string.` };
    }
    if (/,\s*,/.test(text)) {
      return { error: `${procId}: Empty/double comma (",,") is not allowed in reference string.` };
    }

    const parts = text.split(",");
    const refs = [];
    for (let i = 0; i < parts.length; i++) {
      const token = parts[i].trim();
      if (token === "") {
        return { error: `${procId}: Empty entry found at position ${i + 1}.` };
      }
      if (/\s/.test(token)) {
        return { error: `${procId}: Missing comma in "${token}". Separate page numbers with commas (e.g., 0, 1, 2).` };
      }
      if (/^0\d+$/.test(token) || /^-0\d*$/.test(token)) {
        return { error: `${procId}: Invalid token "${token}" — leading zeros or "-0" are not allowed.` };
      }
      if (!/^-?(0|[1-9]\d*)$/.test(token)) {
        return { error: `${procId}: Invalid token "${token}". Only whole integers separated by commas are allowed (no decimals, letters, or symbols).` };
      }
      const num = Number(token);
      if (Math.abs(num) > 999) {
        return { error: `${procId}: Page number ${num} is out of allowed range (-999 to 999).` };
      }
      refs.push(num);
    }

    if (refs.length > 60) {
      return { error: `${procId}: Too many references (${refs.length}). Maximum allowed is 60 per process.` };
    }

    return { refs };
  }

  function setUnloadedState(message) {
    stopAutoRun();
    isLoaded = false;
    simState = null;
    snapshots = [];
    stepCounterEl.textContent = "0 / 0";
    frameUsageBadge.textContent = "0 / 0 Used";
    totalWssEl.textContent = "0";
    summaryFramesEl.textContent = String(frameCountEl.value || 0);
    thrashingStateEl.textContent = "IDLE";
    thrashingStateEl.className = "status-pill ok";
    currentRefBadge.textContent = message || 'Click "Load / Start" to validate inputs and initialize';
    currentRefBadge.className = "current-op-bar";
    pipeEls.forEach((el, idx) => {
      el.classList.remove("active-hit", "active-fault", "active-illegal");
      pipeDetailEls[idx].textContent = defaultPipeline().details[idx];
    });
    frameMapEl.innerHTML = "";
    wsMonitorEl.innerHTML = "";
    statsTbody.innerHTML = "";
    traceTbody.innerHTML = "";
    resultSummaryBox.innerHTML = `Hits: <strong>0</strong> &nbsp;|&nbsp; Faults: <strong>0</strong> &nbsp;|&nbsp; Illegal: <strong>0</strong> &nbsp;|&nbsp; CPU: <strong>—</strong>`;
    updateControlButtons();
  }

  function invalidateLoadedState(msg) {
    if (!isLoaded && !simState) return;
    setUnloadedState(msg || 'Inputs changed — click "Load / Start" to apply & validate');
  }

  function initSimulation() {
    stopAutoRun();
    clearAlert();
    clearInvalidHighlights();
    isLoaded = false;
    simState = null;
    snapshots = [];
    updateControlButtons();

    const framesRes = validateIntField(frameCountEl, "Physical Frames (M)", 2, 24);
    const wsRes = validateIntField(wsWindowEl, "WS Window (Δ)", 2, 20);
    const pffRes = validateIntField(pffThresholdEl, "PFF Threshold (%)", 20, 100);
    const costRes = validateIntField(faultCostEl, "Fault Cost (cycles)", 1, 50);

    const sysError = framesRes.error || wsRes.error || pffRes.error || costRes.error;
    if (sysError) {
      showAlert(`Error: ${sysError}`);
      return false;
    }

    const totalFrames = framesRes.value;
    const algo = algoSelectEl.value;
    const scope = scopeSelectEl.value;
    const alloc = allocSelectEl.value;
    const wsWindow = wsRes.value;
    const pffThreshold = pffRes.value;
    const autoReduce = autoReduceEl.checked;
    const faultCost = costRes.value;

    const processes = [];
    for (let i = 0; i < procConfigs.length; i++) {
      const cfg = procConfigs[i];
      if (!cfg.enabled) continue;

      const procId = `P${i + 1}`;
      const vpNum = Number(String(cfg.virtualPages).trim());
      if (!Number.isInteger(vpNum) || vpNum < 2 || vpNum > 20) {
        selectedProcIdx = i;
        renderProcEditor();
        const vpEl = document.getElementById("proc-vp-input");
        if (vpEl) vpEl.classList.add("input-invalid");
        showAlert(`Error: ${procId} Virtual Pages must be a whole number between 2 and 20.`);
        return false;
      }

      const refCheck = parseAndValidateRefs(cfg.refs, procId);
      if (refCheck.error) {
        selectedProcIdx = i;
        renderProcEditor();
        const refsEl = document.getElementById("proc-refs-input");
        if (refsEl) refsEl.classList.add("input-invalid");
        showAlert(`Error: ${refCheck.error}`);
        return false;
      }

      processes.push({
        id: procId,
        color: PROC_COLORS[i],
        virtualPages: vpNum,
        refs: refCheck.refs,
        allocatedFrames: 0,
        hits: 0,
        faults: 0,
        illegal: 0,
        recentRefs: [],
        recentOutcomes: [],
        suspended: false
      });
    }

    if (processes.length === 0) {
      showAlert("Error: Enable at least one active process (P1–P4).");
      return false;
    }

    if (totalFrames < processes.length) {
      frameCountEl.classList.add("input-invalid");
      showAlert(`Error: Physical Frames (M=${totalFrames}) must be at least ${processes.length} so each active process gets at least 1 frame.`);
      return false;
    }

    // Domain check: Working Set Window (Δ) must fit within at least one active process's reference length
    const maxRefLen = Math.max(...processes.map((p) => p.refs.length));
    if (wsWindow > maxRefLen) {
      wsWindowEl.classList.add("input-invalid");
      showAlert(`Error: Working Set Window (Δ=${wsWindow}) exceeds the longest reference string (${maxRefLen}). Lower Δ or add more memory references so the sliding window W(t, Δ) can work.`);
      return false;
    }

    // Domain check: If a process has 100% illegal page references (no valid page at all)
    const allIllegalProc = processes.find((p) => p.refs.every((pg) => pg < 0 || pg >= p.virtualPages));
    if (allIllegalProc) {
      const idx = procConfigs.findIndex((c) => c.id === allIllegalProc.id);
      if (idx >= 0) {
        selectedProcIdx = idx;
        renderProcEditor();
        const refsEl = document.getElementById("proc-refs-input");
        if (refsEl) refsEl.classList.add("input-invalid");
      }
      showAlert(`Error: ${allIllegalProc.id} has only out-of-bounds/illegal page numbers (valid range is 0–${allIllegalProc.virtualPages - 1}). Include valid pages to simulate demand paging.`);
      return false;
    }

    const schedule = [];
    const maxLen = Math.max(...processes.map((p) => p.refs.length));
    for (let r = 0; r < maxLen; r++) {
      for (const p of processes) {
        if (r < p.refs.length) {
          schedule.push({ procId: p.id, page: p.refs[r] });
        }
      }
    }

    const frames = Array.from({ length: totalFrames }, (_, idx) => ({
      frameId: idx,
      owner: null,
      page: null,
      loadedAt: -1,
      lastUsed: -1,
      useBit: 0,
      assignedTo: null
    }));

    allocateFrames(processes, frames, alloc);

    simState = {
      totalFrames,
      algo,
      scope,
      alloc,
      wsWindow,
      pffThreshold,
      autoReduce,
      faultCost,
      processes,
      schedule,
      stepIdx: 0,
      frames,
      clockHand: 0,
      lastNewFrame: -1,
      lastEvictedFrame: -1,
      lastOpText: 'READY — Click "Next Step" or "Auto Run"',
      lastOpClass: "",
      pipeline: defaultPipeline(),
      history: [],
      trace: []
    };

    snapshots = [];
    isLoaded = true;
    updateControlButtons();
    renderAll();
    return true;
  }

  function findVictimFrame(proc) {
    const { frames, algo, scope, schedule, stepIdx } = simState;
    const candidates =
      scope === "LOCAL"
        ? frames.filter((f) => f.owner === proc.id || (f.assignedTo === proc.id && f.owner !== null))
        : frames.filter((f) => f.owner !== null);

    if (candidates.length === 0) return frames[0];

    if (algo === "FCFS") return candidates.reduce((a, b) => (a.loadedAt <= b.loadedAt ? a : b));
    if (algo === "LRU") return candidates.reduce((a, b) => (a.lastUsed <= b.lastUsed ? a : b));
    if (algo === "OPT") {
      let best = candidates[0];
      let farthest = -1;
      for (const f of candidates) {
        let nextUse = Infinity;
        for (let k = stepIdx + 1; k < schedule.length; k++) {
          if (schedule[k].procId === f.owner && schedule[k].page === f.page) {
            nextUse = k;
            break;
          }
        }
        if (nextUse > farthest) {
          farthest = nextUse;
          best = f;
        }
      }
      return best;
    }

    const n = frames.length;
    for (let tries = 0; tries < n * 2; tries++) {
      const f = frames[simState.clockHand];
      simState.clockHand = (simState.clockHand + 1) % n;
      const eligible = scope === "GLOBAL" || f.owner === proc.id || f.assignedTo === proc.id;
      if (!eligible || f.owner === null) continue;
      if (f.useBit === 1) f.useBit = 0;
      else return f;
    }
    return candidates[0];
  }

  function suspendHighestFaultProcess(reason) {
    const active = simState.processes.filter((p) => !p.suspended);
    if (active.length <= 1) return null;

    const victimProc = active.reduce((a, b) => {
      const rateA = a.faults / Math.max(1, a.hits + a.faults);
      const rateB = b.faults / Math.max(1, b.hits + b.faults);
      return rateB > rateA ? b : a;
    });

    victimProc.suspended = true;
    victimProc.allocatedFrames = 0;

    simState.frames.forEach((f) => {
      if (f.owner === victimProc.id) {
        f.owner = null;
        f.page = null;
        f.loadedAt = -1;
        f.lastUsed = -1;
        f.useBit = 0;
      }
      if (f.assignedTo === victimProc.id) f.assignedTo = null;
    });

    allocateFrames(simState.processes, simState.frames, simState.alloc);
    return `${victimProc.id} suspended (${reason})`;
  }

  function stepForward() {
    if (!isLoaded || !simState) return false;

    const preSnap = cloneState(simState);

    while (simState.stepIdx < simState.schedule.length) {
      const item = simState.schedule[simState.stepIdx];
      const proc = simState.processes.find((p) => p.id === item.procId);
      if (!proc.suspended) break;
      simState.stepIdx++;
    }

    if (simState.stepIdx >= simState.schedule.length) {
      stopAutoRun();
      simState.lastOpText = "COMPLETED — All references processed";
      simState.lastOpClass = "op-hit";
      updateControlButtons();
      renderAll();
      return false;
    }

    snapshots.push(preSnap);

    const { procId, page } = simState.schedule[simState.stepIdx];
    const proc = simState.processes.find((p) => p.id === procId);
    const stepNum = simState.stepIdx + 1;

    simState.lastNewFrame = -1;
    simState.lastEvictedFrame = -1;

    const pipe = defaultPipeline();
    pipe.details[0] = `${proc.id} → P${page} (0..${proc.virtualPages - 1})`;

    let outcome = "";
    let frameUsed = "—";
    let evictedStr = "—";
    let note = "";

    if (page < 0 || page >= proc.virtualPages) {
      proc.illegal++;
      outcome = "ILLEGAL";
      pipe.classes = ["active-illegal", "active-illegal", "", ""];
      pipe.details[1] = `TRAP: Out of bounds`;
      pipe.details[2] = "Aborted";
      pipe.details[3] = "WSS unchanged";
      simState.lastOpText = `Step ${stepNum}: ${proc.id} → P${page} | ILLEGAL ACCESS`;
      simState.lastOpClass = "op-illegal";
      note = "Protection Fault";
    } else {
      proc.recentRefs.push(page);
      if (proc.recentRefs.length > simState.wsWindow) proc.recentRefs.shift();

      const hitFrame = simState.frames.find((f) => f.owner === proc.id && f.page === page);
      if (hitFrame) {
        proc.hits++;
        proc.recentOutcomes.push("H");
        if (proc.recentOutcomes.length > simState.wsWindow) proc.recentOutcomes.shift();

        hitFrame.lastUsed = stepNum;
        hitFrame.useBit = 1;
        outcome = "PAGE HIT";
        frameUsed = `F${hitFrame.frameId}`;
        simState.lastNewFrame = hitFrame.frameId;

        pipe.classes = ["active-hit", "active-hit", "", ""];
        pipe.details[1] = `Valid in F${hitFrame.frameId}`;
        pipe.details[2] = "No eviction";
        simState.lastOpText = `Step ${stepNum}: ${proc.id} → P${page} | PAGE HIT in F${hitFrame.frameId}`;
        simState.lastOpClass = "op-hit";
      } else {
        proc.faults++;
        proc.recentOutcomes.push("F");
        if (proc.recentOutcomes.length > simState.wsWindow) proc.recentOutcomes.shift();
        outcome = "PAGE FAULT";

        let targetFrame =
          simState.scope === "LOCAL"
            ? simState.frames.find((f) => f.owner === null && f.assignedTo === proc.id)
            : simState.frames.find((f) => f.owner === null);

        if (!targetFrame) {
          targetFrame = findVictimFrame(proc);
          evictedStr = `${targetFrame.owner}:P${targetFrame.page}`;
          simState.lastEvictedFrame = targetFrame.frameId;
          pipe.details[2] = `Evict ${evictedStr} → F${targetFrame.frameId}`;
        } else {
          pipe.details[2] = `Load free F${targetFrame.frameId}`;
        }

        targetFrame.owner = proc.id;
        targetFrame.page = page;
        targetFrame.loadedAt = stepNum;
        targetFrame.lastUsed = stepNum;
        targetFrame.useBit = 1;
        simState.lastNewFrame = targetFrame.frameId;
        frameUsed = `F${targetFrame.frameId}`;

        pipe.classes = ["active-fault", "active-fault", "active-fault", ""];
        pipe.details[1] = "Invalid (non-resident)";
        simState.lastOpText = `Step ${stepNum}: ${proc.id} → P${page} | PAGE FAULT → F${targetFrame.frameId}${evictedStr !== "—" ? ` (evicted ${evictedStr})` : ""}`;
        simState.lastOpClass = "op-fault";
      }

      const totalWss = simState.processes
        .filter((p) => !p.suspended)
        .reduce((sum, p) => sum + new Set(p.recentRefs).size, 0);
      const pffPct = Math.round(
        (proc.recentOutcomes.filter((x) => x === "F").length / Math.max(1, proc.recentOutcomes.length)) * 100
      );
      const isThrashing = totalWss > simState.totalFrames && pffPct >= simState.pffThreshold;
      pipe.classes[3] = isThrashing ? "active-illegal" : "active-hit";
      pipe.details[3] = `ΣWSS=${totalWss}, PFF=${pffPct}%`;

      if (isThrashing && simState.autoReduce) {
        const suspMsg = suspendHighestFaultProcess("Auto Thrash");
        if (suspMsg) note = suspMsg;
      }
    }

    simState.pipeline = pipe;

    const recentTrace = simState.trace.slice(-9);
    const recentFaults = recentTrace.filter((t) => t.outcome === "PAGE FAULT").length + (outcome === "PAGE FAULT" ? 1 : 0);
    const winRefs = recentTrace.length + 1;
    const overheadTime = recentFaults * simState.faultCost;
    const overheadPct = Math.round((overheadTime / (winRefs + overheadTime)) * 100);
    const cpuUtilPct = Math.max(0, 100 - overheadPct);

    simState.history.push({ step: stepNum, overheadPct, cpuUtilPct });
    simState.trace.push({ step: stepNum, procId: proc.id, page, outcome, frameUsed, evictedStr, note });

    simState.stepIdx++;
    updateControlButtons();
    renderAll();
    return true;
  }

  function stepBackward() {
    stopAutoRun();
    if (!isLoaded || !snapshots.length) return;
    simState = snapshots.pop();
    updateControlButtons();
    renderAll();
  }

  function startAutoRun() {
    if (!isLoaded || !simState) return;
    if (simState.stepIdx >= simState.schedule.length) return;
    if (runTimer) clearInterval(runTimer);
    runTimer = setInterval(() => {
      const ok = stepForward();
      if (!ok) stopAutoRun();
    }, getStepDelay());
    updateControlButtons();
  }

  function stopAutoRun() {
    if (runTimer) {
      clearInterval(runTimer);
      runTimer = null;
    }
    updateControlButtons();
  }

  function updateControlButtons() {
    const ready = isLoaded && Boolean(simState);
    const running = Boolean(runTimer);
    const done = ready && simState.stepIdx >= simState.schedule.length;

    prevBtn.disabled = !ready || snapshots.length === 0 || running;
    nextBtn.disabled = !ready || done || running;
    pauseBtn.disabled = !running;
    autoBtn.disabled = !ready || done || running;
    manualSuspendBtn.disabled = !ready || done;
  }

  function renderAll() {
    if (!simState) return;

    stepCounterEl.textContent = `${simState.stepIdx} / ${simState.schedule.length}`;
    summaryFramesEl.textContent = simState.totalFrames;

    const usedFrames = simState.frames.filter((f) => f.owner !== null).length;
    frameUsageBadge.textContent = `${usedFrames} / ${simState.totalFrames} Used`;

    currentRefBadge.textContent = simState.lastOpText;
    currentRefBadge.className = "current-op-bar" + (simState.lastOpClass ? " " + simState.lastOpClass : "");

    // 4-Stage Pipeline
    pipeEls.forEach((el, idx) => {
      el.classList.remove("active-hit", "active-fault", "active-illegal");
      if (simState.pipeline.classes[idx]) el.classList.add(simState.pipeline.classes[idx]);
      pipeDetailEls[idx].textContent = simState.pipeline.details[idx];
    });

    // Physical Frame Map
    frameMapEl.innerHTML = "";
    simState.frames.forEach((f) => {
      const box = document.createElement("div");
      box.className = "frame-box";
      if (f.owner === null) {
        box.classList.add("free");
        box.innerHTML = `<div class="frame-id">Frame ${f.frameId}</div><div class="frame-owner">FREE</div><div class="frame-meta">${f.assignedTo ? "Pool: " + f.assignedTo : "Shared"}</div>`;
      } else {
        const proc = simState.processes.find((p) => p.id === f.owner);
        box.style.borderColor = proc ? proc.color : "#334155";
        if (f.frameId === simState.lastNewFrame) box.classList.add("highlight-new");
        if (f.frameId === simState.lastEvictedFrame) box.classList.add("highlight-evict");
        box.innerHTML = `
          <div class="frame-id">Frame ${f.frameId}</div>
          <div class="frame-owner" style="color:${proc ? proc.color : "#000"}">${f.owner} : P${f.page}</div>
          <div class="frame-meta">Use:${f.useBit} | t=${f.lastUsed}</div>
        `;
      }
      frameMapEl.appendChild(box);
    });

    // Working Set Cards
    let totalWss = 0;
    wsMonitorEl.innerHTML = "";
    simState.processes.forEach((p) => {
      const wsSet = Array.from(new Set(p.recentRefs));
      if (!p.suspended) totalWss += wsSet.length;
      const pffPct =
        p.recentOutcomes.length === 0
          ? 0
          : Math.round((p.recentOutcomes.filter((x) => x === "F").length / p.recentOutcomes.length) * 100);
      const card = document.createElement("div");
      card.className = `ws-card ${p.suspended ? "suspended" : ""}`;
      card.innerHTML = `
        <div class="ws-card-top">
          <span><strong style="color:${p.color}">${p.id}</strong> (${p.allocatedFrames}F)</span>
          <span class="status-pill ${p.suspended ? "suspended" : pffPct >= simState.pffThreshold ? "thrashing" : "ok"}">
            ${p.suspended ? "SUSP" : `PFF: ${pffPct}%`}
          </span>
        </div>
        <div>W(t,&Delta;): <strong>{${wsSet.length ? wsSet.join(",") : "∅"}}</strong> (WSS=${wsSet.length})</div>
      `;
      wsMonitorEl.appendChild(card);
    });

    totalWssEl.textContent = totalWss;
    if (totalWss > simState.totalFrames) {
      thrashingStateEl.textContent = "THRASHING RISK";
      thrashingStateEl.className = "status-pill thrashing";
    } else {
      thrashingStateEl.textContent = "NORMAL";
      thrashingStateEl.className = "status-pill ok";
    }

    // Per-Process Stats Table & Summary
    let sumHits = 0;
    let sumFaults = 0;
    let sumIllegal = 0;
    statsTbody.innerHTML = "";
    simState.processes.forEach((p) => {
      sumHits += p.hits;
      sumFaults += p.faults;
      sumIllegal += p.illegal;
      const total = p.hits + p.faults + p.illegal;
      const faultRate = total === 0 ? "0%" : `${Math.round((p.faults / total) * 100)}%`;
      const tr = document.createElement("tr");
      tr.innerHTML = `
        <td><strong style="color:${p.color}">${p.id}</strong></td>
        <td>${p.allocatedFrames}</td>
        <td>${p.hits}</td>
        <td>${p.faults}</td>
        <td>${p.illegal}</td>
        <td>${faultRate}</td>
        <td><span class="status-pill ${p.suspended ? "suspended" : "ok"}">${p.suspended ? "SUSP" : "ACT"}</span></td>
      `;
      statsTbody.appendChild(tr);
    });

    const latestUtil = simState.history.length ? simState.history[simState.history.length - 1].cpuUtilPct : 100;
    resultSummaryBox.innerHTML = `Hits: <strong>${sumHits}</strong> &nbsp;|&nbsp; Faults: <strong>${sumFaults}</strong> &nbsp;|&nbsp; Illegal: <strong>${sumIllegal}</strong> &nbsp;|&nbsp; CPU: <strong>${latestUtil}%</strong>`;

    // Trace Table (most recent first)
    traceTbody.innerHTML = "";
    [...simState.trace].reverse().forEach((t) => {
      const cls = t.outcome === "PAGE HIT" ? "outcome-hit" : t.outcome === "PAGE FAULT" ? "outcome-fault" : "outcome-illegal";
      const label = t.outcome === "PAGE HIT" ? "HIT" : t.outcome === "PAGE FAULT" ? "FAULT" : "ILLEGAL";
      const tr = document.createElement("tr");
      tr.innerHTML = `
        <td>${t.step}</td>
        <td><strong>${t.procId}</strong></td>
        <td>P${t.page}</td>
        <td class="${cls}">${label}</td>
        <td>${t.frameUsed}</td>
        <td>${t.evictedStr}</td>
      `;
      traceTbody.appendChild(tr);
    });

    drawUtilChart();
    drawFaultsChart();
  }

  function drawUtilChart() {
    const ctx = utilCanvas.getContext("2d");
    const w = utilCanvas.width;
    const h = utilCanvas.height;
    ctx.clearRect(0, 0, w, h);

    const padL = 34;
    const padR = 12;
    const padT = 10;
    const padB = 18;
    const plotW = w - padL - padR;
    const plotH = h - padT - padB;

    ctx.strokeStyle = "#e2e8f0";
    ctx.lineWidth = 1;
    ctx.fillStyle = "#64748b";
    ctx.font = "10px sans-serif";
    for (let yPct = 0; yPct <= 100; yPct += 25) {
      const y = padT + plotH - (yPct / 100) * plotH;
      ctx.beginPath();
      ctx.moveTo(padL, y);
      ctx.lineTo(w - padR, y);
      ctx.stroke();
      ctx.fillText(`${yPct}%`, 2, y + 3);
    }

    const hist = simState.history;
    if (hist.length === 0) {
      ctx.fillText("Run simulation to plot utilization", padL + 60, h / 2);
      return;
    }

    const xStep = hist.length > 1 ? plotW / (hist.length - 1) : plotW;

    ctx.strokeStyle = "#16a34a";
    ctx.lineWidth = 2;
    ctx.beginPath();
    hist.forEach((pt, i) => {
      const x = padL + i * xStep;
      const y = padT + plotH - (pt.cpuUtilPct / 100) * plotH;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();

    ctx.strokeStyle = "#dc2626";
    ctx.lineWidth = 2;
    ctx.beginPath();
    hist.forEach((pt, i) => {
      const x = padL + i * xStep;
      const y = padT + plotH - (pt.overheadPct / 100) * plotH;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();
  }

  function drawFaultsChart() {
    const ctx = faultsCanvas.getContext("2d");
    const w = faultsCanvas.width;
    const h = faultsCanvas.height;
    ctx.clearRect(0, 0, w, h);

    const padL = 28;
    const padR = 12;
    const padT = 14;
    const padB = 20;
    const plotW = w - padL - padR;
    const plotH = h - padT - padB;

    const procs = simState.processes;
    const maxVal = Math.max(4, ...procs.map((p) => Math.max(p.hits, p.faults, p.illegal)));

    ctx.strokeStyle = "#cbd5e1";
    ctx.fillStyle = "#475569";
    ctx.font = "10px sans-serif";
    ctx.beginPath();
    ctx.moveTo(padL, padT);
    ctx.lineTo(padL, padT + plotH);
    ctx.lineTo(w - padR, padT + plotH);
    ctx.stroke();

    const groupW = plotW / procs.length;
    const barW = Math.min(20, groupW / 4.2);

    procs.forEach((p, idx) => {
      const baseX = padL + idx * groupW + groupW * 0.2;
      const vals = [
        { v: p.hits, color: "#2563eb" },
        { v: p.faults, color: "#d97706" },
        { v: p.illegal, color: "#7c3aed" }
      ];
      vals.forEach((item, bIdx) => {
        const barH = (item.v / maxVal) * plotH;
        const x = baseX + bIdx * (barW + 3);
        const y = padT + plotH - barH;
        ctx.fillStyle = item.color;
        ctx.fillRect(x, y, barW, barH);
        if (item.v > 0) {
          ctx.fillStyle = "#1e293b";
          ctx.fillText(String(item.v), x + 3, y - 2);
        }
      });
      ctx.fillStyle = "#334155";
      ctx.fillText(p.id, baseX + barW, h - 5);
    });
  }

    // Invalidate loaded state whenever any system input changes
    [frameCountEl, algoSelectEl, scopeSelectEl, allocSelectEl, wsWindowEl, pffThresholdEl, autoReduceEl, faultCostEl].forEach((el) => {
      el.addEventListener("input", () => invalidateLoadedState());
      el.addEventListener("change", () => invalidateLoadedState());
    });

    // Event Listeners
  document.querySelectorAll(".preset-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const key = btn.dataset.preset;
      const p = PRESETS[key];
      if (!p) return;
      document.querySelectorAll(".preset-btn").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      frameCountEl.value = p.frames;
      algoSelectEl.value = p.algo;
      scopeSelectEl.value = p.scope;
      allocSelectEl.value = p.alloc;
      wsWindowEl.value = p.wsWindow;
      pffThresholdEl.value = p.pffThreshold;
      autoReduceEl.checked = p.autoReduce;
      faultCostEl.value = p.faultCost;
      procConfigs = p.processes.map((proc) => ({ ...proc }));
      selectedProcIdx = 0;
      clearAlert();
      clearInvalidHighlights();
      renderProcEditor();
      setUnloadedState('Preset selected — click "Load / Start" to validate & initialize');
    });
  });

  startBtn.addEventListener("click", initSimulation);
  resetBtn.addEventListener("click", () => {
    clearAlert();
    clearInvalidHighlights();
    setUnloadedState('Reset complete — click "Load / Start" to validate & initialize');
  });
  prevBtn.addEventListener("click", stepBackward);
  nextBtn.addEventListener("click", stepForward);
  pauseBtn.addEventListener("click", stopAutoRun);
  autoBtn.addEventListener("click", startAutoRun);

  speedSliderEl.addEventListener("input", () => {
    if (runTimer) {
      clearInterval(runTimer);
      runTimer = setInterval(() => {
        const ok = stepForward();
        if (!ok) stopAutoRun();
      }, getStepDelay());
    }
  });

  manualSuspendBtn.addEventListener("click", () => {
    if (!isLoaded || !simState) return;
    snapshots.push(cloneState(simState));
    const msg = suspendHighestFaultProcess("Manual Reduction");
    if (msg) {
      renderAll();
    } else {
      snapshots.pop();
      showAlert("Error: Cannot suspend the last remaining active process — at least 1 process must stay active.");
    }
  });

  document.querySelectorAll(".out-tab").forEach((tab) => {
    tab.addEventListener("click", () => {
      const target = tab.dataset.tab;
      document.querySelectorAll(".out-tab").forEach((t) => t.classList.remove("active"));
      document.querySelectorAll(".out-tab-pane").forEach((p) => p.classList.remove("active"));
      tab.classList.add("active");
      document.getElementById(`tab-${target}`).classList.add("active");
      if (target === "overview" && simState) {
        drawUtilChart();
        drawFaultsChart();
      }
    });
  });

  // Show Back to Lab bar only when opened standalone (not inside shell iframe)
  const standaloneBar = document.getElementById("standalone-topbar");
  if (standaloneBar && window.self === window.top) {
    standaloneBar.hidden = false;
  }

  // Initial Load — require clicking "Load / Start" before Processing Panel controls activate
  renderProcEditor();
  setUnloadedState('Click "Load / Start" to validate inputs and initialize');
})();
