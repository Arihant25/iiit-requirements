const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const { BRANCHES } = require("../data.js"), E = require("../engine.js");
const sample = fs.readFileSync(path.join(__dirname, "sample.txt"), "utf8");
const t = E.parseTranscript(sample);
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
  const r = E.evaluate(t, "CSD"), b = by(r);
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
test("IMS category totals steer the electives", () => {
  const totals = E.parseTotals("S.No.\tElective Type\tTotal Credits\n1\tBouquet Systems\t4.00\n2\tBouquet-ai\t8.00\n3\tHss Elective\t8.00\n4\tOpen Elective\t12.00\n5\tProgram Core\t77.00\n6\tScience Elective\t4.00\n7\tStream Elective\t4.00\n8\tStream Foundation\t4.00\nGrade Total\t121.00");
  assert.equal(totals.length, 8);
  const r = E.evaluate(t, "CSD", { totals }), b = by(r);
  assert.equal(r.fit.exact, true);
  assert.equal(b.open.done, 12); assert.equal(b.stream.done, 4);
});
test("overrides move a course", () => {
  const c = t.courses.find((x) => x.code === "CG1.403");
  const r = E.evaluate(t, "CSD", { overrides: { [c.id]: "sci" } });
  assert.ok(by(r).sci.courses.includes(c));
});
test("no course is lost or counted twice", () => {
  for (const code of Object.keys(BRANCHES)) {
    const r = E.evaluate(t, code);
    const ids = [...r.core.map((k) => k.course), ...r.workshops.map((w) => w.course), ...r.extra, ...r.buckets.flatMap((b) => b.courses)].filter(Boolean).map((c) => c.id);
    assert.equal(new Set(ids).size, ids.length, code);
    assert.equal(ids.length, t.courses.length - 1, code); // minus the failed attempt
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
  ece: ["EC2.408\tDigital VLSI Design", "EC5.410\tInformation Theory", ...[1, 2, 3, 4, 5, 6].map((i) => `EC4.41${i}\tECE course`)],
};
const DOMAIN = { CND: "SC3.40#\tCNS course", CLD: "CL4.40#\tCL course", CHD: "HS3.40#\tHS course", CGD: "GS3.40#\tGS course" };
const degree = (code) => {
  const B = BRANCHES[code], rows = B.core.map(([n, cr, codes], i) => `${codes[0] || "XX0.0" + (10 + i)}\t${n}\t${cr}\tA`);
  for (const b of B.buckets) {
    const f = b.id === "domain" ? DOMAIN[code] : FILL[b.id];
    for (let left = b.need, i = 0; left > 0; i++) {
      const cr = Math.min(left, b.unit); left -= cr;
      const s = Array.isArray(f) ? f[i] : f.replace("#", String.fromCharCode(48 + (i % 10)) + (i > 9 ? "a" : ""));
      rows.push(`${s}\t${cr}\tA`);
    }
  }
  if (B.dual) rows.push("OC4.001\tWriting for Research Communication Workshop\t0\tP", "OC4.101\tTechnical Writing Workshop\t0\tP", "OC4.201\tThesis Proposal Writing Workshop\t0\tP");
  return `B.Tech -- ${code} (In Progress)\nMonsoon, 2023\n${rows.join("\n")}\nSGPA : 9\tCGPA : 9`;
};
for (const code of Object.keys(BRANCHES)) test(`${code}: a full degree leaves nothing, and gaps are reported`, () => {
  const full = E.parseTranscript(degree(code)), r = E.evaluate(full, code);
  assert.equal(r.coursesLeft, 0, JSON.stringify(r.buckets.filter((b) => b.left).map((b) => [b.id, b.left])) + r.core.filter((k) => !k.course).map((k) => k.name));
  assert.deepEqual(r.buckets.filter((b) => b.left).map((b) => b.id), []);
  assert.deepEqual(r.extra, []);
  assert.deepEqual(r.checks.filter((c) => c.state !== "done"), []);
  const open = full.courses.find((c) => c.code.startsWith("PD")), core = full.courses[0];
  const s = E.evaluate({ ...full, courses: full.courses.filter((c) => c !== open && c !== core) }, code);
  assert.equal(s.coursesLeft, 2);
  assert.equal(by(s).open.leftCount, 1);
});
