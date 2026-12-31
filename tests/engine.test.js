const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const { BRANCHES } = require("../data.js"), E = require("../engine.js");
const sample = fs.readFileSync(path.join(__dirname, "sample.txt"), "utf8");
const t = E.parseTranscript(sample);
const types = E.parseTypes(fs.readFileSync(path.join(__dirname, "sample-courses.txt"), "utf8"));
const by = (r) => Object.fromEntries(r.buckets.map((b) => [b.id, b]));

test("credits in every branch add up to the total in the PDF", () => {
  for (const [code, B] of Object.entries(BRANCHES)) {
    const skip = B.dual ? (code.startsWith("L") ? ["seminar", "thesis", "summer"] : ["seminar", "thesis"]) : [];
    const sum = B.core.reduce((a, k) => a + k[1], 0) + B.buckets.filter((b) => !skip.includes(b.id)).reduce((a, b) => a + b.need, 0);
    assert.equal(sum, B.total, code);
  }
});
test("every cited PDF exists", () => {
  for (const B of Object.values(BRANCHES)) for (const s of B.sources) assert.ok(fs.existsSync(path.join(__dirname, "..", s.file)), s.file);
});
test("parses transcript rows", () => {
  assert.equal(t.branch, "CSD"); assert.equal(t.cgpa, 8.42);
  const c = (code) => t.courses.filter((x) => x.code === code);
  assert.deepEqual(c("CS9.404").map((x) => [x.name, x.cr, x.grade]), [["CSE-Summer Project 1", 4, "P"]]);
  assert.deepEqual(c("CS9.403").map((x) => [x.name, x.cr, x.status]), [["CSE-Honours Project 4", 2, "now"]]);
  assert.deepEqual(c("MA6.101").map((x) => x.status), ["failed", "done"]);
  assert.equal(c("HS0.203a")[0].name, "Ethics of Time-Turners");
});
test("counts what is left for the sample", () => {
  const r = E.evaluate(t, "CSD", { types }), b = by(r);
  assert.deepEqual(r.unsorted, []);
  assert.equal(r.core.filter((k) => !k.course).length, 0);
  const left = Object.fromEntries(r.buckets.map((x) => [x.id, x.leftCount]));
  assert.deepEqual(left, { bouquet: 1, stream: 0, breadth: 1, sci: 1, hss: 1, ethics: 1, open: 3, hons: 0, summer: 0, seminar: 1, thesis: 2 });
  assert.equal(r.coursesLeft, 8);
  assert.equal(b.bouquet.now, 4);
});
test("a failed core course with no retake is still to do", () => {
  const u = E.parseTranscript(sample.replace("MA6.101\tDivination\t4\tB-\n", ""));
  const k = E.evaluate(u, "CSD").core.find((x) => x.codes.includes("MA6.101"));
  assert.equal(k.course, null); assert.equal(k.failed.sem, "Monsoon 2024");
});
test("electives are never placed without a registered type or a choice", () => {
  for (const code of Object.keys(BRANCHES)) {
    const r = E.evaluate(t, code);
    assert.deepEqual(r.buckets.filter((b) => !b.project && b.courses.length).map((b) => b.id), [], code);
  }
  assert.equal(E.evaluate(t, "CSD").unsorted.length, 15);
});
test("the registered type decides, whatever the course code looks like", () => {
  const u = E.parseTranscript("B.Tech -- CSD\nMonsoon, 2025\nCS9.425\tSocial Science Perspective on HCI\t4\tB");
  const place = (...ts) => { const r = E.evaluate(u, "CSD", { types: ts.map((type) => ({ code: "CS9.425", type })) }); return r.unsorted.length ? null : r.buckets.find((b) => b.courses.length).id; };
  assert.equal(place("HSS Elective"), "hss");
  assert.equal(place("CS Elective"), "stream");
  assert.equal(place("Open Elective"), "open");
  assert.equal(place(), null);
  assert.equal(place("HSS Elective", "Open Elective"), null); // IMS pages disagree, so ask
  assert.equal(place("Something new"), null);
  assert.equal(place("Program Core"), null);
});
test("a core course registered as an elective isn't used as core", () => {
  const u = E.parseTranscript("B.Tech -- CND\nSpring, 2025\nCS7.301\tMachine, Data and Learning\t4\tA");
  const r = E.evaluate(u, "CND", { types: [{ code: "CS7.301", type: "Open Elective" }] });
  assert.equal(by(r).open.courses.length, 1);
});
test("ECE labels from the electives guide", () => {
  const u = E.parseTranscript("B.Tech -- ECE\nSpring, 2025\nEC1.301\tA\t2\tA\nEC1.302\tB\t2\tA\nEC1.401\tC\t4\tA\nEC1.402\tD\t4\tA\nEC1.403\tE\t4\tA");
  const r = E.evaluate(u, "ECE", { types: ["EC-Found-VLSI", "EC-Found-SPC", "EC-Star-Elec", "EC-Star-Comm", "EC-Stream-SPC"].map((type, i) => ({ code: u.courses[i].code, type })) });
  assert.equal(by(r).ece.done, 16);
  assert.deepEqual(r.checks.slice(0, 3).map((c) => c.state), ["done", "done", "done"]);
});
test("reads only live rows from MY Courses, and ignores transcripts", () => {
  assert.equal(E.parseTypes(sample), null);
  assert.deepEqual(E.parseTypes("Course Type\nx\tCS1.1\tA\tREJECTED\tOpen Elective\nx\tCS1.2\tB\tPENDING\tOpen Elective"), [{ code: "CS1.2", name: "B", type: "Open Elective" }]);
});
test("thesis and seminar count under the names and labels IMS uses", () => {
  const rows = ["CS9.701\tMS/PhD Thesis-8 Credits\t8\tP", "CS9.702\tMS/PhD Thesis-4 Credits\t4", "CS9.702\tMS/PhD Thesis-4 Credits\t4", "OC9.600\tInstitute Seminar\t2\tP"];
  for (const code of Object.keys(BRANCHES).filter((x) => BRANCHES[x].dual)) {
    const u = E.parseTranscript(`B.Tech -- ${code}\nMonsoon, 2025\n${rows.join("\n")}`);
    for (const types of [[], [{ code: "CS9.701", type: "Thesis" }, { code: "CS9.702", type: "Thesis" }, { code: "OC9.600", type: "Seminar" }]]) {
      const r = E.evaluate(u, code, { types }), b = by(r);
      assert.deepEqual(r.unsorted, [], code);
      assert.deepEqual([b.thesis.done, b.thesis.now, b.thesis.left, b.seminar.left], [8, 8, 8, 0], code);
    }
  }
  const v = E.parseTranscript("B.Tech -- ECD\nMonsoon, 2025\nEC9.800\tResearch Talks\t1\tP\nHS2.500\tSeminar in Philosophy\t4\tA");
  const r = E.evaluate(v, "ECD", { types: [{ code: "EC9.800", type: "Seminar" }, { code: "HS2.500", type: "HSS Elective" }] });
  assert.equal(by(r).seminar.done, 1); assert.equal(by(r).hss.done, 4);
  assert.equal(E.evaluate(E.parseTranscript("B.Tech -- ECD\nMonsoon, 2025\nOC4.201\tThesis Proposal Writing Workshop\t0\tP"), "ECD").workshops[2].course.status, "done");
});
test("overrides move a course", () => {
  const c = t.courses.find((x) => x.code === "CG1.403");
  const r = E.evaluate(t, "CSD", { overrides: { [c.id]: "sci" } });
  assert.ok(by(r).sci.courses.includes(c));
});
test("no course is lost or counted twice", () => {
  for (const code of Object.keys(BRANCHES)) {
    for (const r of [E.evaluate(t, code), E.evaluate(t, code, { types })]) {
    const ids = [...r.core.map((k) => k.course), ...r.workshops.map((w) => w.course), ...r.extra, ...r.unsorted, ...r.buckets.flatMap((b) => b.courses)].filter(Boolean).map((c) => c.id);
    assert.equal(new Set(ids).size, ids.length, code);
    assert.equal(ids.length, t.courses.length - 1, code); // minus the failed attempt
    }
  }
});
test("supports every branch code used on IMS transcripts", () => {
  for (const code of ["CSD", "CSE", "ECE", "ECD", "LCD", "LED", "CHD", "CND", "CLD", "CGD"]) {
    assert.ok(BRANCHES[code], code);
    assert.equal(E.parseTranscript(`B.Tech -- ${code} (In Progress)`).branch, code);
  }
});
// Build a complete degree for each branch and check nothing is left, then drop pieces and check they are reported.
const FILL = {
  bouquet: ["CS3.401\tDistributed Systems", "CS7.403\tStatistical Methods in AI", "CS1.402\tPrinciples of Programming Languages", "CS1.403\tCompilers", "CS7.505\tComputer Vision"],
  stream: "CS9.43#\tStream course", breadth: "CS8.30#\tBreadth course", cs: "CS9.45#\tCS course", math: "MA7.40#\tMaths course", hss: "HS2.40#\tHumanities course",
  ethics: "HS0.21#\tEthics course", open: "PD2.40#\tOpen course", hons: "CS9.30#\tHonours Project", summer: "CS9.40#\tSummer Project",
  btp: "CS9.31#\tBTP", seminar: "OC9.600\tInstitute Seminar", thesis: "CS9.605\tThesis", sci: "SC4.40#\tScience course",
  ece: ["EC2.408\tDigital VLSI Design", "EC5.410\tInformation Theory", ...[1, 2, 3, 4, 5, 6, 7, 8].map((i) => `EC4.41${i}\tECE course`)],
};
const DOMAIN = { CND: "SC3.40#\tCNS course", CLD: "CL4.40#\tCL course", CHD: "HS3.40#\tHS course", CGD: "GS3.40#\tGS course" };
const LABEL = { bouquet: ["Bouquet Systems", "Bouquet-AI", "Bouquet-Theory", "Bouquet Systems", "Bouquet-AI"], stream: "Stream Elective", breadth: "Stream Foundation", cs: "CS Elective", math: "Math Elective", hss: "HSS Elective", ethics: "Program Core", open: "Open Elective", sci: "Science Elective", domain: "Program Elective", ece: ["EC-Star-Elec", "EC-Star-Comm", "EC-Found-VLSI", "EC-Found-SPC"] };
const degreeTypes = [];
const degree = (code) => {
  const B = BRANCHES[code], rows = B.core.map(([n, cr, codes], i) => `${codes[0] || "XX0.0" + (10 + i)}\t${n}\t${cr}\tA`);
  for (const b of B.buckets) {
    const f = b.id === "domain" ? DOMAIN[code] : FILL[b.id];
    for (let left = b.need, i = 0; left > 0; i++) {
      const cr = b.id === "ece" && (i === 2 || i === 3) ? 2 : Math.min(left, b.unit); left -= cr;
      const s = Array.isArray(f) ? f[i] : f.replace("#", String.fromCharCode(48 + (i % 10)) + (i > 9 ? "a" : ""));
      rows.push(`${s}\t${cr}\tA`);
      const l = LABEL[b.id];
      if (l) degreeTypes.push({ code: s.split("\t")[0], type: Array.isArray(l) ? l[i] || "EC-Stream-VLSI" : l });
    }
  }
  if (B.dual) rows.push("OC4.001\tWriting for Research Communication Workshop\t0\tP", "OC4.101\tTechnical Writing Workshop\t0\tP", "OC4.201\tThesis Proposal Writing Workshop\t0\tP");
  return `B.Tech -- ${code} (In Progress)\nMonsoon, 2023\n${rows.join("\n")}\nSGPA : 9\tCGPA : 9`;
};
for (const code of Object.keys(BRANCHES)) test(`${code}: a full degree leaves nothing, and gaps are reported`, () => {
  degreeTypes.length = 0;
  const full = E.parseTranscript(degree(code)), types = [...degreeTypes], r = E.evaluate(full, code, { types });
  assert.deepEqual(r.unsorted, []);
  assert.equal(r.coursesLeft, 0, JSON.stringify(r.buckets.filter((b) => b.left).map((b) => [b.id, b.left])) + r.core.filter((k) => !k.course).map((k) => k.name));
  assert.deepEqual(r.buckets.filter((b) => b.left).map((b) => b.id), []);
  assert.deepEqual(r.extra, []);
  assert.deepEqual(r.checks.filter((c) => c.state !== "done"), []);
  const open = full.courses.find((c) => c.code.startsWith("PD")), core = full.courses[0];
  const s = E.evaluate({ ...full, courses: full.courses.filter((c) => c !== open && c !== core) }, code, { types });
  assert.equal(s.coursesLeft, 2);
  assert.equal(by(s).open.leftCount, 1);
});
