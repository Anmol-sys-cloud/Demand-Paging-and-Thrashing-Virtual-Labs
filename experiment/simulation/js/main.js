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

  let simState = null;
  let runTimer = null;

  // DOM Elements
  const frameCountEl = document.getElementById("frame-count");
  const algoSelectEl = document.getElementById("algo-select");
  const scopeSelectEl = document.getElementById("scope-select");
  const allocSelectEl = document.getElementById("alloc-select");
  const wsWindowEl = document.getElementById("ws-window");
  const pffThresholdEl = document.getElementById("pff-threshold");
  const autoReduceEl = document.getElementById("auto-reduce");
  const faultCostEl = document.getElementById("fault-cost");
  const processInputsContainer = document.getElementById("process-inputs-container");

  const initBtn = document.getElementById("init-btn");
  const stepBtn = document.getElementById("step-btn");
  const runBtn = document.getElementById("run-btn");
  const pauseBtn = document.getElementById("pause-btn");
  const resetBtn = document.getElementById("reset-btn");
  const manualSuspendBtn = document.getElementById("manual-suspend-btn");

  const alertBox = document.getElementById("alert-box");
  const stepCounterEl = document.getElementById("step-counter");
  const currentRefBadge = document.getElementById("current-ref-badge");
  const frameUsageBadge = document.getElementById("frame-usage-badge");
  const frameMapEl = document.getElementById("frame-map");
  const wsMonitorEl = document.getElementById("ws-monitor");
  const totalWssEl = document.getElementById("total-wss");
  const summaryFramesEl = document.getElementById("summary-frames");
  const thrashingStateEl = document.getElementById("thrashing-state");
  const statsTbody = document.getElementById("stats-tbody");
  const traceTbody = document.getElementById("trace-tbody");

  const pipeSteps = [
    document.getElementById("pipe-1"),
    document.getElementById("pipe-2"),
    document.getElementById("pipe-3"),
    document.getElementById("pipe-4")
  ];
  const pipeDetails = [
    document.getElementById("pipe-1-detail"),
    document.getElementById("pipe-2-detail"),
    document.getElementById("pipe-3-detail"),
    document.getElementById("pipe-4-detail")
  ];

  const utilCanvas = document.getElementById("util-chart");
  const faultsCanvas = document.getElementById("faults-chart");

  function generatePatternRefs(pattern, virtualPages, count = 12) {
    const vp = Math.max(2, virtualPages);
    const arr = [];
    if (pattern === "locality") {
      const hot = Math.min(3, vp);
      for (let i = 0; i < count; i++) {
        arr.push(i % 4 === 3 && vp > hot ? hot : i % hot);
      }
    } else if (pattern === "sequential") {
      for (let i = 0; i < count; i++) arr.push(i % vp);
    } else if (pattern === "thrashing") {
      for (let i = 0; i < count; i++) arr.push(i % vp);
    } else if (pattern === "random") {
      for (let i = 0; i < count; i++) arr.push(Math.floor(Math.random() * vp));
    }
    return arr.join(", ");
  }

  function renderProcessInputs(procs) {
    processInputsContainer.innerHTML = "";
    procs.forEach((p, idx) => {
      const card = document.createElement("div");
      card.className = "proc-input-card";
      card.innerHTML = `
        <div class="proc-input-header">
          <span class="proc-badge" style="background:${PROC_COLORS[idx]}">${p.id}</span>
          <label style="font-size:0.82rem;cursor:pointer;">
            <input type="checkbox" class="proc-enable" data-idx="${idx}" ${p.enabled ? "checked" : ""} />
            Active
          </label>
        </div>
        <div class="proc-row">
          <div style="flex:1">
            <label>Virtual Pages</label>
            <input type="number" class="proc-vp" data-idx="${idx}" min="2" max="20" value="${p.virtualPages}" />
          </div>
          <div style="flex:1.4">
            <label>Locality Pattern</label>
            <select class="proc-pattern" data-idx="${idx}">
              <option value="locality" ${p.pattern === "locality" ? "selected" : ""}>High Locality</option>
              <option value="sequential" ${p.pattern === "sequential" ? "selected" : ""}>Sequential</option>
              <option value="thrashing" ${p.pattern === "thrashing" ? "selected" : ""}>Thrashing Loop</option>
              <option value="random" ${p.pattern === "random" ? "selected" : ""}>Random</option>
              <option value="custom" ${p.pattern === "custom" ? "selected" : ""}>Custom</option>
            </select>
          </div>
        </div>
        <div class="proc-row">
          <div style="flex:1">
            <label>Reference String (comma-separated)</label>
            <input type="text" class="proc-refs" data-idx="${idx}" value="${p.refs}" />
          </div>
        </div>
      `;
      processInputsContainer.appendChild(card);
    });

    processInputsContainer.querySelectorAll(".proc-pattern").forEach((sel) => {
      sel.addEventListener("change", (e) => {
        const idx = Number(e.target.dataset.idx);
        const vp = Number(processInputsContainer.querySelector(`.proc-vp[data-idx="${idx}"]`).value) || 6;
        if (e.target.value !== "custom") {
          const refsInput = processInputsContainer.querySelector(`.proc-refs[data-idx="${idx}"]`);
          refsInput.value = generatePatternRefs(e.target.value, vp, 14);
        }
      });
    });
  }

  function showAlert(msg) {
    alertBox.textContent = msg;
    alertBox.hidden = false;
  }

  function clearAlert() {
    alertBox.hidden = true;
    alertBox.textContent = "";
  }

  function readConfigAndInit() {
    stopAutoRun();
    clearAlert();

    const totalFrames = Math.max(2, Math.min(24, Number(frameCountEl.value) || 8));
    const algo = algoSelectEl.value;
    const scope = scopeSelectEl.value;
    const alloc = allocSelectEl.value;
    const wsWindow = Math.max(2, Math.min(20, Number(wsWindowEl.value) || 6));
    const pffThreshold = Math.max(20, Math.min(100, Number(pffThresholdEl.value) || 60));
    const autoReduce = autoReduceEl.checked;
    const faultCost = Math.max(1, Math.min(50, Number(faultCostEl.value) || 10));

    const processes = [];
    for (let i = 0; i < 4; i++) {
      const enabled = processInputsContainer.querySelector(`.proc-enable[data-idx="${i}"]`).checked;
      if (!enabled) continue;
      const vp = Math.max(2, Number(processInputsContainer.querySelector(`.proc-vp[data-idx="${i}"]`).value) || 6);
      const refsRaw = processInputsContainer.querySelector(`.proc-refs[data-idx="${i}"]`).value;
      const refs = refsRaw
        .split(/[\s,]+/)
        .map((s) => s.trim())
        .filter((s) => s !== "")
        .map(Number)
        .filter((n) => !Number.isNaN(n));

      if (refs.length === 0) continue;
      processes.push({
        id: `P${i + 1}`,
        color: PROC_COLORS[i],
        virtualPages: vp,
        refs,
        refIdx: 0,
        allocatedFrames: 0,
        hits: 0,
        faults: 0,
        illegal: 0,
        recentRefs: [],
        recentOutcomes: [], // 'H' or 'F'
        suspended: false
      });
    }

    if (processes.length === 0) {
      showAlert("Please enable at least one process with a valid reference string.");
      return;
    }

    // Build interleaved round-robin schedule of references
    const schedule = [];
    const maxLen = Math.max(...processes.map((p) => p.refs.length));
    for (let r = 0; r < maxLen; r++) {
      for (const p of processes) {
        if (r < p.refs.length) {
          schedule.push({ procId: p.id, page: p.refs[r] });
        }
      }
    }

    // Frame allocation
    const frames = Array.from({ length: totalFrames }, (_, idx) => ({
      frameId: idx,
      owner: null, // procId
      page: null,
      loadedAt: -1,
      lastUsed: -1,
      useBit: 0,
      assignedTo: null // used for LOCAL scope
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
      history: [], // { step, overheadPct, cpuUtilPct }
      trace: []
    };

    stepBtn.disabled = false;
    runBtn.disabled = false;
    pauseBtn.disabled = true;
    manualSuspendBtn.disabled = false;

    resetPipeline();
    renderAll();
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

    // Tag frames for LOCAL scope
    let cursor = 0;
    active.forEach((p) => {
      for (let k = 0; k < p.allocatedFrames && cursor < totalFrames; k++) {
        frames[cursor].assignedTo = p.id;
        cursor++;
      }
    });
  }

  function resetPipeline() {
    pipeSteps.forEach((el) => el.classList.remove("active-hit", "active-fault", "active-illegal"));
    pipeDetails[0].textContent = "Waiting for reference...";
    pipeDetails[1].textContent = "Valid / Non-Resident / Illegal";
    pipeDetails[2].textContent = "Free frame or victim selection";
    pipeDetails[3].textContent = "Track WSS & Thrashing";
    currentRefBadge.textContent = 'READY — Click "Next Step" or "Run All"';
  }

  function findVictimFrame(proc) {
    const { frames, algo, scope, schedule, stepIdx } = simState;
    const candidates =
      scope === "LOCAL"
        ? frames.filter((f) => f.owner === proc.id || (f.assignedTo === proc.id && f.owner !== null))
        : frames.filter((f) => f.owner !== null);

    if (candidates.length === 0) {
      return frames[0];
    }

    if (algo === "FCFS") {
      return candidates.reduce((a, b) => (a.loadedAt <= b.loadedAt ? a : b));
    }
    if (algo === "LRU") {
      return candidates.reduce((a, b) => (a.lastUsed <= b.lastUsed ? a : b));
    }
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
    // CLOCK
    const n = frames.length;
    for (let tries = 0; tries < n * 2; tries++) {
      const f = frames[simState.clockHand];
      simState.clockHand = (simState.clockHand + 1) % n;
      const eligible = scope === "GLOBAL" || f.owner === proc.id || f.assignedTo === proc.id;
      if (!eligible || f.owner === null) continue;
      if (f.useBit === 1) {
        f.useBit = 0;
      } else {
        return f;
      }
    }
    return candidates[0];
  }

  function suspendHighestFaultProcess(reason) {
    const active = simState.processes.filter((p) => !p.suspended);
    if (active.length <= 1) return null;

    // Pick active process with highest fault rate (or most faults)
    const victimProc = active.reduce((a, b) => {
      const rateA = a.faults / Math.max(1, a.hits + a.faults);
      const rateB = b.faults / Math.max(1, b.hits + b.faults);
      return rateB > rateA ? b : a;
    });

    victimProc.suspended = true;
    victimProc.allocatedFrames = 0;

    // Free its frames
    simState.frames.forEach((f) => {
      if (f.owner === victimProc.id) {
        f.owner = null;
        f.page = null;
        f.loadedAt = -1;
        f.lastUsed = -1;
        f.useBit = 0;
      }
      if (f.assignedTo === victimProc.id) {
        f.assignedTo = null;
      }
    });

    allocateFrames(simState.processes, simState.frames, simState.alloc);
    return `${victimProc.id} suspended (${reason})`;
  }

  function stepSimulation() {
    if (!simState) return false;

    // Skip references belonging to suspended processes
    while (simState.stepIdx < simState.schedule.length) {
      const item = simState.schedule[simState.stepIdx];
      const proc = simState.processes.find((p) => p.id === item.procId);
      if (!proc.suspended) break;
      simState.stepIdx++;
    }

    if (simState.stepIdx >= simState.schedule.length) {
      stopAutoRun();
      stepBtn.disabled = true;
      runBtn.disabled = true;
      currentRefBadge.textContent = "COMPLETED";
      return false;
    }

    const { procId, page } = simState.schedule[simState.stepIdx];
    const proc = simState.processes.find((p) => p.id === procId);
    const stepNum = simState.stepIdx + 1;

    simState.lastNewFrame = -1;
    simState.lastEvictedFrame = -1;
    pipeSteps.forEach((el) => el.classList.remove("active-hit", "active-fault", "active-illegal"));

    currentRefBadge.textContent = `Step ${stepNum}: ${proc.id} → Page ${page}`;
    pipeDetails[0].textContent = `${proc.id} requests Page ${page} (Limit: 0..${proc.virtualPages - 1})`;

    let outcome = "";
    let frameUsed = "—";
    let evictedStr = "—";
    let note = "";

    // 1. Check Illegal Access
    if (page < 0 || page >= proc.virtualPages) {
      proc.illegal++;
      outcome = "ILLEGAL ACCESS";
      pipeSteps[0].classList.add("active-illegal");
      pipeSteps[1].classList.add("active-illegal");
      pipeDetails[1].textContent = `TRAP: Page ${page} ≥ ${proc.virtualPages} (Out of Bounds)`;
      pipeDetails[2].textContent = "Aborted — No frame allocated";
      pipeDetails[3].textContent = "Working set unchanged";
      note = "Segmentation / Protection Fault";
    } else {
      // Update Working Set window
      proc.recentRefs.push(page);
      if (proc.recentRefs.length > simState.wsWindow) {
        proc.recentRefs.shift();
      }

      // 2. Check if resident in physical frames
      const hitFrame = simState.frames.find((f) => f.owner === proc.id && f.page === page);
      if (hitFrame) {
        proc.hits++;
        proc.recentOutcomes.push("H");
        if (proc.recentOutcomes.length > simState.wsWindow) proc.recentOutcomes.shift();

        hitFrame.lastUsed = stepNum;
        hitFrame.useBit = 1;
        outcome = "PAGE HIT";
        frameUsed = `F${hitFrame.frameId}`;

        pipeSteps[0].classList.add("active-hit");
        pipeSteps[1].classList.add("active-hit");
        pipeDetails[1].textContent = `Valid (v): Resident in Frame F${hitFrame.frameId}`;
        pipeDetails[2].textContent = "No eviction needed";
      } else {
        // Non-resident Page Fault
        proc.faults++;
        proc.recentOutcomes.push("F");
        if (proc.recentOutcomes.length > simState.wsWindow) proc.recentOutcomes.shift();
        outcome = "PAGE FAULT";

        pipeSteps[0].classList.add("active-fault");
        pipeSteps[1].classList.add("active-fault");
        pipeSteps[2].classList.add("active-fault");
        pipeDetails[1].textContent = `Invalid (i): Non-resident valid page`;

        // Find free frame (respecting LOCAL scope if applicable)
        let targetFrame =
          simState.scope === "LOCAL"
            ? simState.frames.find((f) => f.owner === null && f.assignedTo === proc.id)
            : simState.frames.find((f) => f.owner === null);

        if (!targetFrame) {
          targetFrame = findVictimFrame(proc);
          evictedStr = `${targetFrame.owner}:P${targetFrame.page} (F${targetFrame.frameId})`;
          simState.lastEvictedFrame = targetFrame.frameId;
          pipeDetails[2].textContent = `Evicted ${evictedStr} → Loaded ${proc.id}:P${page}`;
        } else {
          pipeDetails[2].textContent = `Loaded ${proc.id}:P${page} into free Frame F${targetFrame.frameId}`;
        }

        targetFrame.owner = proc.id;
        targetFrame.page = page;
        targetFrame.loadedAt = stepNum;
        targetFrame.lastUsed = stepNum;
        targetFrame.useBit = 1;
        simState.lastNewFrame = targetFrame.frameId;
        frameUsed = `F${targetFrame.frameId}`;
      }

      // 4. Check Working Set & Thrashing
      const totalWss = simState.processes
        .filter((p) => !p.suspended)
        .reduce((sum, p) => sum + new Set(p.recentRefs).size, 0);

      const pffPct = Math.round(
        (proc.recentOutcomes.filter((x) => x === "F").length / Math.max(1, proc.recentOutcomes.length)) * 100
      );

      const isThrashing = totalWss > simState.totalFrames && pffPct >= simState.pffThreshold;
      pipeSteps[3].classList.add(isThrashing ? "active-illegal" : "active-hit");
      pipeDetails[3].textContent = `ΣWSS=${totalWss}, ${proc.id} PFF=${pffPct}%`;

      if (isThrashing && simState.autoReduce) {
        const suspMsg = suspendHighestFaultProcess("Auto-Thrashing Mitigation");
        if (suspMsg) note = suspMsg;
      }
    }

    // Compute Paging Overhead & Useful CPU Utilization over recent window
    const recentTrace = simState.trace.slice(-9);
    const recentFaults =
      recentTrace.filter((t) => t.outcome === "PAGE FAULT").length + (outcome === "PAGE FAULT" ? 1 : 0);
    const windowRefs = recentTrace.length + 1;
    const overheadTime = recentFaults * simState.faultCost;
    const overheadPct = Math.round((overheadTime / (windowRefs + overheadTime)) * 100);
    const cpuUtilPct = Math.max(0, 100 - overheadPct);

    simState.history.push({ step: stepNum, overheadPct, cpuUtilPct });
    simState.trace.push({
      step: stepNum,
      procId: proc.id,
      page,
      outcome,
      frameUsed,
      evictedStr,
      note
    });

    simState.stepIdx++;
    renderAll();
    return true;
  }

  function startAutoRun() {
    if (!simState) readConfigAndInit();
    if (!simState) return;
    runBtn.disabled = true;
    pauseBtn.disabled = false;
    stepBtn.disabled = true;
    runTimer = setInterval(() => {
      const ok = stepSimulation();
      if (!ok) stopAutoRun();
    }, 280);
  }

  function stopAutoRun() {
    if (runTimer) {
      clearInterval(runTimer);
      runTimer = null;
    }
    if (simState && simState.stepIdx < simState.schedule.length) {
      runBtn.disabled = false;
      stepBtn.disabled = false;
    }
    pauseBtn.disabled = true;
  }

  function renderAll() {
    if (!simState) return;
    stepCounterEl.textContent = `${simState.stepIdx} / ${simState.schedule.length}`;
    summaryFramesEl.textContent = simState.totalFrames;

    // Frame Map
    const usedFrames = simState.frames.filter((f) => f.owner !== null).length;
    frameUsageBadge.textContent = `${usedFrames} / ${simState.totalFrames} Frames Used`;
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

    // Working Set & Thrashing Monitor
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
          <span><strong style="color:${p.color}">${p.id}</strong> (Alloc: ${p.allocatedFrames} frames)</span>
          <span class="status-pill ${p.suspended ? "suspended" : pffPct >= simState.pffThreshold ? "thrashing" : "ok"}">
            ${p.suspended ? "SUSPENDED" : `PFF: ${pffPct}%`}
          </span>
        </div>
        <div>Working Set W(t, &Delta;): <strong>{ ${wsSet.length ? wsSet.join(", ") : "∅"} }</strong> (WSS = ${wsSet.length})</div>
      `;
      wsMonitorEl.appendChild(card);
    });

    totalWssEl.textContent = totalWss;
    if (totalWss > simState.totalFrames) {
      thrashingStateEl.textContent = "THRASHING RISK (ΣWSS > M)";
      thrashingStateEl.className = "status-pill thrashing";
    } else {
      thrashingStateEl.textContent = "NORMAL";
      thrashingStateEl.className = "status-pill ok";
    }

    // Per-Process Statistics Table
    statsTbody.innerHTML = "";
    simState.processes.forEach((p) => {
      const total = p.hits + p.faults + p.illegal;
      const faultRate = total === 0 ? "0%" : `${Math.round((p.faults / total) * 100)}%`;
      const tr = document.createElement("tr");
      tr.innerHTML = `
        <td><strong style="color:${p.color}">${p.id}</strong></td>
        <td>0 .. ${p.virtualPages - 1} (${p.virtualPages} pages)</td>
        <td>${p.allocatedFrames}</td>
        <td>${total}</td>
        <td>${p.hits}</td>
        <td>${p.faults}</td>
        <td>${p.illegal}</td>
        <td>${faultRate}</td>
        <td><span class="status-pill ${p.suspended ? "suspended" : "ok"}">${p.suspended ? "SUSPENDED" : "ACTIVE"}</span></td>
      `;
      statsTbody.appendChild(tr);
    });

    // Trace Log (most recent first)
    traceTbody.innerHTML = "";
    [...simState.trace].reverse().forEach((t) => {
      const cls =
        t.outcome === "PAGE HIT"
          ? "outcome-hit"
          : t.outcome === "PAGE FAULT"
          ? "outcome-fault"
          : "outcome-illegal";
      const tr = document.createElement("tr");
      tr.innerHTML = `
        <td>${t.step}</td>
        <td><strong>${t.procId}</strong></td>
        <td>P${t.page}</td>
        <td class="${cls}">${t.outcome}</td>
        <td>${t.frameUsed}</td>
        <td>${t.evictedStr}</td>
        <td>${t.note || "—"}</td>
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

    const padL = 40;
    const padR = 16;
    const padT = 16;
    const padB = 28;
    const plotW = w - padL - padR;
    const plotH = h - padT - padB;

    // Grid & Axes
    ctx.strokeStyle = "#e2e8f0";
    ctx.lineWidth = 1;
    ctx.fillStyle = "#64748b";
    ctx.font = "11px sans-serif";
    for (let yPct = 0; yPct <= 100; yPct += 25) {
      const y = padT + plotH - (yPct / 100) * plotH;
      ctx.beginPath();
      ctx.moveTo(padL, y);
      ctx.lineTo(w - padR, y);
      ctx.stroke();
      ctx.fillText(`${yPct}%`, 6, y + 4);
    }

    const hist = simState.history;
    if (hist.length === 0) {
      ctx.fillText("Run simulation to plot CPU utilization & paging overhead", padL + 40, h / 2);
      return;
    }

    const xStep = hist.length > 1 ? plotW / (hist.length - 1) : plotW;

    // CPU Utilization (green)
    ctx.strokeStyle = "#16a34a";
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    hist.forEach((pt, i) => {
      const x = padL + i * xStep;
      const y = padT + plotH - (pt.cpuUtilPct / 100) * plotH;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();

    // Paging Overhead (red)
    ctx.strokeStyle = "#dc2626";
    ctx.lineWidth = 2.2;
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

    const padL = 36;
    const padR = 16;
    const padT = 18;
    const padB = 28;
    const plotW = w - padL - padR;
    const plotH = h - padT - padB;

    const procs = simState.processes;
    const maxVal = Math.max(
      4,
      ...procs.map((p) => Math.max(p.hits, p.faults, p.illegal))
    );

    ctx.strokeStyle = "#e2e8f0";
    ctx.fillStyle = "#64748b";
    ctx.font = "11px sans-serif";
    ctx.beginPath();
    ctx.moveTo(padL, padT);
    ctx.lineTo(padL, padT + plotH);
    ctx.lineTo(w - padR, padT + plotH);
    ctx.stroke();

    const groupW = plotW / procs.length;
    const barW = Math.min(24, groupW / 4.2);

    procs.forEach((p, idx) => {
      const baseX = padL + idx * groupW + groupW * 0.2;
      const vals = [
        { v: p.hits, color: "#2563eb" },
        { v: p.faults, color: "#d97706" },
        { v: p.illegal, color: "#7c3aed" }
      ];

      vals.forEach((item, bIdx) => {
        const barH = (item.v / maxVal) * plotH;
        const x = baseX + bIdx * (barW + 4);
        const y = padT + plotH - barH;
        ctx.fillStyle = item.color;
        ctx.fillRect(x, y, barW, barH);
        if (item.v > 0) {
          ctx.fillStyle = "#1e293b";
          ctx.fillText(String(item.v), x + 4, y - 4);
        }
      });

      ctx.fillStyle = "#334155";
      ctx.fillText(p.id, baseX + barW, h - 10);
    });
  }

  // Event Listeners
  initBtn.addEventListener("click", readConfigAndInit);
  stepBtn.addEventListener("click", stepSimulation);
  runBtn.addEventListener("click", startAutoRun);
  pauseBtn.addEventListener("click", stopAutoRun);
  resetBtn.addEventListener("click", readConfigAndInit);

  manualSuspendBtn.addEventListener("click", () => {
    if (!simState) return;
    const msg = suspendHighestFaultProcess("Manual Reduction");
    if (msg) {
      renderAll();
    } else {
      showAlert("At least one active process must remain.");
    }
  });

  document.querySelectorAll(".preset-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const p = PRESETS[btn.dataset.preset];
      if (!p) return;
      frameCountEl.value = p.frames;
      algoSelectEl.value = p.algo;
      scopeSelectEl.value = p.scope;
      allocSelectEl.value = p.alloc;
      wsWindowEl.value = p.wsWindow;
      pffThresholdEl.value = p.pffThreshold;
      autoReduceEl.checked = p.autoReduce;
      faultCostEl.value = p.faultCost;
      renderProcessInputs(p.processes);
      readConfigAndInit();
    });
  });

  // Initial Load
  renderProcessInputs(DEFAULT_PROCESSES);
  readConfigAndInit();
})();
