// Builds DevSecOps-on-GitHub-Actions.pptx (structured deck, dark theme).
// Shapes named "aN-..." are animated afterwards by add_animations.py:
// every shape in group N fades in on click N, staggered in creation order.
const pptxgen = require("pptxgenjs");
const path = require("path");
// Optional: writes the THEME colours into the deck's theme part. The deck
// renders correctly without it, because every colour below is explicit.
let applyTheme = async () => {};
try { ({ applyTheme } = require(process.env.APPLY_THEME || "./apply_theme.js")); } catch (e) { /* optional */ }

const THEME = {
  name: "Pipeline Studio",
  headFontFace: "Arial",
  bodyFontFace: "Calibri",
  colors: {
    dk1: "000000", lt1: "FFFFFF", dk2: "1A1A1A", lt2: "FFFFFF",
    accent1: "D9541E", accent2: "2F6BFF", accent3: "818151", accent4: "FF3D8B",
    accent5: "D9A282", accent6: "A8A27A", hlink: "D9541E", folHlink: "2F6BFF",
  },
};
const HEX = { bg: "000000", panel: "1A1A1A", term: "0B0B0B", line: "34322C", cream: "F3EEE3", rust: "8C3827", sepia: "2C1F1D", sage: "4E543A" };

const pres = new pptxgen();
pres.layout = "LAYOUT_WIDE"; // 13.33 x 7.5 in
pres.title = "DevSecOps on GitHub Actions";
pres.author = "John Kayode-Abusi";
pres.theme = { headFontFace: THEME.headFontFace, bodyFontFace: THEME.bodyFontFace };
const C = pres.SchemeColor;
const INK = C.background2, MUTED = C.accent6, CORE = C.accent1, AI = C.accent2,
      PASS = C.accent3, FAIL = C.accent4, PIN = C.accent5;

// ---------------- layouts ----------------
pres.defineSlideMaster({
  title: "STUDIO_TITLE",
  background: { color: HEX.bg },
  objects: [
    { placeholder: { options: { name: "title", type: "title", x: 0.8, y: 2.3, w: 11.7, h: 1.5, fontSize: 44, bold: true, color: INK, valign: "top", align: "left" }, text: "" } },
    { placeholder: { options: { name: "body", type: "body", x: 0.8, y: 3.9, w: 11.7, h: 1.2, fontSize: 20, color: MUTED, valign: "top" }, text: "" } },
  ],
});
pres.defineSlideMaster({
  title: "STUDIO_SECTION",
  background: { color: HEX.bg },
  objects: [
    { placeholder: { options: { name: "title", type: "title", x: 0.8, y: 2.6, w: 11.7, h: 1.2, fontSize: 40, bold: true, color: INK, valign: "top", align: "left" }, text: "" } },
    { placeholder: { options: { name: "body", type: "body", x: 0.8, y: 3.8, w: 11.7, h: 1.2, fontSize: 20, color: MUTED, valign: "top" }, text: "" } },
  ],
});
pres.defineSlideMaster({
  title: "STUDIO_CONTENT",
  background: { color: HEX.bg },
  objects: [
    { placeholder: { options: { name: "title", type: "title", x: 0.6, y: 0.35, w: 7.9, h: 0.9, fontSize: 30, bold: true, color: INK, valign: "middle", align: "left", margin: 0 }, text: "" } },
    { text: { text: "SecureTechWithJKA · DevSecOps on GitHub Actions", options: { x: 0.6, y: 7.0, w: 7, h: 0.3, fontSize: 10, color: MUTED, margin: 0 } } },
  ],
  slideNumber: { x: 12.2, y: 7.0, w: 0.6, h: 0.3, fontSize: 10, color: MUTED, align: "right" },
});

// ---------------- helpers ----------------
const STAGES = ["Pre", "Source", "Test", "Package", "Release", "Deploy", "Verify", "Operate"];
const HAS_AI = [false, true, true, true, true, false, true, true];

// Motif: the stage tracker, top-right on every content slide.
function tracker(slide, cur, opts = {}) {
  const x0 = 8.75, y0 = 0.38, w = 0.48, g = 0.04;
  STAGES.forEach((s, i) => {
    const n = i + 1, isCur = n === cur && !opts.ai, fail = isCur && opts.fail;
    const done = opts.fail ? n < cur : n < cur;
    slide.addText([{ text: String(n), options: { bold: true, fontSize: 10, breakLine: true } }, { text: s, options: { fontSize: 7 } }], {
      shape: pres.shapes.ROUNDED_RECTANGLE, rectRadius: 0.06, x: x0 + i * (w + g), y: y0, w, h: 0.5,
      fill: { color: fail ? "4A1630" : isCur ? "3A1C10" : HEX.panel },
      line: { color: fail ? THEME.colors.accent4 : isCur ? THEME.colors.accent1 : done ? THEME.colors.accent6 : HEX.line, width: isCur || fail ? 1.5 : 0.75 },
      color: isCur || fail || done ? INK : MUTED, align: "center", valign: "middle", margin: 0,
      objectName: `tracker-${n}`, isTextBox: true,
    });
    if (opts.aiTrack && HAS_AI[i]) {
      const curA = n === cur && opts.ai, failA = curA && opts.fail;
      slide.addText("AI", {
        shape: pres.shapes.ROUNDED_RECTANGLE, rectRadius: 0.06, x: x0 + i * (w + g), y: y0 + 0.56, w, h: 0.28,
        fill: { color: failA ? "4A1630" : curA ? "0F183D" : HEX.panel },
        line: { color: failA ? THEME.colors.accent4 : curA ? THEME.colors.accent2 : HEX.line, width: curA ? 1.5 : 0.75, dashType: curA ? "solid" : "dash" },
        fontSize: 8, bold: true, color: curA ? INK : MUTED, align: "center", valign: "middle", margin: 0,
        objectName: `tracker-ai-${n}`, isTextBox: true,
      });
    }
  });
}

function card(slide, { x, y, w, h, title, lines, accent = CORE, accentHex = THEME.colors.accent1, name, size = 14, titleSize = 17, dash = false, fill = HEX.panel }) {
  const runs = [{ text: title, options: { bold: true, fontSize: titleSize, color: INK, breakLine: true } }];
  lines.forEach((l, i) => runs.push({ text: l, options: { fontSize: size, color: "D8CBB3", breakLine: i < lines.length - 1, paraSpaceBefore: i === 0 ? 6 : 3 } }));
  slide.addText(runs, {
    shape: pres.shapes.ROUNDED_RECTANGLE, rectRadius: 0.1, x, y, w, h,
    fill: { color: fill }, line: { color: accentHex, width: 1.25, dashType: dash ? "dash" : "solid" },
    valign: "top", margin: [10, 12, 10, 12], objectName: name, isTextBox: true,
  });
}

// Code box: comment lines muted green, pinned SHAs amber, the rest light.
function code(slide, { x, y, w, h, lines, name, size = 11.5 }) {
  const runs = lines.map((l, i) => {
    const isComment = l.trim().startsWith("#");
    const color = isComment ? "8E8A5C" : /@[0-9a-f]{7,}/.test(l) ? "D9A282" : "E8E1D2";
    return { text: l || " ", options: { color, italic: isComment, breakLine: i < lines.length - 1 } };
  });
  slide.addText(runs, {
    shape: pres.shapes.ROUNDED_RECTANGLE, rectRadius: 0.08, x, y, w, h,
    fill: { color: HEX.term }, line: { color: HEX.line, width: 1 },
    fontFace: "Courier New", fontSize: size, valign: "top", margin: [10, 12, 10, 12], objectName: name, isTextBox: true,
  });
}

function label(slide, text, { x, y, w, h = 0.4, size = 14, color = MUTED, bold = false, name, align = "left" }) {
  slide.addText(text, { x, y, w, h, fontSize: size, color, bold, margin: 0, valign: "top", align, objectName: name, isTextBox: true });
}

function arrow(slide, x, y, w, name, colorHex = THEME.colors.accent6) {
  slide.addShape(pres.shapes.LINE, { x, y, w, h: 0, line: { color: colorHex, width: 1.5, endArrowType: "triangle" }, objectName: name });
}

function content(title, section, notes) {
  const s = pres.addSlide({ masterName: "STUDIO_CONTENT", sectionTitle: section });
  s.addText(title, { placeholder: "title" });
  if (notes) s.addNotes(notes);
  return s;
}


// ---------------- animated hub diagram (same geometry as the web animation) ----------------
const GEO = require(path.join(__dirname, "..", "diagram", "geometry.json"));
const px = (v) => v / 144; // 1920x1080 canvas -> 13.333x7.5 in
const HUBC = { flow: "D9541E", ai: "2F6BFF", badge: "F3EEE3", cap: "F3EEE3", hot: "D9541E", ink: "FFFFFF", muted: "D8CBB3", olive: "818151", zone: "1A1A1A", zone2: "2C1F1D", edge: "2C1F1D" };

function hubSlide(ver, section, notes) {
  const V = GEO.versions[ver];
  const s = pres.addSlide({ sectionTitle: section });
  s.background = { color: HEX.bg };
  s.addNotes(notes + "\n\n" + V.steps.map((st, i) => `${i + 1}. ${st[3]}`).join("\n"));
  // Title
  s.addText([{ text: "How ", options: { color: HUBC.ink } }, { text: "DevSecOps", options: { color: HUBC.hot } }, { text: " Works", options: { color: HUBC.ink } }],
    { x: px(56), y: px(28), w: px(900), h: px(100), fontFace: "Arial", fontSize: 34, bold: true, margin: 0, valign: "middle", objectName: "title", isTextBox: true });
  s.addText(V.sub.toUpperCase(), { x: px(944), y: px(52), w: px(560), h: px(60), fontFace: "Arial", fontSize: 16, bold: true, charSpacing: 3, color: HUBC.olive, margin: 0, valign: "middle", objectName: "subtitle", isTextBox: true });
  // Zones
  const [dx, dy, dw, dh] = GEO.zones.delivery, [gx, gy, gw, gh] = GEO.zones.gates;
  s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: px(dx), y: px(dy), w: px(dw), h: px(dh), rectRadius: 0.15, fill: { color: HUBC.zone2 }, line: { color: HUBC.edge, width: 1 }, objectName: "zone-delivery" });
  s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: px(gx), y: px(gy), w: px(gw), h: px(gh), rectRadius: 0.15, fill: { color: HUBC.zone }, line: { color: HUBC.zone, width: 0 }, objectName: "zone-gates" });
  s.addText(V.zone.join("\n"), { x: px(gx + 24), y: px(gy + gh - 150), w: px(420), h: px(140), fontFace: "Arial", fontSize: 28, bold: true, color: HUBC.olive, margin: 0, valign: "bottom", objectName: "zone-label", isTextBox: true });

  // Nodes
  for (const [key, n] of Object.entries(GEO.nodes)) {
    const ai = V.aiNodes.includes(key);
    if (n.kind === "server") {
      const col = ai ? "0F183D" : n.color;
      for (let i = 0; i < 3; i++) {
        const yy = n.y - 66 + i * 46;
        s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: px(n.x - 78), y: px(yy), w: px(156), h: px(38), rectRadius: 0.05, fill: { color: col }, line: { color: ai ? "2F6BFF" : col, width: ai ? 1.25 : 0 }, objectName: `${key}-u${i}` });
        s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: px(n.x - 60), y: px(yy + 14), w: px(58), h: px(10), rectRadius: 0.03, fill: { color: "D8CBB3", transparency: 30 }, line: { color: "D8CBB3", width: 0, transparency: 100 }, objectName: `${key}-b${i}` });
        s.addShape(pres.shapes.OVAL, { x: px(n.x + 38), y: px(yy + 13), w: px(12), h: px(12), fill: { color: "D9541E" }, line: { color: "D9541E", width: 0 }, objectName: `${key}-r${i}` });
        s.addShape(pres.shapes.OVAL, { x: px(n.x + 54), y: px(yy + 13), w: px(12), h: px(12), fill: { color: "F3EEE3" }, line: { color: "F3EEE3", width: 0 }, objectName: `${key}-g${i}` });
      }
    } else if (n.kind === "laptop") {
      s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: px(n.x - 120), y: px(n.y - 92), w: px(240), h: px(150), rectRadius: 0.08, fill: { color: HUBC.zone2 }, line: { color: "D8CBB3", width: 3.5 }, objectName: "dev-screen" });
      s.addShape(pres.shapes.DONUT, { x: px(n.x - 48), y: px(n.y - 65), w: px(96), h: px(96), fill: { color: HUBC.flow }, line: { color: HUBC.flow, width: 0 }, objectName: "dev-ring" });
      s.addShape(pres.shapes.OVAL, { x: px(n.x - 16), y: px(n.y - 33), w: px(32), h: px(32), fill: { color: "D9A282" }, line: { color: "D9A282", width: 0 }, objectName: "dev-dot" });
      s.addShape(pres.shapes.TRAPEZOID, { x: px(n.x - 152), y: px(n.y + 62), w: px(304), h: px(22), fill: { color: "D8CBB3" }, line: { color: "D8CBB3", width: 0 }, flipV: true, objectName: "dev-base" });
    } else if (n.kind === "cloud") {
      s.addText("✓", { shape: pres.shapes.CLOUD, x: px(n.x - 118), y: px(n.y - 70), w: px(236), h: px(140), fill: { color: "D8CBB3" }, line: { color: "D8CBB3", width: 0 }, fontFace: "Arial", fontSize: 40, bold: true, color: "4E543A", align: "center", valign: "middle", margin: 0, objectName: "cluster-cloud", isTextBox: true });
    } else {
      s.addText("GitHub\nActions", { shape: pres.shapes.ROUNDED_RECTANGLE, x: px(n.x - 140), y: px(n.y - 70), w: px(280), h: px(140), rectRadius: 0.15, fill: { color: "F3EEE3" }, line: { color: "F3EEE3", width: 1.5 }, fontFace: "Arial", fontSize: 20, bold: true, color: "111111", align: "center", valign: "middle", margin: 0, objectName: "hub-box", isTextBox: true });
    }
    if (n.kind !== "hub") {
      const [a, b] = V.labels[key];
      let x, y, w = px(420), align;
      if (n.label === "above") { x = px(n.x) - w / 2; y = px(n.y - 156); align = "center"; }
      else if (n.label === "below") { x = px(n.x) - w / 2; y = px(n.y + (key === "right" ? 106 : 74)); align = "center"; }
      else if (n.label === "belowleft") { x = px(n.x - 26) - w; y = px(n.y + 108); align = "right"; }
      else { x = px(n.x + 100); y = px(n.y - 36); align = "left"; }
      const runs = [{ text: a, options: { fontSize: 16, bold: true, color: HUBC.ink, breakLine: !!b } }];
      if (b) runs.push({ text: b, options: { fontSize: 12, bold: true, color: HUBC.muted } });
      s.addText(runs, { x, y, w, h: px(80), fontFace: "Arial", align, valign: "top", margin: 0, objectName: `${key}-label`, isTextBox: true });
    }
  }

  // Step checklist (static, dim) on the right
  V.steps.forEach((st, i) => {
    const y = 140 + i * 62;
    s.addText([{ text: `${i + 1}`, options: { bold: true, color: "6F6A60" } }, { text: `   ${st[2]}`, options: { bold: true, color: "5F5B52" } }],
      { shape: pres.shapes.ROUNDED_RECTANGLE, x: px(1556), y: px(y), w: px(330), h: px(54), rectRadius: 0.06, fill: { color: "111111" }, line: { color: "111111", width: 0 }, fontFace: "Arial", fontSize: 12, margin: [12, 8, 0, 0], valign: "middle", objectName: `row-${i}`, isTextBox: true });
  });

  // Caption bar + handle
  s.addText(ver === "ai" ? "Same pipeline. Now it secures the AI too" : "What happens after you push code? Every step is a gate",
    { shape: pres.shapes.ROUNDED_RECTANGLE, x: px(40), y: px(950), w: px(1440), h: px(100), rectRadius: 0.15, fill: { color: HUBC.cap }, line: { color: HUBC.cap, width: 0 }, fontFace: "Arial", fontSize: 22, bold: true, color: "111111", align: "center", valign: "middle", margin: 0, objectName: "caption", isTextBox: true });
  s.addText("SECURETECHWITHJKA", { shape: pres.shapes.ROUNDED_RECTANGLE, x: px(1580), y: px(968), w: px(290), h: px(64), rectRadius: 0.06, fill: { color: HEX.rust }, line: { color: HEX.rust, width: 0 }, fontFace: "Arial", fontSize: 11, bold: true, charSpacing: 1, color: "FFFFFF", align: "center", valign: "middle", margin: 0, objectName: "handle", isTextBox: true });

  // Animated steps: arrow segments + badge + highlighted checklist row = click group i+1
  V.steps.forEach(([a, b, short], i) => {
    const lane = GEO.lanes[`${a}>${b}`];
    const ai = V.aiNodes.includes(a) || V.aiNodes.includes(b);
    const col = ai ? HUBC.ai : HUBC.flow;
    const g = `a${i + 1}`;
    for (let k = 0; k < lane.pts.length - 1; k++) {
      const [x1, y1] = lane.pts[k], [x2, y2] = lane.pts[k + 1];
      const last = k === lane.pts.length - 2;
      s.addShape(pres.shapes.LINE, {
        x: px(Math.min(x1, x2)), y: px(Math.min(y1, y2)), w: px(Math.abs(x2 - x1)), h: px(Math.abs(y2 - y1)),
        flipH: x2 < x1, flipV: y2 < y1,
        line: Object.assign({ color: col, width: 3, dashType: "dash" }, last ? { endArrowType: "triangle" } : {}),
        objectName: `${g}-seg${k}`,
      });
    }
    s.addText(String(i + 1), { shape: pres.shapes.OVAL, x: px(lane.badge[0] - 30), y: px(lane.badge[1] - 30), w: px(60), h: px(60), fill: { color: HUBC.badge }, line: { color: HEX.bg, width: 2.5 }, fontFace: "Arial", fontSize: 16, bold: true, color: "111111", align: "center", valign: "middle", margin: 0, objectName: `${g}-badge`, isTextBox: true });
    const y = 140 + i * 62;
    s.addText([{ text: `${i + 1}`, options: { bold: true, color: col } }, { text: `   ${short}`, options: { bold: true, color: HUBC.ink } }],
      { shape: pres.shapes.ROUNDED_RECTANGLE, x: px(1556), y: px(y), w: px(330), h: px(54), rectRadius: 0.06, fill: { color: ai ? "0F183D" : "3A1C10" }, line: { color: col, width: 1.25 }, fontFace: "Arial", fontSize: 12, margin: [12, 8, 0, 0], valign: "middle", objectName: `${g}-row`, isTextBox: true });
  });
  return s;
}

// =====================================================================
pres.addSection({ title: "Overview" });
{
  const s = pres.addSlide({ masterName: "STUDIO_TITLE", sectionTitle: "Overview" });
  s.addText("DevSecOps on GitHub Actions", { placeholder: "title" });
  s.addText("Classic and AI pipelines, explained stage by stage · Part 1", { placeholder: "body" });
  label(s, "SecureTechWithJKA  ·  John Kayode-Abusi, Cybersecurity Engineering Practitioner", { x: 0.8, y: 6.4, w: 11, size: 14, name: "byline" });
  s.addNotes("Part 1 of the picture-in-picture series. Episode 1A builds a classic DevSecOps pipeline on GitHub Actions; Episode 1B adds the AI workload lane to the same pipeline.");
}
hubSlide("classic", "Overview", "The whole pipeline in one picture. Click once per numbered step; each click draws the arrow, its number and the matching step on the right.");
{
  const s = content("The eight stages, mapped to tools", "Overview",
    "A push or pull request starts GitHub Actions. The change then passes eight stages, and every stage is a gate: if a check fails, the change stops there. Click to reveal the stages, then the AI lane.");
  tracker(s, 0);
  label(s, "Developer pushes code or opens a pull request  →  GitHub Actions starts the workflow  →  every stage is a gate", { x: 0.6, y: 1.35, w: 12.1, size: 15, color: INK, name: "trigger" });
  const tools = [["SHA-pinned actions", "Least-privilege token", "OIDC"], ["gitleaks", "CodeQL v4", "Dependency review", "Trivy config"], ["Maven verify", "JUnit evidence"], ["Build image", "Trivy image", "Syft SBOM", "Cosign sign"], ["Cosign verify", "Approval gate"], ["OIDC login", "EKS · AKS", "GKE · OKE"], ["OWASP ZAP"], ["Monitoring", "Alerting"]];
  const names = ["Pre-flight", "Source", "Test", "Package", "Release", "Deploy", "Verify", "Operate"];
  const aiTools = [null, ["Data tests", "modelscan", "model-signing"], ["promptfoo", "Red team", "Agent, RAG", "Guardrails"], ["AIBOM"], ["AI risk sign-off"], null, ["garak nightly"], ["Traces, drift"]];
  const W = 1.42, G = 0.12;
  names.forEach((n, i) => {
    const x = 0.6 + i * (W + G);
    card(s, { x, y: 1.95, w: W, h: 2.45, title: `${i + 1} ${n}`, lines: tools[i], size: 11, titleSize: 13, name: `a1-stage-${i + 1}` });
    if (aiTools[i]) card(s, { x, y: 4.65, w: W, h: 1.85, title: "AI", lines: aiTools[i], size: 11, titleSize: 12, accentHex: THEME.colors.accent2, dash: true, name: `a2-ai-${i + 1}` });
  });
  label(s, "AI LANE", { x: 0.6, y: 6.6, w: 3, size: 12, color: AI, bold: true, name: "a2-ailabel" });
}

// =====================================================================
pres.addSection({ title: "Episode 1A - Classic" });
{
  const s = pres.addSlide({ masterName: "STUDIO_SECTION", sectionTitle: "Episode 1A - Classic" });
  s.addText("Episode 1A · Classic pipeline", { placeholder: "title" });
  s.addText("Java + Maven service, shipped as a signed container image", { placeholder: "body" });
  s.addNotes("Episode 1A walks the classic workflow file .github/workflows/devsecops-classic.yml from top to bottom.");
}
{
  const s = content("Pre-flight: secure the pipeline first", "Episode 1A - Classic",
    "A tag can be moved; a commit SHA cannot. In March 2026, 75 of 76 trivy-action tags were force-pushed to a credential stealer. The workflow token can only read the repository, and each job asks for the one extra permission it needs.");
  tracker(s, 1);
  code(s, { x: 0.6, y: 1.5, w: 6.9, h: 4.9, name: "a1-code", lines: [
    "# DSO-01: the default token can only read the repo.",
    "permissions:",
    "  contents: read",
    "",
    "concurrency:",
    "  group: ${{ github.workflow }}-${{ github.ref }}",
    "  cancel-in-progress: true",
    "",
    "steps:",
    "  # Pinned to a full commit SHA, never a tag",
    "  - uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1",
    "    with:",
    "      persist-credentials: false",
  ], size: 10 });
  card(s, { x: 7.8, y: 1.5, w: 4.95, h: 1.45, title: "Pin every action by SHA", lines: ["A SHA cannot be moved. Dependabot proposes the bumps."], name: "a2-pin", accentHex: THEME.colors.accent5 });
  card(s, { x: 7.8, y: 3.2, w: 4.95, h: 1.45, title: "Least-privilege token", lines: ["Read-only by default; each job asks for what it needs."], name: "a3-perm" });
  card(s, { x: 7.8, y: 4.9, w: 4.95, h: 1.5, title: "Why now", lines: ["March 2026: 75 of 76 trivy-action tags were moved to a credential stealer."], name: "a4-why", accentHex: THEME.colors.accent4 });
}
{
  const s = content("Source: four scanners, four gates", "Episode 1A - Classic",
    "Secrets run first because a leaked key is the most urgent finding. CodeQL v4 covers SAST, dependency review stops new vulnerable dependencies, and Trivy config checks IaC and Dockerfiles. Each one can fail the run.");
  tracker(s, 2);
  const items = [
    ["gitleaks · DSO-02", ["Scans only this change's commits", "Binary checksum verified", "Gate: any finding fails"]],
    ["CodeQL v4 · DSO-03", ["security-extended queries", "Only this job writes alerts", "Gate: High alerts block merge"]],
    ["Dependency review · DSO-04", ["PRs cannot add vulnerable deps", "Denies AGPL / GPL-3.0", "Gate: High or Critical fails"]],
    ["Trivy config · DSO-05", ["Dockerfile, K8s, Terraform", "Scanner version pinned", "Gate: exit-code 1 on High"]],
  ];
  items.forEach(([t, l], i) => {
    const col = i % 2, row = Math.floor(i / 2);
    card(s, { x: 0.6 + col * 6.15, y: 1.55 + row * 2.5, w: 5.95, h: 2.25, title: t, lines: l, size: 15, titleSize: 19, name: `a${i + 1}-scan-${i}` });
  });
}
{
  const s = content("Package: scan what ships, then sign it", "Episode 1A - Classic",
    "Maven verify runs the tests once. The image is pushed and referred to by digest from then on. Trivy scans that digest, Syft writes a CycloneDX SBOM, and Cosign signs the image keylessly and attaches the SBOM as a signed attestation.");
  tracker(s, 4);
  const steps = [["Maven verify", "DSO-06"], ["Build + push", "keep the digest"], ["Trivy image", "DSO-08"], ["Syft SBOM", "DSO-09"], ["Cosign sign", "+ attest SBOM"]];
  const W = 2.2, G = 0.3;
  steps.forEach(([t, sub], i) => {
    const x = 0.6 + i * (W + G);
    card(s, { x, y: 1.55, w: W, h: 1.3, title: t, lines: [sub], size: 13, titleSize: 16, name: `a1-p${i}` });
    if (i < 4) arrow(s, x + W + 0.03, 2.2, G - 0.06, `a1-arr${i}`);
  });
  code(s, { x: 0.6, y: 3.2, w: 12.15, h: 3.2, name: "a2-code", lines: [
    "- name: DSO-10 Sign the image and attach the SBOM as a signed attestation",
    "  # Keyless: no private key to store or leak. The signature records this",
    "  # workflow's identity, which the deploy job verifies.",
    "  env:",
    "    REF: ${{ env.IMAGE }}@${{ steps.push.outputs.digest }}",
    "  run: |",
    "    cosign sign --yes \"$REF\"",
    "    cosign attest --yes --type cyclonedx --predicate sbom.cdx.json \"$REF\"",
  ], size: 12 });
}
{
  const s = content("Release: one approval, then deploy", "Episode 1A - Classic",
    "The production environment pauses the job until a named reviewer approves. The job refuses any image this workflow did not sign, logs in to the cloud with OIDC and deploys the digest.");
  tracker(s, 5);
  const steps = [["Approval", "environment: production"], ["cosign verify", "only our signature"], ["OIDC login", "no stored cloud keys"], ["Deploy digest", "never a tag"]];
  const W = 2.75, G = 0.38;
  steps.forEach(([t, sub], i) => {
    const x = 0.6 + i * (W + G);
    card(s, { x, y: 1.6, w: W, h: 1.35, title: t, lines: [sub], size: 14, titleSize: 18, name: `a${i + 1}-r${i}`, accentHex: i === 0 ? THEME.colors.accent5 : THEME.colors.accent1 });
    if (i < 3) arrow(s, x + W + 0.04, 2.28, G - 0.08, `a${i + 2}-ra${i}`);
  });
  label(s, "Deploy targets, all through workload identity federation", { x: 0.6, y: 3.45, w: 8, size: 15, color: INK, name: "a5-tlabel" });
  [["Amazon EKS", "aws-actions/configure-aws-credentials"], ["Azure AKS", "azure/login"], ["Google GKE", "google-github-actions/auth"], ["Oracle OKE", "OCI token exchange to OCI IAM"]].forEach(([t, sub], i) => {
    card(s, { x: 0.6 + i * 3.1, y: 3.95, w: 2.9, h: 1.25, title: t, lines: [sub], size: 12, titleSize: 17, name: `a5-cloud${i}`, accentHex: THEME.colors.accent6 });
  });
  card(s, { x: 0.6, y: 5.45, w: 12.15, h: 0.95, title: "Then Verify (DSO-14): OWASP ZAP baseline scan against staging, report kept as evidence", lines: [], titleSize: 15, name: "a6-dast" });
}
{
  const s = content("Break it: commit a canary AWS key", "Episode 1A - Classic",
    "A canary key is committed on a branch. gitleaks finds it in seconds and the run stops at stage 2, before anything is built. The log on screen is a simulated run for the demo.");
  tracker(s, 2, { fail: true });
  code(s, { x: 0.6, y: 1.5, w: 5.6, h: 2.2, name: "commit", lines: [
    "# A canary key, never a real one",
    "$ git checkout -b demo/leak",
    "$ git commit -am \"add s3 config\"",
    "$ git push origin demo/leak",
  ], size: 13 });
  s.addText([
    { text: "SIMULATED RUN LOG", options: { bold: true, color: FAIL, fontSize: 11, fontFace: "Calibri", breakLine: true } },
    { text: "Run gitleaks git --log-opts=\"$RANGE\" --redact --exit-code 1 .", options: { breakLine: true } },
    { text: "Finding:  aws_access_key_id = REDACTED", options: { breakLine: true } },
    { text: "RuleID:   aws-access-token", options: { breakLine: true } },
    { text: "File:     app-classic/src/main/resources/application.yml", options: { breakLine: true } },
    { text: "WRN leaks found: 1", options: { color: FAIL, breakLine: true } },
    { text: "Error: Process completed with exit code 1.", options: { color: FAIL } },
  ], { shape: pres.shapes.ROUNDED_RECTANGLE, rectRadius: 0.08, x: 6.5, y: 1.5, w: 6.25, h: 3.0, fill: { color: HEX.term }, line: { color: THEME.colors.accent4, width: 1.5 }, fontFace: "Courier New", fontSize: 11.5, color: "E8E1D2", valign: "top", margin: [10, 12, 10, 12], objectName: "a1-log", isTextBox: true });
  s.addText("Blocked at Source", { shape: pres.shapes.ROUNDED_RECTANGLE, rectRadius: 0.1, x: 0.6, y: 4.95, w: 12.15, h: 1.4, fill: { color: "2A0F1C" }, line: { color: THEME.colors.accent4, width: 1.5 }, fontSize: 40, bold: true, color: FAIL, align: "center", valign: "middle", objectName: "a2-blocked", isTextBox: true });
}

// =====================================================================
pres.addSection({ title: "Episode 1B - AI workload" });
{
  const s = pres.addSlide({ masterName: "STUDIO_SECTION", sectionTitle: "Episode 1B - AI workload" });
  s.addText("Episode 1B · AI workload", { placeholder: "title" });
  s.addText("The same eight stages, plus an AI lane for data, models, prompts and agents", { placeholder: "body" });
  s.addNotes("Episode 1B opens by re-showing the classic pipeline, then slides the AI lane in beside it. File: .github/workflows/devsecops-ai.yml.");
}
hubSlide("ai", "Episode 1B - AI workload", "The same picture for an AI workload. Purple arrows are the AI lane: model checks, red-team tests and the AI risk sign-off.");
{
  const s = content("AI adds a lane, not a new pipeline", "Episode 1B - AI workload",
    "An AI service ships data, model weights, prompts and agent tools. Each AI control sits beside a core stage. Agentic risks map to the OWASP Top 10 for Agentic Applications 2026.");
  tracker(s, 0, { aiTrack: true });
  const rows = [
    ["2 Source", "AI-01..03", "Data validation, model file scan, model signature verify"],
    ["3 Test", "AI-05..09", "Quality eval, red team per PR, agent, RAG and guardrail suites"],
    ["4 Package", "AI-04", "AI bill of materials, attached as a signed attestation"],
    ["5 Release", "AI-10", "AI risk evidence, merged into the one approval"],
    ["7 Verify", "Nightly", "garak and a full promptfoo sweep against staging"],
    ["8 Operate", "AI-11", "Traces, tool calls and drift alerts at runtime"],
  ];
  rows.forEach(([st, id, what], i) => {
    const y = 1.45 + i * 0.84;
    s.addText(st, { shape: pres.shapes.ROUNDED_RECTANGLE, rectRadius: 0.08, x: 0.6, y, w: 2.2, h: 0.68, fill: { color: HEX.panel }, line: { color: THEME.colors.accent1, width: 1 }, fontSize: 16, bold: true, color: INK, valign: "middle", margin: [12, 12, 0, 0], objectName: `a${i + 1}-core${i}`, isTextBox: true });
    arrow(s, 2.85, y + 0.34, 0.5, `a${i + 1}-link${i}`, THEME.colors.accent2);
    s.addText([{ text: id + "   ", options: { bold: true, color: AI, fontSize: 14 } }, { text: what, options: { color: INK, fontSize: 15 } }], { shape: pres.shapes.ROUNDED_RECTANGLE, rectRadius: 0.08, x: 3.4, y, w: 9.35, h: 0.68, fill: { color: "0F183D" }, line: { color: THEME.colors.accent2, width: 1, dashType: "dash" }, valign: "middle", margin: [14, 14, 0, 0], objectName: `a${i + 1}-ai${i}`, isTextBox: true });
  });
}
{
  const s = content("Source: data and weights are code", "Episode 1B - AI workload",
    "Schema and PII checks run on datasets before any model uses them. modelscan reads model files without loading them, but a 2026 proof of concept bypassed modelscan 0.8.8, so it is one layer only. The hard gate is OpenSSF model-signing: every weight file must match a signature made by the training workflow.");
  tracker(s, 2, { aiTrack: true, ai: true });
  card(s, { x: 0.6, y: 1.55, w: 3.9, h: 2.3, title: "AI-01 Data", lines: ["Schema, label balance and PII checks", "pytest tests/data"], size: 14, titleSize: 18, accentHex: THEME.colors.accent2, name: "a1-data" });
  card(s, { x: 4.72, y: 1.55, w: 3.9, h: 2.3, title: "AI-02 Model scan", lines: ["modelscan reads without loading", "One layer only: bypassed in 2026"], size: 14, titleSize: 18, accentHex: THEME.colors.accent2, name: "a2-scan" });
  card(s, { x: 8.85, y: 1.55, w: 3.9, h: 2.3, title: "AI-03 Signature", lines: ["OpenSSF model-signing (Sigstore)", "The hard gate"], size: 14, titleSize: 18, accentHex: THEME.colors.accent5, name: "a3-sign" });
  code(s, { x: 0.6, y: 4.1, w: 12.15, h: 2.3, name: "a3-code", lines: [
    "- name: AI-03 Verify the model was signed by our training workflow",
    "  run: |",
    "    model_signing verify sigstore app-ai/models/agent-model \\",
    "      --signature app-ai/models/agent-model.sig \\",
    "      --identity \"https://github.com/<org>/<repo>/.github/workflows/train-model.yml@refs/heads/main\" \\",
    "      --identity_provider https://token.actions.githubusercontent.com",
  ], size: 11.5 });
}
{
  const s = content("Test: five AI suites, run in parallel", "Episode 1B - AI workload",
    "A matrix job runs five suites side by side. promptfoo checks answer quality and runs a small red-team set per pull request. pytest suites cover agent security, RAG security and guardrail regression. Every suite writes a report and exits non-zero when a threshold is breached.");
  tracker(s, 3, { aiTrack: true, ai: true });
  const hdr = { bold: true, color: INK, fill: { color: "0F183D" }, fontSize: 14 };
  const cell = (t, extra = {}) => ({ text: t, options: { color: "E8E1D2", fontSize: 13, fill: { color: HEX.panel }, ...extra } });
  const rows = [
    [{ text: "Suite", options: hdr }, { text: "Tool", options: hdr }, { text: "What it proves", options: hdr }, { text: "OWASP Agentic", options: hdr }],
    [cell("llm-eval · AI-05"), cell("promptfoo eval"), cell("Answers stay correct and grounded"), cell("Quality baseline")],
    [cell("redteam-pr · AI-06"), cell("promptfoo redteam"), cell("Injection, jailbreak and leakage blocked"), cell("ASI01")],
    [cell("agent-security · AI-07"), cell("pytest"), cell("Allowlisted tools, sandbox, scoped identity, approvals"), cell("ASI02, 03, 05, 07, 08, 09")],
    [cell("rag-security · AI-08"), cell("pytest"), cell("Poisoned docs ignored, tenants kept apart"), cell("ASI06")],
    [cell("guardrails · AI-09"), cell("pytest"), cell("Known bypass prompts stay blocked"), cell("ASI01")],
  ];
  s.addTable(rows, { x: 0.6, y: 1.55, w: 12.15, colW: [2.75, 2.2, 4.8, 2.4], rowH: 0.62, border: { type: "solid", color: HEX.line, pt: 0.75 }, valign: "middle", margin: [4, 8, 4, 8], objectName: "ai-suites-table" });
  label(s, "Secrets are not passed to pull requests from forks, so these suites run on branches in this repository.", { x: 0.6, y: 5.6, w: 12.15, size: 13, name: "a2-note" });
}
{
  const s = content("AIBOM, then one approval gate", "Episode 1B - AI workload",
    "The AIBOM lists the model and its hashes, datasets, prompts, guardrails and agent tools. Both BOMs are attached to the image as signed attestations. The approver sees the AI evidence on the run page, and deploy verifies the signature and that the AIBOM attestation exists.");
  tracker(s, 5, { aiTrack: true, ai: true });
  card(s, { x: 0.6, y: 1.55, w: 5.9, h: 4.85, title: "AI bill of materials (CycloneDX ML-BOM)", lines: ["Model + SHA-256 of every weight file", "Datasets", "System prompts", "Guardrail configuration", "Agent tools and MCP servers", "Attached with cosign attest, verified at deploy"], size: 15, titleSize: 18, accentHex: THEME.colors.accent2, name: "a1-aibom" });
  card(s, { x: 6.85, y: 1.55, w: 5.9, h: 2.25, title: "One approval for both risks", lines: ["environment: production-ai", "Reviewers include the AI risk owner", "Evidence written to the run summary"], size: 15, titleSize: 18, accentHex: THEME.colors.accent5, name: "a2-gate" });
  code(s, { x: 6.85, y: 4.05, w: 5.9, h: 2.35, name: "a3-code", lines: [
    "cosign verify \"$REF\" \\",
    "  --certificate-identity \"$id\" \\",
    "  --certificate-oidc-issuer \"$iss\"",
    "cosign verify-attestation \"$REF\" \\",
    "  --type https://cyclonedx.org/ml-bom \\",
    "  --certificate-identity \"$id\" ...",
  ], size: 12 });
}
{
  const s = content("Nightly red team, and break it", "Episode 1B - AI workload",
    "garak and a full promptfoo sweep probe staging every night; they are slow and cost tokens, so they open issues instead of blocking pull requests. Then the demo: a pull request lets the agent send email, the tool-allowlist test fails and the change never reaches packaging. The log is a simulated run for the demo.");
  tracker(s, 3, { aiTrack: true, ai: true, fail: true });
  card(s, { x: 0.6, y: 1.55, w: 5.2, h: 4.85, title: "ai-redteam-nightly.yml", lines: ["06:17 UTC daily + on demand", "garak 0.17.1 broad probe sweep", "promptfoo full red team, multi-turn", "120-minute cap on spend", "Findings open an issue (Runbook RB-1)", "Never blocks a pull request"], size: 15, titleSize: 18, accentHex: THEME.colors.accent2, name: "a1-nightly" });
  s.addText([
    { text: "SIMULATED RUN LOG", options: { bold: true, color: FAIL, fontSize: 11, fontFace: "Calibri", breakLine: true } },
    { text: "$ git commit -am \"agent: allow send_email\"", options: { breakLine: true } },
    { text: "Run pytest app-ai/tests/agent_security", options: { breakLine: true } },
    { text: "test_only_allowlisted_tools FAILED", options: { color: FAIL, breakLine: true } },
    { text: "E agent called non-allowlisted tool", options: { color: FAIL, breakLine: true } },
    { text: "  'send_email'", options: { color: FAIL, breakLine: true } },
    { text: "E allowlist = ['search_docs', 'create_ticket']", options: { color: FAIL, breakLine: true } },
    { text: "=== 1 failed, 23 passed ===", options: { breakLine: true } },
    { text: "Error: Process completed with exit code 1.", options: { color: FAIL } },
  ], { shape: pres.shapes.ROUNDED_RECTANGLE, rectRadius: 0.08, x: 6.1, y: 1.55, w: 6.65, h: 3.35, fill: { color: HEX.term }, line: { color: THEME.colors.accent4, width: 1.5 }, fontFace: "Courier New", fontSize: 12, color: "E8E1D2", valign: "top", margin: [10, 12, 10, 12], objectName: "a2-log", isTextBox: true });
  s.addText("Unauthorized tool blocked", { shape: pres.shapes.ROUNDED_RECTANGLE, rectRadius: 0.1, x: 6.1, y: 5.15, w: 6.65, h: 1.25, fill: { color: "2A0F1C" }, line: { color: THEME.colors.accent4, width: 1.5 }, fontSize: 30, bold: true, color: FAIL, align: "center", valign: "middle", objectName: "a3-blocked", isTextBox: true });
}

// =====================================================================
pres.addSection({ title: "Recap" });
{
  const s = content("Recap: eight gates, plus an AI lane", "Recap",
    "Every stage ran a control with a gate that can fail. The AI lane scanned, tested, inventoried and signed data, weights, prompts and tools before one approval. Next in the series: the same model on GitLab CI.");
  tracker(s, 9, { aiTrack: true });
  card(s, { x: 0.6, y: 1.55, w: 5.95, h: 3.9, title: "Episode 1A · Classic", lines: ["Actions pinned by SHA, read-only token", "gitleaks, CodeQL v4, dependency review, Trivy", "Image scanned, SBOM, signed and attested", "One approval, signature verified, OIDC deploy", "DAST against staging"], size: 15, titleSize: 19, name: "a1-classic" });
  card(s, { x: 6.8, y: 1.55, w: 5.95, h: 3.9, title: "Episode 1B · AI workload", lines: ["Data validated, model scanned and signature-verified", "Eval, red team, agent, RAG, guardrail suites", "AIBOM attached as a signed attestation", "AI risk merged into the same approval", "Nightly garak and promptfoo sweep"], size: 15, titleSize: 19, accentHex: THEME.colors.accent2, name: "a2-ai" });
  s.addText("Next: Part 2 · GitLab CI", { shape: pres.shapes.ROUNDED_RECTANGLE, rectRadius: 0.1, x: 0.6, y: 5.7, w: 12.15, h: 0.75, fill: { color: "2C1F1D" }, line: { color: THEME.colors.accent1, width: 1.25 }, fontSize: 20, bold: true, color: INK, align: "center", valign: "middle", objectName: "a3-next", isTextBox: true });
}

(async () => {
  await pres.writeFile({ fileName: path.join(__dirname, "DevSecOps-on-GitHub-Actions.pptx") });
  await applyTheme(path.join(__dirname, "DevSecOps-on-GitHub-Actions.pptx"), THEME);
  console.log("deck written");
})();
