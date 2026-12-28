/**
 * Virtual Labs Phase 3 Shell Controller
 * Handles navigation, Markdown rendering, JSON quiz rendering,
 * simulation embedding, and feedback/rating modals.
 */
(function () {
  const contentEl = document.getElementById("vl-content");
  const navButtons = document.querySelectorAll(".vl-nav-link");
  const sidebarEl = document.getElementById("vl-sidebar");
  const menuToggleBtn = document.getElementById("menu-toggle");

  const modalBackdrop = document.getElementById("vl-modal-backdrop");
  const modalTitle = document.getElementById("vl-modal-title");
  const modalBody = document.getElementById("vl-modal-body");
  const modalClose = document.getElementById("vl-modal-close");

  const SECTION_MAP = {
    aim: { type: "md", path: "experiment/aim.md", heading: "Aim of Experiment" },
    theory: { type: "md", path: "experiment/theory.md", heading: "Theory" },
    pretest: { type: "quiz", path: "experiment/pretest.json", heading: "Pretest" },
    procedure: { type: "md", path: "experiment/procedure.md", heading: "Procedure" },
    simulation: { type: "sim", path: "experiment/simulation/index.html", heading: "Simulation" },
    posttest: { type: "quiz", path: "experiment/posttest.json", heading: "Posttest" },
    references: { type: "md", path: "experiment/references.md", heading: "References" },
    contributors: { type: "md", path: "experiment/contributors.md", heading: "Contributors" },
    feedback: { type: "feedback", heading: "Feedback" }
  };

  function escapeHtml(str) {
    return str
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
  }

  function formatInline(text) {
    let out = escapeHtml(text);
    // Inline code
    out = out.replace(/`([^`]+)`/g, "<code>$1</code>");
    // Bold
    out = out.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
    // Italic
    out = out.replace(/\*([^*]+)\*/g, "<em>$1</em>");
    // Links
    out = out.replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>');
    return out;
  }

  function renderMarkdown(mdText) {
    const lines = mdText.replace(/\r\n/g, "\n").split("\n");
    let html = "";
    let inCode = false;
    let codeLang = "";
    let inUl = false;
    let inOl = false;
    let inTable = false;
    let tableRows = [];

    function closeLists() {
      if (inUl) { html += "</ul>"; inUl = false; }
      if (inOl) { html += "</ol>"; inOl = false; }
    }

    function flushTable() {
      if (!inTable || tableRows.length === 0) return;
      html += "<table><thead><tr>";
      const headers = tableRows[0];
      headers.forEach((h) => { html += `<th>${formatInline(h)}</th>`; });
      html += "</tr></thead><tbody>";
      for (let i = 2; i < tableRows.length; i++) {
        html += "<tr>";
        tableRows[i].forEach((cell) => { html += `<td>${formatInline(cell)}</td>`; });
        html += "</tr>";
      }
      html += "</tbody></table>";
      inTable = false;
      tableRows = [];
    }

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];

      if (line.trim().startsWith("```")) {
        closeLists();
        flushTable();
        if (!inCode) {
          inCode = true;
          codeLang = line.trim().slice(3).trim();
          html += `<pre><code class="language-${escapeHtml(codeLang)}">`;
        } else {
          inCode = false;
          html += "</code></pre>";
        }
        continue;
      }

      if (inCode) {
        html += escapeHtml(line) + "\n";
        continue;
      }

      // Skip HTML comments
      if (line.trim().startsWith("<!--") && line.trim().endsWith("-->")) {
        continue;
      }

      // Table row
      if (line.trim().startsWith("|") && line.trim().endsWith("|")) {
        closeLists();
        inTable = true;
        const cells = line.trim().slice(1, -1).split("|").map((c) => c.trim());
        tableRows.push(cells);
        continue;
      } else {
        flushTable();
      }

      if (line.trim() === "---") {
        closeLists();
        html += "<hr />";
        continue;
      }

      if (line.trim() === "") {
        closeLists();
        continue;
      }

      // Headings
      const hMatch = line.match(/^(#{1,4})\s+(.*)$/);
      if (hMatch) {
        closeLists();
        const level = hMatch[1].length;
        const text = hMatch[2];
        if (level === 3 && text.toLowerCase().includes("aim of experiment")) {
          html += `<h3 class="section-underline">${formatInline(text)}</h3>`;
        } else {
          html += `<h${level}>${formatInline(text)}</h${level}>`;
        }
        continue;
      }

      // Ordered list
      const olMatch = line.match(/^\s*\d+[.)]\s+(.*)$/);
      if (olMatch) {
        if (inUl) { html += "</ul>"; inUl = false; }
        if (!inOl) { html += "<ol>"; inOl = true; }
        html += `<li>${formatInline(olMatch[1])}</li>`;
        continue;
      }

      // Unordered list
      const ulMatch = line.match(/^\s*[-*]\s+(.*)$/);
      if (ulMatch) {
        if (inOl) { html += "</ol>"; inOl = false; }
        if (!inUl) { html += "<ul>"; inUl = true; }
        html += `<li>${formatInline(ulMatch[1])}</li>`;
        continue;
      }

      closeLists();
      html += `<p>${formatInline(line)}</p>`;
    }

    closeLists();
    flushTable();
    return html;
  }

  function renderQuiz(data) {
    const questions = data.questions || [];
    let html = `
      <div style="margin-bottom:14px;display:flex;align-items:center;gap:14px;flex-wrap:wrap;">
        <span style="font-weight:600;">Choose difficulty:</span>
        <label style="display:inline-flex;align-items:center;gap:5px;cursor:pointer;">
          <input type="checkbox" class="vl-diff-cb" value="Beginner" checked /> Beginner
        </label>
        <label style="display:inline-flex;align-items:center;gap:5px;cursor:pointer;">
          <input type="checkbox" class="vl-diff-cb" value="Intermediate" checked /> Intermediate
        </label>
      </div>
      <form id="vl-quiz-form">`;

    questions.forEach((q, idx) => {
      const diff = q.difficulty || "Beginner";
      html += `<div class="quiz-card" data-qindex="${idx}" data-difficulty="${escapeHtml(diff)}">`;
      html += `<div class="quiz-question">${idx + 1}. ${escapeHtml(q.question)}</div>`;
      html += `<div class="quiz-options">`;
      Object.keys(q.answers).forEach((key) => {
        html += `
          <label class="quiz-option">
            <input type="radio" name="q_${idx}" value="${escapeHtml(key)}" />
            <span><strong>${escapeHtml(key)}.</strong> ${escapeHtml(String(q.answers[key]))}</span>
          </label>`;
      });
      html += `</div>`;
      html += `<div class="quiz-feedback" id="quiz-fb-${idx}" hidden></div>`;
      html += `</div>`;
    });

    html += `<button type="submit" class="vl-btn-blue">Submit Quiz</button> `;
    html += `<button type="button" id="vl-quiz-reset" class="vl-btn-blue" style="background:#555;">Reset Quiz</button>`;
    html += `</form>`;
    html += `<div id="vl-quiz-score" class="quiz-score-banner" hidden></div>`;

    contentEl.innerHTML = html;

    const form = document.getElementById("vl-quiz-form");
    const diffCbs = document.querySelectorAll(".vl-diff-cb");
    const applyDiffFilter = () => {
      const allowed = new Set(
        Array.from(diffCbs).filter((cb) => cb.checked).map((cb) => cb.value)
      );
      form.querySelectorAll(".quiz-card").forEach((card) => {
        card.style.display = allowed.has(card.dataset.difficulty) ? "" : "none";
      });
    };
    diffCbs.forEach((cb) => cb.addEventListener("change", applyDiffFilter));
    const resetBtn = document.getElementById("vl-quiz-reset");
    const scoreBanner = document.getElementById("vl-quiz-score");

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      let score = 0;
      questions.forEach((q, idx) => {
        const selected = form.querySelector(`input[name="q_${idx}"]:checked`);
        const fbEl = document.getElementById(`quiz-fb-${idx}`);
        fbEl.hidden = false;
        if (!selected) {
          fbEl.className = "quiz-feedback incorrect";
          fbEl.textContent = `Not answered. Correct answer: ${q.correctAnswer.toUpperCase()}. ${q.explanations[q.correctAnswer] || ""}`;
          return;
        }
        const ans = selected.value;
        if (ans === q.correctAnswer) {
          score++;
          fbEl.className = "quiz-feedback correct";
          fbEl.textContent = q.explanations[ans] || "Correct!";
        } else {
          fbEl.className = "quiz-feedback incorrect";
          fbEl.textContent = `${q.explanations[ans] || "Incorrect."} (Correct: ${q.correctAnswer.toUpperCase()})`;
        }
      });
      scoreBanner.hidden = false;
      scoreBanner.textContent = `Your Score: ${score} / ${questions.length} (${Math.round((score / questions.length) * 100)}%)`;
    });

    resetBtn.addEventListener("click", function () {
      form.reset();
      scoreBanner.hidden = true;
      questions.forEach((_, idx) => {
        const fbEl = document.getElementById(`quiz-fb-${idx}`);
        fbEl.hidden = true;
      });
    });
  }

  function renderSimulation() {
    contentEl.innerHTML = `
      <div class="sim-frame-wrap">
        <div class="sim-frame-bar">
          <span><strong>Interactive Simulator:</strong> Single-Bus CPU Datapath &amp; Register Organization</span>
          <a href="experiment/simulation/index.html" target="_blank" rel="noopener noreferrer" class="vl-btn-blue">Open Fullscreen</a>
        </div>
        <iframe class="sim-iframe" src="experiment/simulation/index.html" title="CPU Datapath Simulator"></iframe>
      </div>
    `;
  }

  function renderFeedback() {
    contentEl.innerHTML = `
      <h3 class="section-underline">Feedback</h3>
      <p>Share your feedback on the <strong>CPU Datapath and Register Organization</strong> Virtual Lab experiment.</p>
      <form id="vl-feedback-form" class="feedback-form">
        <div>
          <label for="fb-name">Name</label>
          <input id="fb-name" type="text" required placeholder="Enter your name" />
        </div>
        <div>
          <label for="fb-email">Email</label>
          <input id="fb-email" type="email" required placeholder="Enter your email" />
        </div>
        <div>
          <label for="fb-rating">Overall Experience</label>
          <select id="fb-rating">
            <option value="5">5 - Excellent</option>
            <option value="4">4 - Very Good</option>
            <option value="3">3 - Good</option>
            <option value="2">2 - Fair</option>
            <option value="1">1 - Needs Improvement</option>
          </select>
        </div>
        <div>
          <label for="fb-comments">Comments / Suggestions</label>
          <textarea id="fb-comments" rows="4" required placeholder="Write your feedback..."></textarea>
        </div>
        <div>
          <button type="submit" class="vl-btn-blue">Submit Feedback</button>
        </div>
      </form>
      <div id="vl-feedback-status" class="quiz-score-banner" hidden></div>
    `;

    document.getElementById("vl-feedback-form").addEventListener("submit", function (e) {
      e.preventDefault();
      const name = document.getElementById("fb-name").value.trim();
      const statusEl = document.getElementById("vl-feedback-status");
      statusEl.hidden = false;
      statusEl.textContent = `Thank you, ${name}! Your feedback for this Virtual Lab has been recorded.`;
      this.reset();
    });
  }

  async function loadSection(sectionKey) {
    const cfg = SECTION_MAP[sectionKey] || SECTION_MAP.aim;

    navButtons.forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.section === sectionKey);
    });

    if (cfg.type === "sim") {
      renderSimulation();
      return;
    }

    if (cfg.type === "feedback") {
      renderFeedback();
      return;
    }

    contentEl.innerHTML = "<p>Loading...</p>";
    try {
      const resp = await fetch(cfg.path);
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      if (cfg.type === "md") {
        const text = await resp.text();
        contentEl.innerHTML = renderMarkdown(text);
      } else if (cfg.type === "quiz") {
        const data = await resp.json();
        renderQuiz(data);
      }
    } catch (err) {
      contentEl.innerHTML = `<p style="color:#c5221f;">Unable to load <code>${escapeHtml(cfg.path)}</code> (${escapeHtml(err.message)}). If opening locally, please serve the folder over HTTP (e.g., <code>python -m http.server</code>).</p>`;
    }
  }

  window.navigateTo = function (sectionKey) {
    window.location.hash = sectionKey;
  };

  navButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      navigateTo(btn.dataset.section);
    });
  });

  menuToggleBtn.addEventListener("click", () => {
    sidebarEl.classList.toggle("collapsed");
  });

  // Modals
  function openModal(title, bodyHtml) {
    modalTitle.textContent = title;
    modalBody.innerHTML = bodyHtml;
    modalBackdrop.classList.add("open");
  }

  modalClose.addEventListener("click", () => {
    modalBackdrop.classList.remove("open");
  });

  const savedRating = localStorage.getItem("vlabs-rating");
  let currentRating = savedRating !== null ? Number(savedRating) : 4;
  const starsEl = document.querySelector(".vl-stars");

  function renderHeaderStars() {
    if (!starsEl) return;
    starsEl.innerHTML = "";
    starsEl.title = `${currentRating} out of 5 stars (click a star to change)`;
    for (let i = 1; i <= 5; i++) {
      const span = document.createElement("span");
      span.textContent = i <= currentRating ? "★" : "☆";
      span.style.cursor = "pointer";
      span.addEventListener("click", () => {
        currentRating = (currentRating === i && i === 1) ? 0 : i;
        localStorage.setItem("vlabs-rating", String(currentRating));
        renderHeaderStars();
      });
      starsEl.appendChild(span);
    }
  }
  renderHeaderStars();

  document.getElementById("rate-me-btn").addEventListener("click", () => {
    openModal("Rate This Experiment", `
      <p>How would you rate <strong>Demand Paging and Thrashing</strong>?</p>
      <div style="display:flex;align-items:center;gap:10px;margin-bottom:12px;">
        <button id="rate-dec-btn" class="vl-btn-blue" type="button" style="padding:4px 12px;">-</button>
        <span id="modal-rate-display" style="font-size:1.25rem;color:#f59e0b;letter-spacing:2px;"></span>
        <button id="rate-inc-btn" class="vl-btn-blue" type="button" style="padding:4px 12px;">+</button>
        <span id="modal-rate-num" style="font-weight:600;"></span>
      </div>
      <button id="rate-save-btn" class="vl-btn-blue" type="button">Save Rating</button>
    `);

    const updateModalRating = () => {
      document.getElementById("modal-rate-display").textContent =
        "★".repeat(currentRating) + "☆".repeat(5 - currentRating);
      document.getElementById("modal-rate-num").textContent = `${currentRating} / 5`;
      localStorage.setItem("vlabs-rating", String(currentRating));
      renderHeaderStars();
    };
    updateModalRating();

    document.getElementById("rate-dec-btn").addEventListener("click", () => {
      if (currentRating > 0) {
        currentRating--;
        updateModalRating();
      }
    });
    document.getElementById("rate-inc-btn").addEventListener("click", () => {
      if (currentRating < 5) {
        currentRating++;
        updateModalRating();
      }
    });
    document.getElementById("rate-save-btn").addEventListener("click", () => {
      document.getElementById("vl-modal-body").innerHTML =
        `<p>Thank you! Your rating (${currentRating} / 5) has been updated.</p>`;
    });
  });

  document.getElementById("report-bug-btn").addEventListener("click", () => {
    openModal("Report a Bug", `
      <p>Describe the issue you encountered:</p>
      <textarea rows="4" style="width:100%;padding:8px;margin-bottom:10px;" placeholder="Describe the bug..."></textarea>
      <button class="vl-btn-blue" onclick="document.getElementById('vl-modal-body').innerHTML='<p>Bug report recorded. Thank you!</p>';">Submit Report</button>
    `);
  });

  window.addEventListener("hashchange", () => {
    const key = window.location.hash.replace("#", "") || "aim";
    loadSection(key);
  });

  const initialKey = window.location.hash.replace("#", "") || "aim";
  loadSection(initialKey);
})();
