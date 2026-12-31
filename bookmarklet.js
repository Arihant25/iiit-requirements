/* Runs on ims.iiit.ac.in when a student clicks the bookmark. It opens My Transcript and each semester of
   MY Courses in the background, keeps only the course rows, and hands them to the results tab.
   It never changes anything in IMS, and the name, roll number and date of birth are left out. */
(async () => {
  const SITE = "__SITE__", origin = new URL(SITE).origin;
  if (location.hostname !== "ims.iiit.ac.in") return alert("Open ims.iiit.ac.in, log in, and then click this bookmark again.");
  const link = (name) => [...document.links].find((a) => a.textContent.trim().toLowerCase() === name);
  const transcriptLink = link("my transcript"), coursesLink = link("my courses");
  if (!transcriptLink || !coursesLink) return alert("Log in to IMS first and then click this bookmark again.");

  let tab = window.open(SITE + "#ims"), ready = false, result = null;
  const send = () => { if (ready && result) tab.postMessage(result, origin); };
  addEventListener("message", (e) => { if (e.origin === origin && e.source === tab && e.data === "ready") { ready = true; send(); } });

  const box = document.createElement("div");
  box.style.cssText = "position:fixed;z-index:2147483647;top:16px;right:16px;max-width:340px;padding:16px 20px;border-radius:8px;background:#141b33;color:#fff;font:600 16px/1.45 system-ui,sans-serif";
  document.body.append(box);
  const say = (text) => { box.textContent = text; };

  const clean = (s) => s.replace(/\s+/g, " ").trim();
  const load = async (url, options) => {
    const r = await fetch(url, { credentials: "same-origin", ...options });
    if (!r.ok) throw new Error("IMS answered with error " + r.status);
    return { url: r.url || url, doc: new DOMParser().parseFromString(await r.text(), "text/html") };
  };
  const rows = (doc) => [...doc.querySelectorAll("tr")].filter((tr) => !tr.querySelector("table")).map((tr) => [...tr.cells].map((c) => clean(c.textContent)));

  try {
    say("Reading your transcript…");
    const code = /^[A-Z]{2,4}\d[\d.]*[a-z]?$/, transcript = [], semesters = [];
    for (const cells of rows((await load(transcriptLink.href)).doc)) {
      const text = cells.filter(Boolean).join("\t");
      const branch = text.match(/--\s*[A-Z]{3}\b/), sem = text.match(/^(Monsoon|Spring|Summer),?\s*(\d{4})/i);
      if (branch) transcript.push(branch[0]);
      if (sem) { transcript.push(sem[1] + ", " + sem[2]); if (!/summer/i.test(sem[1])) semesters.push([sem[1], +sem[2]]); }
      const cgpa = text.match(/CGPA\s*:\s*[\d.]+/);
      if (cgpa) transcript.push(cgpa[0]);
      if (code.test(cells[0])) transcript.push(cells.slice(0, 4).join("\t"));
    }
    if (!semesters.length) throw new Error("I couldn't read your transcript");

    const courses = ["Course Code\tCourse Name\tCourse Status\tCourse Type"];
    let page = await load(coursesLink.href);
    const picked = (doc, name) => { const s = doc.querySelector(`select[name=${name}]`); return s && s.selectedIndex >= 0 ? clean(s.options[s.selectedIndex].text) : ""; };
    for (const [sem, y] of semesters) {
      const start = /spring/i.test(sem) ? y - 1 : y, year = start + "-" + String(start + 1).slice(2);
      say(`Reading your courses from ${sem} ${y}…`);
      const form = page.doc.querySelector("form[name=frmList]");
      const body = new URLSearchParams(new FormData(form));
      for (const [name, want] of [["acadyear", year], ["semester", sem]]) {
        const option = [...form.querySelectorAll(`select[name=${name}] option`)].find((o) => clean(o.text).toLowerCase() === want.toLowerCase());
        if (!option) throw new Error(`IMS doesn't list ${sem} ${y}`);
        body.set(name, option.value);
      }
      page = await load(new URL(form.getAttribute("action") || "", page.url).href, { method: "POST", body });
      if (picked(page.doc, "acadyear") !== year || picked(page.doc, "semester").toLowerCase() !== sem.toLowerCase()) throw new Error(`IMS didn't open ${sem} ${y}`);
      for (const cells of rows(page.doc)) {
        const i = cells.findIndex((x) => code.test(x));
        if (i >= 0 && cells[i + 3]) courses.push(cells.slice(i, i + 4).join("\t"));
      }
    }
    result = { transcript: transcript.join("\n"), courses: courses.join("\n") };
  } catch (e) {
    result = { error: `${e.message}. You can still copy the pages yourself, which is explained below.` };
  }

  if (tab) { send(); box.remove(); return; }
  // The browser blocked the new tab, so ask for a click.
  box.textContent = "";
  const open = document.createElement("button");
  open.textContent = "Show what I have left";
  open.style.cssText = "font:inherit;color:#141b33;background:#ffd43b;border:0;border-radius:6px;padding:10px 16px;cursor:pointer";
  open.onclick = () => { tab = window.open(SITE + "#ims"); box.remove(); };
  box.append(open);
})();
