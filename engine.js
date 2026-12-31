/* Transcript parsing and requirement matching. No DOM, no network. */
(function (root) {
  const R = typeof module !== "undefined" ? require("./data.js") : root.REQ;

  const GRADE = { A: 10, "A-": 9, B: 8, "B-": 7, C: 6, "C-": 5, D: 4 };
  const isPass = (g) => g === "P" || g in GRADE;
  const PROJECT_BUCKETS = new Set(["btp", "hons", "summer", "seminar", "thesis"]);
  const REPEATABLE = /seminar|thesis$|independent study|^project/i;

  function parseTranscript(text) {
    const out = { branch: null, cgpa: null, courses: [] };
    let sem = "";
    for (const raw of text.split(/\r?\n/)) {
      const line = raw.replace(/\u00a0/g, " ").trim();
      let m;
      if (!out.branch && (m = line.match(/--\s*([A-Z]{3})\b/))) out.branch = m[1];
      if ((m = line.match(/^(Monsoon|Spring|Summer),?\s*(\d{4})/i))) { sem = m[1] + " " + m[2]; continue; }
      if ((m = line.match(/CGPA\s*:\s*([\d.]+)/))) { out.cgpa = parseFloat(m[1]); continue; }
      m = line.match(/^([A-Z]{2,4}\d[\d.]*[a-z]?)\s+(.+?)\s+(\d+(?:\.\d+)?)(?:\s+([A-Z]{1,2}[+-]?))?$/);
      if (!m) continue;
      const grade = m[4] || "";
      out.courses.push({
        id: out.courses.length, code: m[1], name: m[2].trim(), cr: parseFloat(m[3]), grade, sem,
        status: !grade ? "now" : isPass(grade) ? "done" : "failed",
      });
    }
    return out;
  }

  // IMS > Academics > My Courses > "Category wise Credits Total"
  function parseTotals(text) {
    if (!/Elective Type/i.test(text)) return null;
    const totals = [];
    for (const line of text.split(/\r?\n/)) {
      const m = line.trim().match(/^\d+\s+([A-Za-z].*?)\s+(\d+(?:\.\d+)?)$/);
      if (m) totals.push([m[1], parseFloat(m[2])]);
    }
    return totals.length ? totals : null;
  }

  const norm = (s) => s.toLowerCase().replace(/&/g, " and ").replace(/introduction/g, "intro")
    .replace(/[^a-z0-9]+/g, " ").trim().replace(/ iv$/, " 4").replace(/ iii$/, " 3").replace(/ ii$/, " 2").replace(/ i$/, " 1");

  const groupOf = (table, c) => Object.keys(table).find((g) => table[g].codes.includes(c.code) || table[g].name.test(c.name)) || null;

  // Buckets a course could fill, best guess first.
  function candidates(c, branch, has) {
    const n = c.name, p = c.code.slice(0, 2), level = parseInt((c.code.split(".")[1] || "0")[0], 10);
    const pick = (...ids) => ids.filter((id) => has.has(id));
    if (/honou?rs project/i.test(n)) return pick("hons", "btp");
    if (/summer project/i.test(n)) return pick("summer");
    if (/\bBTP\b|b\.?\s?tech\.? project/i.test(n)) return pick("btp", "open");
    if (/seminar/i.test(n) && c.cr <= 1) return pick("seminar");
    if (/^thesis\b(?!.*proposal)/i.test(n) || /9\.605$/.test(c.code)) return pick("thesis");
    if (c.cr === 0) return [];
    if (/independent study/i.test(n)) return pick("open", "stream", "domain", "cs");
    if (p === "HS" || c.code === "CS9.425") // CS9.425 (Social Science Perspective on HCI) is registered as an HSS elective
      return branch === "CHD" ? pick("domain", "open") : c.cr <= 2 ? pick("ethics", "hss", "open") : pick("hss", "open");
    if (p === "SC") return branch === "CND" ? pick("domain", "open") : pick("sci", "open");
    if (p === "MA") return pick("math", "open");
    if (has.has("ece") && (p === "EC" || R.ECE_OTHER.test(n) || groupOf(R.ECE_STARS, c))) return pick("ece", "open");
    if (branch === "CLD" && p === "CL") return pick("domain", "open");
    if (branch === "CGD" && p === "GS") return pick("domain", "open");
    if (has.has("bouquet") && groupOf(R.BOUQUETS, c)) return pick("bouquet", "stream", "open");
    if (has.has("breadth") && c.cr <= 2 && level === 3 && /CS|CG|GS|EC|CL/.test(p)) return pick("breadth", "open");
    if (p === "CS" || p === "CL") return pick("cs", "stream", "open");
    return pick("open");
  }

  function typeToBucket(type, has) {
    const first = (...ids) => ids.find((id) => has.has(id)) || null;
    if (/bouquet/i.test(type)) return first("bouquet", "cs");
    if (/found|breadth/i.test(type)) return first("breadth", "ece", "domain");
    if (/hss|human/i.test(type)) return first("hss", "domain");
    if (/open/i.test(type)) return first("open");
    if (/science/i.test(type)) return first("sci");
    if (/math/i.test(type)) return first("math");
    if (/^cs elec/i.test(type)) return first("cs", "stream", "open");
    if (/star|stream|^ec-/i.test(type)) return first("stream", "ece", "domain", "open");
    if (/elective/i.test(type)) return first("domain", "stream", "ece");
    return null;
  }

  // Find the cheapest assignment of passed electives that reproduces IMS's per-category credit totals.
  function fitTotals(items, totals, has) {
    const want = {};
    for (const [type, cr] of totals) { const id = typeToBucket(type, has); if (id) want[id] = (want[id] || 0) + cr; }
    const ids = Object.keys(want);
    let states = new Map([[ids.map((i) => want[i]).join(), { rem: ids.map((i) => want[i]), cost: 0, plan: [] }]]);
    for (const { c, opts } of items) {
      const next = new Map();
      const put = (rem, cost, plan) => { const k = rem.join(); if (!next.has(k) || next.get(k).cost > cost) next.set(k, { rem, cost, plan }); };
      for (const s of states.values()) {
        put(s.rem, s.cost + 50, [...s.plan, null]);
        ids.forEach((id, i) => {
          if (s.rem[i] < c.cr) return;
          const rem = s.rem.slice(); rem[i] -= c.cr;
          const rank = opts.indexOf(id);
          put(rem, s.cost + (rank < 0 ? 6 : rank), [...s.plan, id]);
        });
      }
      states = next;
    }
    let best = null;
    for (const s of states.values()) {
      const left = s.rem.reduce((a, x) => a + x, 0), cost = s.cost + left * 10;
      if (!best || cost < best.cost) best = { cost, plan: s.plan, exact: left === 0 && !s.plan.includes(null) };
    }
    return best;
  }

  /* overrides: { courseId: bucketId | "core:<index>" | "none" } */
  function evaluate(transcript, branchCode, { totals = null, overrides = {} } = {}) {
    const B = R.BRANCHES[branchCode];
    let defs = B.buckets.map((x) => ({ ...x }));
    // B.Tech honours replaces the BTP with four honours projects and one summer project.
    if (!B.dual && transcript.courses.some((c) => /honou?rs project/i.test(c.name)))
      defs = defs.flatMap((d) => (d.id === "btp" ? [{ id: "hons", need: 8, unit: 2 }, { id: "summer", need: 4, unit: 4 }] : [d]));
    const has = new Set(defs.map((d) => d.id));

    // One live attempt per course; a failed attempt only matters if nothing replaced it.
    const best = new Map(), order = { done: 0, now: 1, failed: 2 };
    for (const c of transcript.courses) {
      const key = REPEATABLE.test(c.name) ? c.code + "#" + c.id : c.code;
      const prev = best.get(key);
      if (!prev || order[c.status] < order[prev.status]) best.set(key, c);
    }
    const live = [...best.values()].filter((c) => c.status !== "failed");
    const failed = [...best.values()].filter((c) => c.status === "failed");

    const used = new Set();
    const core = B.core.map(([name, cr, codes, group], i) => ({ i, name, cr, codes, group, course: null, failed: null }));
    for (const [id, to] of Object.entries(overrides)) {
      const c = live.find((x) => x.id === +id), k = /^core:(\d+)$/.exec(to);
      if (c && k && core[+k[1]]) { core[+k[1]].course = c; used.add(c.id); }
    }
    const fits = (k, c) => !(c.id in overrides) && !used.has(c.id);
    // Names first: the published plans have typos and clashes in their course codes.
    for (const by of [(k, c) => norm(k.name) === norm(c.name), (k, c) => k.codes.includes(c.code)])
      for (const k of core) {
        if (k.course) continue;
        const c = live.find((x) => fits(k, x) && by(k, x));
        if (c) { k.course = c; used.add(c.id); }
      }
    for (const k of core) if (!k.course) k.failed = failed.find((c) => k.codes.includes(c.code) || norm(k.name) === norm(c.name)) || null;

    const workshops = !B.dual ? [] : R.WORKSHOPS.map(([name, re, when]) => {
      const c = live.find((x) => x.cr === 0 && re.test(x.name));
      if (c) used.add(c.id);
      return { name, when, course: c || null };
    });

    const buckets = defs.map((d) => ({ ...d, courses: [] }));
    const byId = Object.fromEntries(buckets.map((x) => [x.id, x]));
    const sum = (list, st) => list.filter((c) => !st || c.status === st).reduce((a, c) => a + c.cr, 0);
    const extra = [];
    const queue = [];
    for (const c of live) {
      if (used.has(c.id)) continue;
      const o = overrides[c.id];
      if (o === "none") extra.push(c);
      else if (o && byId[o]) byId[o].courses.push(c);
      else queue.push({ c, opts: candidates(c, branchCode, has) });
    }

    let fit = null;
    const isElective = (x) => x.opts.length && !PROJECT_BUCKETS.has(x.opts[0]) && !["ethics"].includes(x.opts[0]);
    if (totals) {
      // Manually placed courses already account for part of the IMS totals.
      const remaining = totals.map(([t, cr]) => [t, cr]);
      for (const x of buckets) for (const c of x.courses) if (c.status === "done") {
        const row = remaining.find(([t, cr]) => typeToBucket(t, has) === x.id && cr >= c.cr);
        if (row) row[1] -= c.cr;
      }
      const items = queue.filter((x) => x.c.status === "done" && isElective(x));
      fit = fitTotals(items, remaining, has);
      items.forEach((x, i) => { if (fit.plan[i]) { byId[fit.plan[i]].courses.push(x.c); x.placed = true; } });
    }
    for (const status of ["done", "now"]) {
      const items = queue.filter((x) => !x.placed && x.c.status === status);
      for (let rank = 0; rank < 4; rank++)
        for (const x of items) {
          const t = !x.placed && byId[x.opts[rank]];
          if (t && sum(t.courses) < t.need) { t.courses.push(x.c); x.placed = true; }
        }
      for (const x of items) if (!x.placed) extra.push(x.c);
    }

    for (const x of buckets) {
      x.label = x.id === "domain" && B.domain ? [B.domain, B.domain.replace(/s$/, "")] : R.LABELS[x.id];
      x.done = sum(x.courses, "done"); x.now = sum(x.courses, "now");
      x.left = Math.max(0, x.need - x.done - x.now);
      x.leftCount = Math.ceil(x.left / x.unit);
      x.project = PROJECT_BUCKETS.has(x.id);
    }

    const coreLeft = core.filter((k) => !k.course);
    const taught = buckets.filter((x) => !x.project);
    const passed = live.filter((c) => c.status === "done");
    const honsGrades = (byId.hons ? byId.hons.courses : []).filter((c) => c.grade in GRADE);
    const honsGpa = honsGrades.length ? honsGrades.reduce((a, c) => a + GRADE[c.grade] * c.cr, 0) / sum(honsGrades) : null;

    const checks = [];
    const group = (bucket, table, g) => bucket.courses.find((c) => groupOf(table, c) === g) || null;
    if (byId.bouquet) for (const g of ["Theory", "Systems"]) {
      const c = group(byId.bouquet, R.BOUQUETS, g);
      checks.push({ text: `At least one ${g} bouquet course`, state: c ? c.status : "todo", detail: c ? c.name : "None found yet" });
    }
    if (byId.ece) for (const g of ["Electronics", "Communications"]) {
      const c = group(byId.ece, R.ECE_STARS, g);
      checks.push({ text: `One star elective from ${g}`, state: c ? c.status : "todo", detail: c ? c.name : "None found yet" });
    }
    if (transcript.cgpa != null) checks.push({ text: `CGPA of at least ${B.cgpa.toFixed(1)}`, state: transcript.cgpa >= B.cgpa ? "done" : "todo", detail: `Currently ${transcript.cgpa}` });
    if (byId.hons) checks.push({ text: "Honours project GPA above 8", state: honsGpa == null ? "todo" : honsGpa > 8 ? (byId.hons.done >= byId.hons.need ? "done" : "now") : "todo", detail: honsGpa == null ? "No graded honours project yet" : `Currently ${honsGpa.toFixed(2)}` });

    return {
      branch: branchCode, info: B, core, buckets, workshops, extra, checks, fit,
      coursesLeft: coreLeft.length + taught.reduce((a, x) => a + x.leftCount, 0),
      coursesNow: core.filter((k) => k.course && k.course.status === "now").length + taught.reduce((a, x) => a + x.courses.filter((c) => c.status === "now").length, 0),
      creditsDone: sum(passed.filter((c) => !(byId.seminar && byId.seminar.courses.includes(c)) && !(byId.thesis && byId.thesis.courses.includes(c)))),
      bouquetOf: (c) => groupOf(R.BOUQUETS, c),
    };
  }

  const api = { parseTranscript, parseTotals, evaluate };
  if (typeof module !== "undefined") module.exports = api; else root.Engine = api;
})(this);
