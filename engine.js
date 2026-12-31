/* Transcript parsing and requirement matching. No DOM, no network. */
(function (root) {
  const R = typeof module !== "undefined" ? require("./data.js") : root.REQ;

  const GRADE = { A: 10, "A-": 9, B: 8, "B-": 7, C: 6, "C-": 5, D: 4 };
  const isPass = (g) => g === "P" || g in GRADE;
  const PROJECT_BUCKETS = new Set(["btp", "hons", "summer", "seminar", "thesis"]);
  // IMS calls the thesis "MS/PhD Thesis-8 Credits" and the like. The thesis workshops are separate.
  const isThesis = (c) => (/\bthesis\b/i.test(c.name) && !/proposal|writing|workshop/i.test(c.name)) || /9\.605$/.test(c.code);
  const isRepeatable = (c) => isThesis(c) || /seminar|independent study|^project/i.test(c.name) || /9\.600$/.test(c.code);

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

  // One semester of IMS > Academics > MY Courses, whose "Course Type" column is the category a course was registered under.
  function parseTypes(text) {
    if (!/Course Type/i.test(text)) return null;
    const rows = [];
    for (const line of text.split(/\r?\n/)) {
      const cells = line.replace(/\u00a0/g, " ").split("\t").map((x) => x.trim());
      const i = cells.findIndex((x) => /^[A-Z]{2,4}\d[\d.]*[a-z]?$/.test(x));
      if (i < 0 || !cells[i + 3] || /reject|drop|cancel|withdr/i.test(cells[i + 2])) continue;
      rows.push({ code: cells[i], name: cells[i + 1], type: cells[i + 3] });
    }
    return rows;
  }

  const norm = (s) => s.toLowerCase().replace(/&/g, " and ").replace(/introduction/g, "intro")
    .replace(/[^a-z0-9]+/g, " ").trim().replace(/ iv$/, " 4").replace(/ iii$/, " 3").replace(/ ii$/, " 2").replace(/ i$/, " 1");

  const groupOf = (table, c) => Object.keys(table).find((g) => table[g].codes.includes(c.code) || table[g].name.test(c.name)) || null;

  // Projects, seminars and the thesis are clear from their names. Nothing else is.
  function projectBucket(c, has) {
    const n = c.name, first = (...ids) => ids.find((id) => has.has(id)) || null;
    if (/honou?rs project/i.test(n)) return first("hons");
    if (/summer project/i.test(n)) return first("summer");
    if (/\bBTP\b|b\.?\s?tech\.? project/i.test(n)) return first("btp");
    if (/9\.600$/.test(c.code) || /(institute|ccnsb) seminar/i.test(n) || (/seminar/i.test(n) && c.cr <= 1)) return first("seminar");
    if (isThesis(c)) return first("thesis");
    return null;
  }

  // Which requirement an IMS "Course Type" counts towards. Returns null when the label doesn't settle it, and the student is asked.
  function typeToBucket(type, c, branch, has) {
    const first = (...ids) => ids.find((id) => has.has(id)) || null;
    if (/thesis/i.test(type)) return first("thesis");
    if (/seminar/i.test(type)) return first("seminar");
    if (/bouquet/i.test(type)) return first("bouquet", "cs");
    if (/^ec-/i.test(type)) return first("ece");
    if (/^open elec/i.test(type)) return first("open");
    if (/^science elec/i.test(type)) return first("sci");
    if (/^math/i.test(type)) return first("math");
    if (/^(hss|humanit|human sci)/i.test(type)) return branch === "CHD" ? "domain" : first("hss");
    if (/^cse? elec/i.test(type)) return first("cs", "stream");
    if (/^stream found|breadth/i.test(type)) return first("breadth", "ece");
    if (/^stream elec/i.test(type)) return branch === "CGD" ? "domain" : first("stream", "ece");
    if (/^program(me)? elec/i.test(type)) return first("domain");
    // IMS files the two ethics half courses under Program Core.
    if (/^program(me)? core/i.test(type) && /^HS/.test(c.code) && c.cr === 2) return first("ethics");
    return null;
  }

  /* types: rows from parseTypes. overrides: { courseId: bucketId | "core:<index>" | "none" } */
  function evaluate(transcript, branchCode, { types = [], overrides = {} } = {}) {
    const B = R.BRANCHES[branchCode];
    let defs = B.buckets.map((x) => ({ ...x }));
    // B.Tech honours replaces the BTP with four honours projects and one summer project.
    if (!B.dual && transcript.courses.some((c) => /honou?rs project/i.test(c.name)))
      defs = defs.flatMap((d) => (d.id === "btp" ? [{ id: "hons", need: 8, unit: 2 }, { id: "summer", need: 4, unit: 4 }] : [d]));
    const has = new Set(defs.map((d) => d.id));

    // One live attempt per course; a failed attempt only matters if nothing replaced it.
    const best = new Map(), order = { done: 0, now: 1, failed: 2 };
    for (const c of transcript.courses) {
      const key = isRepeatable(c) ? c.code + "#" + c.id : c.code;
      const prev = best.get(key);
      if (!prev || order[c.status] < order[prev.status]) best.set(key, c);
    }
    const live = [...best.values()].filter((c) => c.status !== "failed");
    const failed = [...best.values()].filter((c) => c.status === "failed");

    const typesOf = (c) => [...new Set(types.filter((t) => t.code === c.code).map((t) => t.type))];
    const registered = (c) => {
      const ids = [...new Set(typesOf(c).map((t) => typeToBucket(t, c, branchCode, has)))];
      return ids.length === 1 ? ids[0] : null;
    };

    const used = new Set();
    const core = B.core.map(([name, cr, codes, group], i) => ({ i, name, cr, codes, group, course: null, failed: null }));
    for (const [id, to] of Object.entries(overrides)) {
      const c = live.find((x) => x.id === +id), k = /^core:(\d+)$/.exec(to);
      if (c && k && core[+k[1]]) { core[+k[1]].course = c; used.add(c.id); }
    }
    const fits = (k, c) => !(c.id in overrides) && !used.has(c.id) && !registered(c);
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
    const extra = [], unsorted = [], queue = [];
    for (const c of live) {
      if (used.has(c.id)) continue;
      const o = overrides[c.id], id = o || projectBucket(c, has) || registered(c);
      if (o === "none" || c.cr === 0) extra.push(c);
      else if (o && byId[o]) byId[o].courses.push(c);
      else if (id) queue.push([c, byId[id]]);
      else unsorted.push(Object.assign({}, c, { types: typesOf(c) }));
    }
    for (const status of ["done", "now"])
      for (const [c, b] of queue) if (c.status === status) (sum(b.courses) < b.need ? b.courses : extra).push(c);

    for (const x of buckets) {
      x.label = x.id === "domain" && B.domain ? [B.domain, B.domain.replace(/s$/, "")] : R.LABELS[x.id];
      x.done = sum(x.courses, "done"); x.now = sum(x.courses, "now");
      x.left = Math.max(0, x.need - x.done - x.now);
      x.leftCount = Math.ceil(x.left / x.unit);
      x.project = PROJECT_BUCKETS.has(x.id);
      x.open = !x.project && x.left > 0 && unsorted.length > 0; // may shrink once every course has a category
    }

    const coreLeft = core.filter((k) => !k.course);
    const taught = buckets.filter((x) => !x.project);
    const passed = live.filter((c) => c.status === "done");
    const honsGrades = (byId.hons ? byId.hons.courses : []).filter((c) => c.grade in GRADE);
    const honsGpa = honsGrades.length ? honsGrades.reduce((a, c) => a + GRADE[c.grade] * c.cr, 0) / sum(honsGrades) : null;

    const checks = [];
    // The registered label names the bouquet or star area. The published lists cover courses placed by hand.
    const areaOf = (c) => {
      const t = typesOf(c).join(" ");
      if (/bouquet/i.test(t)) return /theory/i.test(t) ? "Theory" : /system/i.test(t) ? "Systems" : /\bai\b/i.test(t) ? "AI" : t.replace(/bouquet[\s-]*/i, "") || groupOf(R.BOUQUETS, c);
      if (/^ec-star/i.test(t)) return /elec/i.test(t.slice(7)) ? "Electronics" : "Communications";
      return groupOf(byId.ece ? R.ECE_STARS : R.BOUQUETS, c);
    };
    const area = (text, bucket, g) => {
      const c = bucket.courses.find((x) => areaOf(x) === g);
      checks.push({ text, state: c ? c.status : "todo", detail: c ? c.name : bucket.open ? "None sorted yet" : "None found" });
    };
    if (byId.bouquet) for (const g of ["Theory", "Systems"]) area(`At least one ${g} bouquet course`, byId.bouquet, g);
    if (byId.ece) {
      for (const g of ["Electronics", "Communications"]) area(`One star elective from ${g}`, byId.ece, g);
      const half = byId.ece.courses.filter((c) => c.cr === 2);
      checks.push({ text: "Two 2-credit foundation courses from different streams", state: half.length < 2 ? "todo" : half.some((c) => c.status === "now") ? "now" : "done", detail: half.map((c) => c.name).join(", ") || (byId.ece.open ? "None sorted yet" : "None found") });
    }
    if (transcript.cgpa != null) checks.push({ text: `CGPA of at least ${B.cgpa.toFixed(1)}`, state: transcript.cgpa >= B.cgpa ? "done" : "todo", detail: `Currently ${transcript.cgpa}` });
    if (byId.hons) checks.push({ text: "Honours project GPA above 8", state: honsGpa == null ? "todo" : honsGpa > 8 ? (byId.hons.done >= byId.hons.need ? "done" : "now") : "todo", detail: honsGpa == null ? "No graded honours project yet" : `Currently ${honsGpa.toFixed(2)}` });

    return {
      branch: branchCode, info: B, core, buckets, workshops, extra, unsorted, checks,
      coursesLeft: coreLeft.length + taught.reduce((a, x) => a + x.leftCount, 0),
      coursesNow: core.filter((k) => k.course && k.course.status === "now").length + taught.reduce((a, x) => a + x.courses.filter((c) => c.status === "now").length, 0),
      creditsDone: sum(passed.filter((c) => !(byId.seminar && byId.seminar.courses.includes(c)) && !(byId.thesis && byId.thesis.courses.includes(c)))),
      areaOf,
    };
  }

  const api = { parseTranscript, parseTypes, evaluate };
  if (typeof module !== "undefined") module.exports = api; else root.Engine = api;
})(this);
