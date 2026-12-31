(() => {
  const { BRANCHES } = REQ;
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const icon = (st) => `<svg aria-hidden="true"><use href="#i-${st}"/></svg>`;
  const WORDS = { done: "done", now: "in progress", todo: "still to take" };
  const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;
  const cap = (s) => s[0].toUpperCase() + s.slice(1);
  const list = (a) => (a.length < 2 ? a.join("") : a.slice(0, -1).join(", ") + " and " + a.at(-1));

  const mac = /Mac|iPhone|iPad/.test(navigator.platform);
  const macKeys = (el) => el.querySelectorAll("kbd").forEach((k) => { if (k.textContent === "Ctrl") k.textContent = "Cmd"; });

  let transcript = null, totals = null, overrides = {}, branch = "CSE", source = null, waiting = null, slotNo = 0;

  $("branch").innerHTML = `<option value="">Read it from my transcript</option>` + Object.entries(BRANCHES).map(([k, b]) => `<option value="${k}">${k}: ${esc(b.name)}</option>`).join("");

  function slot(status, title, sub, menu = "") {
    return `<li class="slot ${status}${menu ? " movable" : ""}" style="--n:${slotNo++}">${icon(status)}<div><b>${esc(title)}</b><small>${esc(sub)}<span class="sr">, ${WORDS[status]}</span></small></div>${menu}</li>`;
  }

  function courseSlot(c, r, here) {
    const targets = [
      ...r.buckets.filter((b) => !b.project).map((b) => [b.id, b.label[0]]),
      ...r.core.filter((k) => !k.course).map((k) => ["core:" + k.i, "Counts as " + k.name]),
      ["none", "Does not count"],
    ];
    const opts = targets.map(([v, l]) => `<option value="${v}"${v === here ? " selected" : ""}>${esc(l)}</option>`).join("");
    const group = here === "bouquet" ? r.bouquetOf(c) : null;
    return slot(c.status, c.name, [c.grade ? "Grade " + c.grade : c.sem, plural(c.cr, "credit"), group].filter(Boolean).join(", "),
      `<select data-course="${c.id}" aria-label="Category for ${esc(c.name)}" title="Change category">${opts}</select>`);
  }

  const need = (left, now) => (left ? `${plural(left, "credit")} to go` : now ? "Done after this semester" : "Complete");

  // Core courses, gathered under the category they belong to.
  function coreGroups(r) {
    const groups = new Map();
    for (const k of r.core) {
      if (!groups.has(k.group)) groups.set(k.group, { id: "core-" + groups.size, name: k.group, items: [], need: 0, done: 0, now: 0, left: 0 });
      const g = groups.get(k.group);
      g.items.push(k); g.need += k.cr; g[k.course ? k.course.status : "left"] += k.cr;
    }
    return [...groups.values()];
  }

  function coreRow(g) {
    const items = [...g.items].sort((a, b) => !!a.course - !!b.course);
    const slots = items.map((k) => (k.course
      ? slot(k.course.status, k.course.name, [k.course.grade ? "Grade " + k.course.grade : k.course.sem, plural(k.course.cr, "credit")].join(", "))
      : slot("todo", k.name, k.failed ? `Retake, ${k.failed.grade} in ${k.failed.sem}` : plural(k.cr, "credit"))));
    return `<div class="row" id="cat-${g.id}"><div><h3>${esc(g.name)}</h3><p class="need">${need(g.left, g.now)}</p><p>${g.done + g.now} of ${g.need} taken</p></div><ul class="slots">${slots.join("")}</ul></div>`;
  }

  function summary(rows) {
    const cell = (n) => `<td>${n || "<span class=\"nil\">0</span>"}</td>`;
    return `<h2>Credits by category</h2><div class="scroll"><table><thead><tr><th scope="col">Category</th><th scope="col">Required</th><th scope="col">Done</th><th scope="col">In progress</th><th scope="col">Still needed</th></tr></thead><tbody>${rows.map((x) =>
      `<tr><th scope="row"><a href="#cat-${x.id}">${esc(x.name)}</a></th>${cell(x.need)}${cell(x.done)}${cell(x.now)}<td class="${x.left ? "short" : ""}">${x.left || icon("done") + "<span class=\"sr\">0, covered</span>"}</td></tr>`).join("")}</tbody></table></div>`;
  }

  function bucketRow(b, r) {
    const status = need(b.left, b.now);
    const filled = b.courses.map((c) => (b.project ? slot(c.status, c.name, [c.grade ? "Grade " + c.grade : c.sem, plural(c.cr, "credit")].join(", ")) : courseSlot(c, r, b.id)));
    let left = b.left;
    const empty = Array.from({ length: b.leftCount }, () => {
      const cr = Math.min(b.unit, left); left -= cr;
      return slot("todo", cap(b.label[1]), plural(cr, "credit"));
    });
    return `<div class="row" id="cat-${b.id}"><div><h3>${esc(b.label[0])}</h3><p class="need">${status}</p><p>${b.done + b.now} of ${b.need} taken</p></div><ul class="slots">${filled.join("")}${empty.join("")}</ul></div>`;
  }

  function render(fresh) {
    const r = Engine.evaluate(transcript, branch, { totals, overrides });
    slotNo = 0;
    const taught = r.buckets.filter((b) => !b.project), projects = r.buckets.filter((b) => b.project);
    const coreLeft = r.core.filter((k) => !k.course);
    const parts = [
      ...(coreLeft.length ? [plural(coreLeft.length, "core course")] : []),
      ...taught.filter((b) => b.leftCount).map((b) => plural(b.leftCount, b.label[1])),
    ];
    const projLeft = projects.filter((b) => b.leftCount).map((b) => (b.id === "thesis" ? `${b.left} thesis credits` : plural(b.leftCount, b.label[1])));

    const groups = coreGroups(r);
    const creditsLeft = [...groups, ...taught].reduce((a, x) => a + x.left, 0);
    $("headline").textContent = creditsLeft ? `${plural(creditsLeft, "course credit")} left to take` : "No course credits left to take";
    $("subline").textContent = [
      parts.length ? `You need ${r.coursesLeft} more ${r.coursesLeft === 1 ? "course" : "courses"}: ${list(parts)}.` : "",
      r.coursesNow ? parts.length ? `This counts the ${plural(r.coursesNow, "course")} you're taking now as passed.` : `You'll be done with coursework once you pass the ${plural(r.coursesNow, "course")} you're taking now.` : "",
      projLeft.length ? `You also have ${list(projLeft)} left.` : "",
    ].filter(Boolean).join(" ");
    $("programme").textContent = `${branch}: ${r.info.name}`;
    $("note").hidden = true;

    $("summary").innerHTML = summary([...taught, ...groups, ...projects].map((x) => ({ ...x, name: x.name || x.label[0] })));
    $("electives").innerHTML = "<h2>Electives</h2>" + taught.map((b) => bucketRow(b, r)).join("");
    $("core").innerHTML = "<h2>Core courses</h2>" + groups.map(coreRow).join("");

    $("projects").innerHTML = `<h2>${r.info.dual ? "Projects and research" : "Projects"}</h2>` + projects.map((b) => bucketRow(b, r)).join("") +
      (r.workshops.length ? `<div class="row"><div><h3>Workshops</h3><p>These carry no credits but you still have to do them. Older batches may not need the first one.</p></div><ul class="slots">${r.workshops.map((w) => slot(w.course ? w.course.status : "todo", w.name, w.course ? w.course.sem : w.when)).join("")}</ul></div>` : "");

    $("checks").innerHTML = `<h2>Other rules</h2><ul class="checks">${r.checks.map((c) => `<li><span class="chip ${c.state}">${icon(c.state)}</span><span>${esc(c.text)}<span class="sr">, ${c.state === "todo" ? "not met" : WORDS[c.state]}</span></span><span>${esc(c.detail)}</span></li>`).join("")}</ul>`;

    $("extra").innerHTML = r.extra.length ? `<h2>Not counted</h2><div class="row"><div><p>These didn't fit into any category that still had room. Click one to move it.</p></div><ul class="slots">${r.extra.map((c) => courseSlot(c, r, "none")).join("")}</ul></div>` : "";

    $("exact").innerHTML = totals
      ? `<h2>${r.fit.exact ? "Your electives match IMS" : "Your electives don't quite match IMS"}</h2><p>${r.fit.exact
          ? "They add up to the same category totals. More than one arrangement can give those totals though, so click an elective to move it if it's still in the wrong place."
          : "I couldn't get them to add up to the same category totals. Click any elective that's in the wrong place to move it."}</p>`
      : `<h2>Is something in the wrong category?</h2><p>Your transcript doesn't show which category you registered a course under, so this page guesses from the course code. You can click any elective to move it, or copy the totals from IMS and let the page work it out:</p>
         <ol><li>Open <b>My Courses</b> under <b>Academics</b> in IMS and click <b>Category wise Credits Total</b>.</li><li>Click on the table that opens, copy it with <kbd>Ctrl</kbd> <kbd>A</kbd> then <kbd>Ctrl</kbd> <kbd>C</kbd>, and paste it here.</li></ol>`;
    if (mac) macKeys($("exact"));

    if (!r.info.sources.some((s) => s.id === source)) showSource(r.info.sources[0].id);
    $("result").classList.toggle("fresh", !!fresh);
  }

  function showSource(id) {
    const all = BRANCHES[branch].sources, s = all.find((x) => x.id === id);
    source = id;
    $("tabs").innerHTML = all.map((x) => `<button data-source="${x.id}" aria-pressed="${x.id === id}">${esc(x.label)}</button>`).join("");
    const url = `${s.file}#page=${s.page}`;
    // A fresh frame, because viewers ignore a changed #page on a document that is already open.
    const old = $("pdf"), next = old.cloneNode();
    next.src = url + "&view=FitH";
    old.replaceWith(next);
    $("pdflink").href = url;
  }

  function fail(msg) {
    if ($("start").hidden) { $("note").hidden = false; $("note").textContent = msg; $("note").scrollIntoView({ block: "center" }); }
    else { $("error").hidden = false; $("error").textContent = msg; }
  }

  function accept(text) {
    $("error").hidden = true;
    const t = Engine.parseTotals(text);
    if (t) {
      if (!transcript) return fail("That looks like the category totals table. Paste your transcript first and then paste this again.");
      totals = t; overrides = {}; render();
      return $("exact").scrollIntoView({ block: "center" });
    }
    const parsed = Engine.parseTranscript(text);
    if (!parsed.courses.length) return fail("I couldn't find any courses in what you pasted. Try clicking on the transcript itself in IMS before you press Ctrl A.");
    const chosen = $("branch").value || parsed.branch;
    if (!BRANCHES[chosen]) {
      waiting = text;
      $("branch").focus();
      return fail("I couldn't tell which branch you're in. Pick it from the menu above and I'll carry on with what you pasted.");
    }
    branch = chosen; waiting = null;
    transcript = parsed; totals = null; overrides = {}; source = null;
    $("start").hidden = true; $("result").hidden = false;
    render(true);
    scrollTo(0, 0);
    $("headline").focus({ preventScroll: true });
  }

  document.addEventListener("paste", (e) => {
    const text = e.clipboardData.getData("text/plain");
    if (!text.trim()) return;
    e.preventDefault();
    accept(text);
  });
  // Typed or dropped text, and mobile keyboards that skip the paste event.
  $("box").addEventListener("input", () => { const v = $("box").value; if (v.length > 80) { $("box").value = ""; accept(v); } });
  $("try").addEventListener("click", async () => accept(await (await fetch("tests/sample.txt")).text()));
  $("reset").addEventListener("click", () => {
    transcript = totals = source = null; overrides = {};
    $("result").hidden = true; $("start").hidden = false; $("box").focus(); scrollTo(0, 0);
  });
  $("branch").addEventListener("change", () => { if (waiting) accept(waiting); });
  $("tabs").addEventListener("click", (e) => { const id = e.target.dataset.source; if (id) showSource(id); });
  $("result").addEventListener("change", (e) => {
    const id = e.target.dataset.course;
    if (id) { overrides[id] = e.target.value; render(); document.querySelector(`[data-course="${id}"]`)?.focus(); }
  });
  if (mac) macKeys(document);
})();
