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

  let transcript = null, types = [], overrides = {}, branch = null, source = null, slotNo = 0;

  function slot(status, title, sub, menu = "") {
    return `<li class="slot ${status}${menu ? " movable" : ""}" style="--n:${slotNo++}">${icon(status)}<div><b>${esc(title)}</b><small>${esc(sub)}<span class="sr">, ${WORDS[status]}</span></small></div>${menu}</li>`;
  }

  function courseSlot(c, r, here) {
    const targets = [
      ...r.buckets.map((b) => [b.id, b.label[0]]),
      ...r.core.filter((k) => !k.course).map((k) => ["core:" + k.i, "Counts as " + k.name]),
      ["none", "Does not count"],
    ];
    const opts = targets.map(([v, l]) => `<option value="${v}"${v === here ? " selected" : ""}>${esc(l)}</option>`).join("");
    const group = here === "bouquet" || here === "ece" ? r.areaOf(c) : null;
    return slot(c.status, c.name, [c.grade ? "Grade " + c.grade : c.sem, plural(c.cr, "credit"), group].filter(Boolean).join(", "),
      `<select data-course="${c.id}" aria-label="Category for ${esc(c.name)}" title="Change category">${opts}</select>`);
  }

  const need = (left, now, open) => (open ? `Up to ${plural(left, "credit")} to go` : left ? `${plural(left, "credit")} to go` : now ? "Done after this semester" : "Complete");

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
      `<tr><th scope="row"><a href="#cat-${x.id}">${esc(x.name)}</a></th>${cell(x.need)}${cell(x.done)}${cell(x.now)}<td class="${x.left ? "short" : ""}">${x.open ? `<small>up to</small> ${x.left}` : x.left || icon("done") + "<span class=\"sr\">0, covered</span>"}</td></tr>`).join("")}</tbody></table></div>`;
  }

  function bucketRow(b, r) {
    const status = need(b.left, b.now, b.open);
    const filled = b.courses.map((c) => (b.project ? slot(c.status, c.name, [c.grade ? "Grade " + c.grade : c.sem, plural(c.cr, "credit")].join(", ")) : courseSlot(c, r, b.id)));
    let left = b.left;
    const empty = Array.from({ length: b.open ? 0 : b.leftCount }, () => {
      const cr = Math.min(b.unit, left); left -= cr;
      return slot("todo", cap(b.label[1]), plural(cr, "credit"));
    });
    return `<div class="row" id="cat-${b.id}"><div><h3>${esc(b.label[0])}</h3><p class="need">${status}</p><p>${b.done + b.now} of ${b.need} taken</p></div><ul class="slots">${filled.join("")}${empty.join("")}</ul></div>`;
  }

  // "Spring 2025" on the transcript is the Spring semester of 2024-25 on the MY Courses page.
  function imsSemester(sem) {
    const [name, y] = sem.split(" "), start = name === "Monsoon" ? +y : y - 1;
    return y ? `${start}-${String(start + 1).slice(2)} ${name}` : "Other courses";
  }

  function sortPanel(r) {
    const sems = new Map();
    for (const c of r.unsorted) sems.set(c.sem, [...(sems.get(c.sem) || []), c]);
    const targets = [
      ...r.buckets.map((b) => [b.id, b.label[0]]),
      ...r.core.filter((k) => !k.course).map((k) => ["core:" + k.i, "Counts as " + k.name]),
      ["none", "Does not count"],
    ].map(([v, l]) => `<option value="${v}">${esc(l)}</option>`).join("");
    const row = (c) => `<li><label for="sort-${c.id}">${esc(c.name)}<small>${plural(c.cr, "credit")}${c.types.length ? `, listed in IMS as ${esc(list(c.types))}` : ""}</small></label><select id="sort-${c.id}" data-course="${c.id}"><option value="">Choose a category</option>${targets}</select></li>`;
    return (r.unsorted.some((c) => !c.types.length)
      ? `<p>In IMS, open <b>MY Courses</b> under <b>Academics</b> and choose one of the semesters below. Click on the list of courses, press <kbd>Ctrl</kbd> <kbd>A</kbd> then <kbd>Ctrl</kbd> <kbd>C</kbd>, and paste it here with <kbd>Ctrl</kbd> <kbd>V</kbd>. Repeat this for each semester, or choose the categories yourself if you remember what you registered for.</p>`
      : `<p>IMS has these under a category that isn't in your branch's requirements, so please choose where they count.</p>`) +
      [...sems].map(([sem, cs]) => `<h3>${esc(imsSemester(sem))}</h3><ul>${cs.map(row).join("")}</ul>`).join("");
  }

  function render(fresh) {
    const r = Engine.evaluate(transcript, branch, { types, overrides });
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
    const unsorted = r.unsorted.length;
    $("headline").textContent = unsorted ? `${unsorted === 1 ? "One course still needs" : `${unsorted} courses still need`} a category`
      : creditsLeft ? `${plural(creditsLeft, "course credit")} left to take` : "No course credits left to take";
    $("subline").textContent = unsorted
      ? "Many courses can count in more than one category, and your transcript doesn't say which one you registered for. The numbers below are exact once these are sorted."
      : [
        parts.length ? `You need ${r.coursesLeft} more ${r.coursesLeft === 1 ? "course" : "courses"}: ${list(parts)}.` : "",
        r.coursesNow ? parts.length ? `This counts the ${plural(r.coursesNow, "course")} you're taking now as passed.` : `You'll be done with coursework once you pass the ${plural(r.coursesNow, "course")} you're taking now.` : "",
        projLeft.length ? `You also have ${list(projLeft)} left.` : "",
      ].filter(Boolean).join(" ");
    $("sort").innerHTML = unsorted ? sortPanel(r) : "";
    if (mac) macKeys($("sort"));
    $("programme").textContent = `${branch}: ${r.info.name}`;
    $("note").hidden = true;

    $("summary").innerHTML = summary([...taught, ...groups, ...projects].map((x) => ({ ...x, name: x.name || x.label[0] })));
    $("electives").innerHTML = "<h2>Electives</h2>" + taught.map((b) => bucketRow(b, r)).join("");
    $("core").innerHTML = "<h2>Core courses</h2>" + groups.map(coreRow).join("");

    $("projects").innerHTML = `<h2>${r.info.dual ? "Projects and research" : "Projects"}</h2>` + projects.map((b) => bucketRow(b, r)).join("") +
      (r.workshops.length ? `<div class="row"><div><h3>Workshops</h3><p>These carry no credits but you still have to do them. Older batches may not need the first one.</p></div><ul class="slots">${r.workshops.map((w) => slot(w.course ? w.course.status : "todo", w.name, w.course ? w.course.sem : w.when)).join("")}</ul></div>` : "");

    $("checks").innerHTML = `<h2>Other rules</h2><ul class="checks">${r.checks.map((c) => `<li><span class="chip ${c.state}">${icon(c.state)}</span><span>${esc(c.text)}<span class="sr">, ${c.state === "todo" ? "not met" : WORDS[c.state]}</span></span><span>${esc(c.detail)}</span></li>`).join("")}</ul>`;

    $("extra").innerHTML = r.extra.length ? `<h2>Not counted</h2><div class="row"><div><p>These are in a category that was already full, or carry no credits. You can click one to move it.</p></div><ul class="slots">${r.extra.map((c) => courseSlot(c, r, "none")).join("")}</ul></div>` : "";

    if ($("source").open && !source) showSource(r.info.sources[0].id);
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

  function addTypes(rows) {
    if (!rows.length) return fail("I couldn't find any courses in what you pasted. Try clicking on the list of courses in MY Courses before you press " + (mac ? "Cmd" : "Ctrl") + " A.");
    if (!transcript) return fail("That's a MY Courses page. Paste your transcript first and then paste this again.");
    const before = Engine.evaluate(transcript, branch, { types, overrides }).unsorted;
    types = types.concat(rows);
    render();
    if (before.length && !before.some((c) => rows.some((t) => t.code === c.code))) return fail("That semester doesn't have any of the courses that still need a category. Check the year and semester you chose in IMS.");
    // The headline counts down, so it shows that the paste worked.
    scrollTo(0, 0); $("headline").focus({ preventScroll: true });
  }

  function accept(text, rows = []) {
    $("error").hidden = true;
    const pasted = Engine.parseTypes(text);
    if (pasted) return addTypes(pasted);
    const parsed = Engine.parseTranscript(text);
    if (!parsed.courses.length) return fail("I couldn't find any courses in what you pasted. Try clicking on the transcript itself in IMS before you press " + (mac ? "Cmd" : "Ctrl") + " A.");
    if (!BRANCHES[parsed.branch]) return fail(parsed.branch ? `Your transcript says ${parsed.branch}, and this page doesn't have the requirements for that branch yet.` : "I couldn't find your branch in what you pasted. Make sure you copy the whole transcript, including the line with B.Tech in it.");
    branch = parsed.branch;
    transcript = parsed; types = rows; overrides = {}; source = null;
    $("start").hidden = true; $("result").hidden = false; $("source").open = false;
    render(true);
    scrollTo(0, 0);
    $("headline").focus({ preventScroll: true });
  }

  // The bookmark opens this page from IMS and sends the course rows over.
  const IMS = "https://ims.iiit.ac.in";
  $("bookmark").addEventListener("click", (e) => { e.preventDefault(); fail("Drag this button to your bookmarks bar, then click it there while you have IMS open."); });
  fetch("bookmarklet.js", { cache: "no-cache" }).then((r) => r.text()).then((code) => {
    $("bookmark").href = "javascript:" + encodeURIComponent(code.replace(/^\/\*[^]*?\*\/\s*/, "").replace("__SITE__", location.origin + location.pathname));
  });
  if (location.hash === "#ims" && window.opener) {
    history.replaceState(null, "", location.pathname);
    $("start").classList.add("waiting");
    $("status").hidden = false;
    addEventListener("message", (e) => {
      if (e.origin !== IMS || !e.data) return;
      $("start").classList.remove("waiting"); $("status").hidden = true;
      if (e.data.error) { $("byhand").open = true; return fail(String(e.data.error)); }
      accept(String(e.data.transcript), Engine.parseTypes(String(e.data.courses)) || []);
    });
    window.opener.postMessage("ready", IMS);
  }

  document.addEventListener("paste", (e) => {
    const text = e.clipboardData.getData("text/plain");
    if (!text.trim()) return;
    e.preventDefault();
    accept(text);
  });
  // Typed or dropped text, and mobile keyboards that skip the paste event.
  $("box").addEventListener("input", () => { const v = $("box").value; if (v.length > 80) { $("box").value = ""; accept(v); } });
  $("try").addEventListener("click", async () => {
    const [text, courses] = await Promise.all(["tests/sample.txt", "tests/sample-courses.txt"].map(async (f) => (await fetch(f)).text()));
    accept(text, Engine.parseTypes(courses));
  });
  $("reset").addEventListener("click", () => {
    transcript = source = null; types = []; overrides = {};
    $("result").hidden = true; $("start").hidden = false; scrollTo(0, 0);
  });
  // The PDFs are large, so nothing loads until someone opens this section.
  $("source").addEventListener("toggle", () => { if ($("source").open && !source) showSource(BRANCHES[branch].sources[0].id); });
  $("tabs").addEventListener("click", (e) => { const id = e.target.dataset.source; if (id) showSource(id); });
  $("result").addEventListener("change", (e) => {
    const id = e.target.dataset.course;
    if (!id || !e.target.value) return;
    const next = e.target.closest("#sort") && [...$("sort").querySelectorAll("select")].find((s) => s.value === "")?.id;
    overrides[id] = e.target.value; render();
    (next ? $(next) : document.querySelector(`[data-course="${id}"]`))?.focus({ preventScroll: true });
  });
  if (mac) {
    macKeys(document);
    // The videos were recorded on Windows, so their key overlays say Ctrl.
    document.querySelectorAll(".mac-note").forEach((n) => { n.hidden = false; });
  }
})();
