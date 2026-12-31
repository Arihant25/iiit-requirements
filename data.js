/* Graduation requirements, transcribed from the PDFs in /pdfs.
   Core entries: [name, credits, accepted course codes, group]
   Buckets:      { id, need: total credits, unit: credits per course }  */
(function (root) {
  const M = "Maths", S = "Science", H = "Humanities", I = "Sports, arts and value education", P = "Programme core", D = "Domain core";

  const SAVE = [
    ["Sports-1", 1, ["OC1.101"], I], ["Sports-2", 1, ["OC1.102", "CS1.102"], I], ["Sports-3", 1, ["OC1.103", "CS1.103"], I], ["Sports-4", 1, ["OC1.104"], I],
    ["Arts-1", 2, ["OC2.101"], I], ["Arts-2", 2, ["OC2.102", "CS2.102"], I],
    ["Value Education-1", 2, ["OC3.101"], I], ["Value Education-2", 2, ["OC3.102"], I],
  ];
  // The lateral-entry plans print unreliable sports codes, so those match on name only.
  const SAVE_LE = [["Sports-1", 1, [], I], ["Sports-2", 1, [], I], ["Value Education-2", 2, ["OC3.102"], I]];

  const DISCRETE = ["Discrete Structures", 4, ["MA5.101"], M];
  const REAL = ["Real Analysis", 4, ["MA4.101"], M];
  const LINEAR = ["Linear Algebra", 4, ["MA2.101"], M];
  const PROB = ["Probability and Statistics", 4, ["MA6.101", "MA6.102"], M];
  const PRP = ["Probability and Random Processes", 4, ["MA6.102", "MA6.101"], M];
  const SCI = [["Science-1", 4, ["SC1.110"], S], ["Science-2", 4, ["SC1.111"], S]];
  const IHS = ["Intro to Human Sciences", 4, ["HS8.102"], H];

  const CP = ["Computer Programming", 5, ["CS0.101"], P];
  const DSM = ["Digital Systems and Microcontrollers", 5, ["EC2.101"], P];
  const DSA = ["Data Structures and Algorithms", 5, ["CS1.201"], P];
  const ISS = ["Introduction to Software Systems", 2, ["CS6.201"], P];
  const CSO = ["Computer Systems Organization", 4, ["CS2.201"], P];
  const DNA = ["Data and Applications", 2, ["CS4.301"], P];
  const AT = ["Automata Theory", 2, ["CS1.302"], P];
  const AAD = ["Algorithm Analysis and Design", 4, ["CS1.301"], P];
  const OSN = ["Operating Systems and Networks", 4, ["CS3.301"], P];
  const DASS = ["Design and Analysis of Software Systems", 4, ["CS6.301"], P];
  const MDL = ["Machine, Data and Learning", 4, ["CS7.301"], P];
  const IOT = ["Introduction to IoT", 3, ["CS3.303"], P];
  const ESW = ["Embedded Systems Workshop", 3, ["EC3.202"], P];

  const CS41 = [CP, DSM, DSA, ISS, CSO, DNA, AT, AAD, OSN, DASS, MDL];
  const CSE_CORE = [CP, DSM, IOT, DSA, ISS, CSO, DNA, AT, AAD, OSN, ESW, DASS, MDL];
  const ECE_2 = [
    ["Signal Processing", 5, ["EC5.201"], P], ["Systems Thinking", 4, ["EC5.202"], P], ["VLSI Design", 4, ["EC6.201"], P],
    ["Communication Theory", 4, ["EC5.203"], P], ["Electronic Workshop-2", 4, ["EC2.202"], P], ["Intro to Processor Architecture", 2, ["EC6.202"], P],
  ];
  const ECE_CORE = [
    ["Networks, Signals and Systems", 4, ["EC5.101"], P], DSM, CP, ["Electronic Workshop-1", 2, ["EC2.102"], P], DSA,
    ["Analog Electronic Circuits", 5, ["EC2.103"], P], ["Information and Communication", 4, ["EC5.102"], P], ...ECE_2,
  ];
  const CNS_DOMAIN = [
    ["Computing in Sciences-1", 2, ["SC4.101"], D], ["Computing in Sciences-2", 2, ["SC4.102"], D], ["Classical Mechanics", 2, ["SC1.102"], D],
    ["Electrodynamics", 2, ["SC1.101"], D], ["General and Structural Chemistry", 4, ["SC2.101"], D], ["Introduction to Biology", 4, ["SC3.101"], D],
    ["Quantum Mechanics", 4, ["SC1.203"], D], ["Science Lab-1", 2, ["SC4.110"], D], ["Science Lab-2", 2, ["SC4.111"], D],
    ["Thermodynamics", 2, ["SC1.204"], D], ["Statistical Mechanics", 2, ["SC1.205"], D], ["Biomolecular Structures", 2, ["SC2.203"], D],
    ["Organic Chemistry", 2, ["SC2.202"], D], ["Spectroscopy", 2, ["SC2.304"], D], ["Chemical Kinetics and Reaction Dynamics", 2, ["SC2.305"], D],
    ["Bioinformatics", 2, ["SC3.202"], D], ["Systems Biology", 2, ["SC3.203"], D],
  ];
  const CL_DOMAIN = [
    ["Introduction to Linguistics-1", 4, ["CL1.101"], D], ["Introduction to Linguistics-2", 4, ["CL1.102"], D],
    ["Computational Linguistics-1", 4, ["CL3.101"], D], ["Computational Linguistics-2", 4, ["CL3.202"], D],
    ["Language and Society", 4, ["CL2.203", "CS2.203"], D], ["Language Typology and Universals", 4, ["CL2.204", "CL1.204"], D],
    ["Introduction to NLP", 4, ["CS7.401"], D], ["Advanced NLP", 4, ["CS7.501"], D],
  ];
  const HS_DOMAIN = [
    ["Making of the Contemporary World", 4, ["HS8.101"], D], ["Human Sciences Lab-1", 2, ["HS7.101"], D], ["Making of Contemporary India", 4, ["HS4.102"], D],
    ["Thinking and Knowing in the Human Sciences-1", 4, ["HS0.201"], D], ["Thinking and Knowing in the Human Sciences-2", 4, ["HS0.202"], D],
    ["Classical Text Readings-1", 4, ["HS0.301"], D], ["Classical Text Readings-2", 4, [], D], ["Research Methods in Human Sciences", 4, ["HS0.302"], D],
    ["Science, Technology and Society", 4, ["HS7.301"], D], ["Applied Ethics", 4, ["HS0.303"], D],
  ];

  const GS_DOMAIN = [
    ["Spatial Thinking and Practice", 4, ["GS0.101"], D], ["Intro to Spatial Sciences", 2, ["GS0.301"], D], ["Spatial Informatics", 4, ["GS2.401", "CS4.408"], D],
    ["Remote Sensing", 4, ["CS9.440", "GS1.401"], D], ["Geospatial for Sustainable Development", 4, [], D], ["WebGIS and Geospatial Standards", 4, [], D],
  ];

  const b = (id, need, unit) => ({ id, need, unit });
  const BTP = [b("btp", 4, 2)];
  const DD = [b("hons", 8, 2), b("summer", 8, 4), b("seminar", 2, 1), b("thesis", 24, 12)];
  const REGS = "pdfs/UG-DD_Academic_regulations-Feb26.pdf", HB = "pdfs/IIITH_UGCurriculumHandbook-V3.pdf";
  const src = (regs, plan, planPage, hb) => [
    { id: "regs", label: "Academic regulations", file: REGS, page: regs },
    ...(plan ? [{ id: "plan", label: "Semester-wise plan", file: "pdfs/" + plan, page: planPage || 1 }] : []),
    ...(hb ? [{ id: "handbook", label: "Curriculum handbook", file: HB, page: hb }] : []),
  ];
  const HONS = { id: "hons", label: "Honours guidelines", file: "pdfs/Honours-Guidelines-2026.pdf", page: 2 };
  const ECEL = { id: "ece", label: "ECE elective rules", file: "pdfs/ECE-Electives-2K23Onwards.pdf", page: 1 };

  const BRANCHES = {
    CSE: { name: "B.Tech in Computer Science and Engineering", total: 161, cgpa: 5.5,
      core: [...CSE_CORE, DISCRETE, REAL, LINEAR, PROB, ...SCI, IHS, ...SAVE],
      buckets: [b("bouquet", 20, 4), b("breadth", 6, 2), b("sci", 8, 4), b("hss", 12, 4), b("ethics", 4, 2), b("open", 20, 4), ...BTP],
      sources: [...src(2, "BTech-CSE-V2.pdf", 1, 7), HONS] },
    CSD: { name: "Dual Degree in Computer Science and Engineering", total: 185, cgpa: 7, dual: true,
      core: [...CSE_CORE, DISCRETE, REAL, LINEAR, PROB, ...SCI, IHS, ...SAVE],
      buckets: [b("bouquet", 20, 4), b("stream", 12, 4), b("breadth", 6, 2), b("sci", 8, 4), b("hss", 12, 4), b("ethics", 4, 2), b("open", 20, 4), ...DD],
      sources: [...src(3, "BTech-CSD-V2.pdf", 1, 10), HONS] },
    ECE: { name: "B.Tech in Electronics and Communication Engineering", total: 161, cgpa: 5.5,
      core: [...ECE_CORE, REAL, LINEAR, PRP, ...SCI, IHS, ...SAVE],
      buckets: [b("ece", 20, 4), b("math", 4, 4), b("sci", 8, 4), b("hss", 12, 4), b("ethics", 4, 2), b("open", 20, 4), ...BTP],
      sources: [...src(2, "BTech-ECE-V2.pdf", 1, 12), ECEL, HONS] },
    ECD: { name: "Dual Degree in Electronics and Communication Engineering", total: 185, cgpa: 7, dual: true,
      core: [...ECE_CORE, REAL, LINEAR, PRP, ...SCI, IHS, ...SAVE],
      buckets: [b("ece", 32, 4), b("math", 4, 4), b("sci", 8, 4), b("hss", 12, 4), b("ethics", 4, 2), b("open", 20, 4), ...DD],
      sources: [...src(3, "BTech-ECD-V2.pdf", 1, 14), ECEL, HONS] },
    CND: { name: "Dual Degree in Computational Natural Sciences", total: 185, cgpa: 7, dual: true, domain: "CNS electives",
      core: [...CS41, ...CNS_DOMAIN, DISCRETE, REAL, LINEAR, PRP, IHS, ...SAVE],
      buckets: [b("domain", 20, 4), b("cs", 20, 4), b("hss", 4, 4), b("ethics", 4, 2), b("open", 8, 4), ...DD],
      sources: [...src(4, "BTech-CND-V2.pdf", 1, 16), HONS] },
    CLD: { name: "Dual Degree in Computational Linguistics", total: 185, cgpa: 7, dual: true, domain: "CL electives",
      core: [...CS41, ["Digital Signal Analysis", 2, ["CS7.303"], P], ...CL_DOMAIN, DISCRETE, LINEAR, PROB, ...SCI, IHS, ...SAVE],
      buckets: [b("domain", 14, 4), b("math", 4, 4), b("cs", 16, 4), b("hss", 8, 4), b("ethics", 4, 2), b("open", 12, 4), ...DD],
      sources: [...src(4, "BTech-CLD-V2.pdf", 1, 19), HONS] },
    CHD: { name: "Dual Degree in Computing and Human Sciences", total: 185, cgpa: 7, dual: true, domain: "Human sciences electives",
      core: [...CS41, ...HS_DOMAIN, DISCRETE, LINEAR, PROB, ...SCI, ...SAVE],
      buckets: [b("domain", 22, 4), b("cs", 20, 4), b("math", 4, 4), b("open", 12, 4), ...DD],
      sources: [...src(5, "BTech-CHD-V2.pdf", 1, 21), HONS] },
    CGD: { name: "Dual Degree in Geospatial Technology", total: 185, cgpa: 7, dual: true, domain: "Geospatial stream electives",
      core: [...CSE_CORE, ...GS_DOMAIN, DISCRETE, REAL, LINEAR, PROB, ...SCI, IHS, ...SAVE],
      buckets: [b("domain", 16, 4), b("cs", 12, 4), b("breadth", 4, 2), b("sci", 8, 4), b("hss", 8, 4), b("ethics", 4, 2), b("open", 8, 4), ...DD],
      sources: [...src(6, "CGD_detailed_curriculum.pdf", 13), HONS] },
    LCD: { name: "Dual Degree in CSE, lateral entry", total: 126, cgpa: 7, dual: true,
      core: [DNA, AT, AAD, OSN, DASS, MDL, PROB, IHS, ...SAVE_LE],
      buckets: [b("bouquet", 20, 4), b("stream", 12, 4), b("breadth", 6, 2), b("sci", 8, 4), b("hss", 12, 4), b("ethics", 4, 2), b("open", 24, 4), ...DD],
      sources: [...src(3, "B.Tech-LCD-2K21.pdf"), HONS] },
    LED: { name: "Dual Degree in ECE, lateral entry", total: 131, cgpa: 7, dual: true,
      core: [...ECE_2, PRP, ...SCI, IHS, ...SAVE_LE],
      buckets: [b("ece", 32, 4), b("math", 4, 4), b("sci", 8, 4), b("hss", 12, 4), b("ethics", 4, 2), b("open", 20, 4), ...DD],
      sources: [...src(3, "B.Tech-LED-2K21.pdf"), ECEL, HONS] },
  };

  const LABELS = {
    bouquet: ["Bouquet electives", "bouquet elective"], stream: ["Stream electives", "stream elective"], breadth: ["Breadth electives", "breadth elective"],
    ece: ["ECE electives", "ECE elective"], domain: ["Programme electives", "programme elective"], cs: ["CS electives", "CS elective"],
    sci: ["Science electives", "science elective"], hss: ["Humanities electives", "humanities elective"], math: ["Maths elective", "maths elective"],
    ethics: ["Ethics", "ethics course"], open: ["Open electives", "open elective"],
    btp: ["B.Tech project", "BTP semester"], hons: ["Honours projects", "honours project"], summer: ["Summer projects", "summer project"],
    seminar: ["Institute seminar", "seminar"], thesis: ["Research thesis", "thesis semester"],
  };

  // Zero-credit units every dual degree student registers for.
  const WORKSHOPS = [
    ["Writing for Research Communication Workshop", /research communication/i, "5th semester"],
    ["Technical Writing Workshop", /technical writing/i, "7th semester"],
    ["Thesis Proposal Writing Workshop", /thesis proposal/i, "9th semester"],
  ];

  // CSE bouquets, from the curriculum handbook. Codes from recent semester syllabi.
  const BOUQUETS = {
    Theory: { codes: ["CS1.405", "CS1.402", "CS8.401", "CS1.404", "CS1.406"], name: /modern complexity|principles of programming lang|principles of information sec|optimi[sz]ation methods|^adv\w*\.? algorithms/i },
    Systems: { codes: ["CS3.401", "CS4.401", "CS1.403", "CS3.402", "CS6.401"], name: /^distributed systems|^data systems|^compilers$|advanced computer networks|^software engineering$/i },
    AI: { codes: ["CS7.403", "CS4.406", "CS7.501", "CS4.405", "CS7.505"], name: /statistical methods in ai|information retrieval|^advanced? nlp|^data analytics|^computer vision/i },
    CPS: { codes: ["CS3.502", "EC4.404"], name: /^real.?time (embedded )?systems|mechatronics? system/i },
    "Emerging CS": { codes: ["CG1.402", "GS2.401", "CS4.408", "GS2.503"], name: /intro\w* to cognitive science|^spatial informatics|^spatial data sciences/i },
  };
  const ECE_STARS = {
    Electronics: { codes: ["EC2.401", "CG5.405", "EC2.408", "EC4.404"], name: /analog ic design|digital vlsi design|mechatronics? system/i },
    Communications: { codes: ["EC5.407", "EC5.406", "EC5.410", "EC5.411"], name: /^wireless communications|signal detection and est|^information theory$|modern coding theory/i },
  };
  // Non-EC courses listed as ECE stream electives.
  const ECE_OTHER = /statistical methods in ai|digital image processing|computer vision|optimi[sz]ation methods|mobile robotics|robotics|topics in (deep learning|ml|machine learning)|speech signal|medical image|time.frequency|hardware for ai|advanced computer architecture|quantum error/i;

  const api = { BRANCHES, LABELS, WORKSHOPS, BOUQUETS, ECE_STARS, ECE_OTHER };
  if (typeof module !== "undefined") module.exports = api; else root.REQ = api;
})(this);
