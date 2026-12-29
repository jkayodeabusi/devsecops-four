// Builds DevSecOps-on-GitLab-CICD.pptx: a structured deck on the light platinum
// palette. Shapes named "aN-..." are animated by add_animations.py: every shape in
// group N fades in on click N, staggered in creation order.
const pptxgen = require("pptxgenjs");
const path = require("path");
let applyTheme = async () => {};
try { ({ applyTheme } = require(process.env.APPLY_THEME || "./apply_theme.js")); } catch (e) { /* optional */ }

// Palette
const P = {
  bg: "E3E4E5",        // background, light platinum
  graphite: "24262A",  // main text, dark slides, code panels
  crimson: "B5121B",   // accent: kickers, once per slide
  muted: "56595E",     // muted text on light slides
  rule: "A9ABAF",      // rules and borders
  pale: "EDEEEF",      // light boxes and cells
  soft: "D5D7DA",      // text on dark slides
  midgrey: "A9ACB0",   // muted text on dark slides
  hl: "F28B82",        // highlighted code lines
};
const THEME = {
  name: "Platinum Graphite",
  headFontFace: "Arial",
  bodyFontFace: "Calibri",
  colors: { dk1: P.graphite, lt1: "FFFFFF", dk2: P.graphite, lt2: P.bg, accent1: P.crimson, accent2: P.hl, accent3: P.muted,
            accent4: P.rule, accent5: P.pale, accent6: P.midgrey, hlink: P.crimson, folHlink: P.muted },
};

const pres = new pptxgen();
pres.layout = "LAYOUT_WIDE"; // 13.333 x 7.5 in
pres.title = "DevSecOps on GitLab CI/CD";
pres.author = "John Kayode-Abusi";
pres.theme = { headFontFace: THEME.headFontFace, bodyFontFace: THEME.bodyFontFace };

// ---------------- layouts ----------------
pres.defineSlideMaster({
  title: "GL_DARK_TITLE",
  background: { color: P.graphite },
  objects: [
    { placeholder: { options: { name: "title", type: "title", x: 0.8, y: 2.55, w: 11.7, h: 1.3, fontSize: 46, bold: true, color: P.soft, align: "left", valign: "top", margin: 0 }, text: "" } },
    { placeholder: { options: { name: "body", type: "body", x: 0.8, y: 3.95, w: 11.7, h: 1.0, fontSize: 20, color: P.midgrey, align: "left", valign: "top", margin: 0 }, text: "" } },
  ],
});
pres.defineSlideMaster({
  title: "GL_CONTENT",
  background: { color: P.bg },
  objects: [
    { placeholder: { options: { name: "title", type: "title", x: 0.6, y: 0.62, w: 8.0, h: 0.7, fontSize: 28, bold: true, color: P.graphite, align: "left", valign: "middle", margin: 0 }, text: "" } },
    { line: { x: 0.6, y: 6.95, w: 12.13, h: 0, line: { color: P.rule, width: 0.75 } } },
    { text: { text: "SecureTechWithJKA · DevSecOps on GitLab CI/CD", options: { x: 0.6, y: 7.02, w: 7, h: 0.3, fontSize: 10, color: P.muted, margin: 0 } } },
  ],
  slideNumber: { x: 12.2, y: 7.02, w: 0.53, h: 0.3, fontSize: 10, color: P.muted, align: "right" },
});

// ---------------- helpers ----------------
const kicker = (s, text, dark = false) =>
  s.addText(text.toUpperCase(), { x: dark ? 0.8 : 0.6, y: dark ? 2.1 : 0.32, w: 8, h: 0.3, fontSize: 12, bold: true, charSpacing: 3, color: dark ? P.hl : P.crimson, margin: 0, objectName: "kicker", isTextBox: true });

const STAGES = ["Pre", "Source", "Test", "Package", "Release", "Deploy", "Verify", "Operate"];
const HAS_AI = [false, true, true, true, true, false, true, true];
// Motif: the stage tracker (the picture-in-picture inset), top-right on content slides.
function tracker(s, cur, o = {}) {
  const x0 = 8.75, y0 = 0.36, w = 0.48, g = 0.04;
  STAGES.forEach((st, i) => {
    const n = i + 1, isCur = n === cur && !o.ai, fail = isCur && o.fail, done = n < cur || o.all;
    s.addText([{ text: String(n), options: { bold: true, fontSize: 10, breakLine: true } }, { text: st, options: { fontSize: 7 } }], {
      shape: pres.shapes.ROUNDED_RECTANGLE, rectRadius: 0.05, x: x0 + i * (w + g), y: y0, w, h: 0.5,
      fill: { color: fail ? P.crimson : isCur ? P.graphite : P.pale },
      line: { color: fail ? P.crimson : isCur || done ? P.graphite : P.rule, width: isCur || fail ? 1.5 : 0.75 },
      color: fail ? "FFFFFF" : isCur ? P.soft : done ? P.graphite : P.muted, align: "center", valign: "middle", margin: 0, objectName: `trk-${n}`, isTextBox: true,
    });
    if (o.aiTrack && HAS_AI[i]) {
      const curA = n === cur && o.ai, failA = curA && o.fail;
      s.addText("AI", {
        shape: pres.shapes.ROUNDED_RECTANGLE, rectRadius: 0.05, x: x0 + i * (w + g), y: y0 + 0.56, w, h: 0.28,
        fill: { color: failA ? P.crimson : curA ? P.hl : P.pale }, line: { color: failA ? P.crimson : curA ? P.graphite : P.rule, width: 0.75, dashType: curA ? "solid" : "dash" },
        fontSize: 8, bold: true, color: failA ? "FFFFFF" : P.graphite, align: "center", valign: "middle", margin: 0, objectName: `trk-ai-${n}`, isTextBox: true,
      });
    }
  });
}
function card(s, { x, y, w, h, title, lines, name, dark = false, size = 14, titleSize = 17, dash = false }) {
  const runs = [{ text: title, options: { bold: true, fontSize: titleSize, color: dark ? P.soft : P.graphite, breakLine: lines.length > 0 } }];
  lines.forEach((l, i) => runs.push({ text: l, options: { fontSize: size, color: dark ? P.midgrey : P.muted, breakLine: i < lines.length - 1, paraSpaceBefore: i === 0 ? 6 : 3 } }));
  s.addText(runs, { shape: pres.shapes.ROUNDED_RECTANGLE, rectRadius: 0.08, x, y, w, h, fill: { color: dark ? P.graphite : P.pale },
    line: { color: dark ? P.graphite : P.rule, width: 1, dashType: dash ? "dash" : "solid" }, valign: "top", margin: [12, 12, 10, 10], objectName: name, isTextBox: true });
}
// Code panel: comments mid grey, highlighted lines (prefix "!") light red.
function code(s, { x, y, w, h, lines, name, size = 11.5 }) {
  const runs = lines.map((raw, i) => {
    const hl = raw.startsWith("!"), l = hl ? raw.slice(1) : raw, com = l.trim().startsWith("#");
    return { text: l || " ", options: { color: hl ? P.hl : com ? P.midgrey : P.soft, bold: hl, italic: com && !hl, breakLine: i < lines.length - 1 } };
  });
  s.addText(runs, { shape: pres.shapes.ROUNDED_RECTANGLE, rectRadius: 0.06, x, y, w, h, fill: { color: P.graphite }, line: { color: P.graphite, width: 0 },
    fontFace: "Courier New", fontSize: size, valign: "top", margin: [12, 12, 10, 10], objectName: name, isTextBox: true });
}
const label = (s, text, { x, y, w, h = 0.4, size = 14, color = P.muted, bold = false, name }) =>
  s.addText(text, { x, y, w, h, fontSize: size, color, bold, margin: 0, valign: "top", objectName: name, isTextBox: true });
const arrow = (s, x, y, w, name, color = P.muted) =>
  s.addShape(pres.shapes.LINE, { x, y, w, h: 0, line: { color, width: 1.5, endArrowType: "triangle" }, objectName: name });
function content(title, section, kick, notes) {
  const s = pres.addSlide({ masterName: "GL_CONTENT", sectionTitle: section });
  kicker(s, kick);
  s.addText(title, { placeholder: "title" });
  if (notes) s.addNotes(notes);
  return s;
}
function darkSlide(section, kick, title, sub, notes) {
  const s = pres.addSlide({ masterName: "GL_DARK_TITLE", sectionTitle: section });
  kicker(s, kick, true);
  s.addText(title, { placeholder: "title" });
  s.addText(sub, { placeholder: "body" });
  if (notes) s.addNotes(notes);
  return s;
}

// ---------------- hub diagram (same geometry as the web animation) ----------------
const GEO = require(path.join(__dirname, "..", "diagram", "geometry.json"));
const px = (v) => v / 144;
const SPLIT = 660;
function hubSlide(ver, section, notes) {
  const V = GEO.versions[ver];
  const s = pres.addSlide({ sectionTitle: section });
  s.background = { color: P.bg };
  s.addNotes(notes + "\n\n" + V.steps.map((st, i) => `${i + 1}. ${st[3]}`).join("\n"));
  s.addText(V.kicker.toUpperCase(), { x: px(56), y: px(14), w: px(900), h: px(30), fontSize: 11, bold: true, charSpacing: 3, color: P.crimson, margin: 0, objectName: "kicker", isTextBox: true });
  s.addText("How DevSecOps Works", { x: px(56), y: px(40), w: px(780), h: px(56), fontFace: "Arial", fontSize: 30, bold: true, color: P.graphite, margin: 0, valign: "middle", objectName: "title", isTextBox: true });
  s.addText(V.sub, { x: px(836), y: px(44), w: px(560), h: px(50), fontFace: "Arial", fontSize: 15, bold: true, color: P.muted, margin: 0, valign: "middle", objectName: "subtitle", isTextBox: true });
  const [dx, dy, dw, dh] = GEO.zones.delivery, [gx, gy, gw, gh] = GEO.zones.gates;
  s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: px(dx), y: px(dy), w: px(dw), h: px(dh), rectRadius: 0.12, fill: { color: P.pale }, line: { color: P.rule, width: 1 }, objectName: "zone-delivery" });
  s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: px(gx), y: px(gy), w: px(gw), h: px(gh), rectRadius: 0.12, fill: { color: P.graphite }, line: { color: P.graphite, width: 0 }, objectName: "zone-gates" });
  s.addText(V.zone.join("\n"), { x: px(gx + 24), y: px(gy + gh - 150), w: px(420), h: px(140), fontFace: "Arial", fontSize: 27, bold: true, color: P.midgrey, margin: 0, valign: "bottom", objectName: "zone-label", isTextBox: true });

  for (const [key, n] of Object.entries(GEO.nodes)) {
    const ai = V.aiNodes.includes(key), dark = n.x > SPLIT;
    if (n.kind === "server") {
      for (let i = 0; i < 3; i++) {
        const yy = n.y - 66 + i * 46;
        s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: px(n.x - 78), y: px(yy), w: px(156), h: px(38), rectRadius: 0.05,
          fill: { color: ai ? P.graphite : n.color }, line: { color: ai ? P.hl : n.color, width: ai ? 1.5 : 0 }, objectName: `${key}-u${i}` });
        s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: px(n.x - 60), y: px(yy + 14), w: px(58), h: px(10), rectRadius: 0.03,
          fill: { color: ai ? P.soft : n.color === P.muted ? P.pale : P.graphite }, line: { color: P.pale, width: 0, transparency: 100 }, objectName: `${key}-b${i}` });
        s.addShape(pres.shapes.OVAL, { x: px(n.x + 38), y: px(yy + 13), w: px(12), h: px(12), fill: { color: P.hl }, line: { color: P.hl, width: 0 }, objectName: `${key}-r${i}` });
        s.addShape(pres.shapes.OVAL, { x: px(n.x + 54), y: px(yy + 13), w: px(12), h: px(12), fill: { color: P.pale }, line: { color: P.pale, width: 0 }, objectName: `${key}-g${i}` });
      }
    } else if (n.kind === "laptop") {
      s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: px(n.x - 120), y: px(n.y - 92), w: px(240), h: px(150), rectRadius: 0.08, fill: { color: P.pale }, line: { color: P.graphite, width: 3.5 }, objectName: "dev-screen" });
      s.addShape(pres.shapes.DONUT, { x: px(n.x - 48), y: px(n.y - 65), w: px(96), h: px(96), fill: { color: P.muted }, line: { color: P.muted, width: 0 }, objectName: "dev-ring" });
      s.addShape(pres.shapes.OVAL, { x: px(n.x - 16), y: px(n.y - 33), w: px(32), h: px(32), fill: { color: P.graphite }, line: { color: P.graphite, width: 0 }, objectName: "dev-dot" });
      s.addShape(pres.shapes.TRAPEZOID, { x: px(n.x - 152), y: px(n.y + 62), w: px(304), h: px(22), fill: { color: P.graphite }, line: { color: P.graphite, width: 0 }, flipV: true, objectName: "dev-base" });
    } else if (n.kind === "cloud") {
      s.addText("✓", { shape: pres.shapes.CLOUD, x: px(n.x - 118), y: px(n.y - 70), w: px(236), h: px(140), fill: { color: P.rule }, line: { color: P.rule, width: 0 }, fontFace: "Arial", fontSize: 40, bold: true, color: P.graphite, align: "center", valign: "middle", margin: 0, objectName: "cluster-cloud", isTextBox: true });
    } else {
      s.addText("GitLab\nCI/CD", { shape: pres.shapes.ROUNDED_RECTANGLE, x: px(n.x - 140), y: px(n.y - 70), w: px(280), h: px(140), rectRadius: 0.12, fill: { color: P.pale }, line: { color: P.pale, width: 0 }, fontFace: "Arial", fontSize: 20, bold: true, color: P.graphite, align: "center", valign: "middle", margin: 0, objectName: "hub-box", isTextBox: true });
    }
    if (n.kind !== "hub") {
      const [a, b] = V.labels[key];
      let x, y, w = px(420), align;
      if (n.label === "above") { x = px(n.x) - w / 2; y = px(n.y - 156); align = "center"; }
      else if (n.label === "below") { x = px(n.x) - w / 2; y = px(n.y + (key === "right" ? 106 : 74)); align = "center"; }
      else if (n.label === "belowleft") { x = px(n.x - 26) - w; y = px(n.y + 108); align = "right"; }
      else { x = px(n.x + 100); y = px(n.y - 36); align = "left"; }
      const runs = [{ text: a, options: { fontSize: 16, bold: true, color: dark ? P.soft : P.graphite, breakLine: !!b } }];
      if (b) runs.push({ text: b, options: { fontSize: 12, bold: true, color: dark ? P.midgrey : P.muted } });
      s.addText(runs, { x, y, w, h: px(80), fontFace: "Arial", align, valign: "top", margin: 0, objectName: `${key}-label`, isTextBox: true });
    }
  }
  // Static, dim checklist on the right
  V.steps.forEach((st, i) => {
    s.addText([{ text: `${i + 1}`, options: { bold: true, color: P.muted } }, { text: `   ${st[2]}`, options: { bold: true, color: P.muted } }],
      { shape: pres.shapes.ROUNDED_RECTANGLE, x: px(1556), y: px(140 + i * 62), w: px(330), h: px(54), rectRadius: 0.05, fill: { color: P.pale }, line: { color: P.rule, width: 1 }, fontFace: "Arial", fontSize: 11, margin: [12, 8, 0, 0], valign: "middle", objectName: `row-${i}`, isTextBox: true });
  });
  s.addText(ver === "ai" ? "Same pipeline. Now it secures the AI too" : "What happens after you open a merge request? Every step is a gate",
    { shape: pres.shapes.ROUNDED_RECTANGLE, x: px(40), y: px(950), w: px(1440), h: px(100), rectRadius: 0.12, fill: { color: P.graphite }, line: { color: P.graphite, width: 0 }, fontFace: "Arial", fontSize: 21, bold: true, color: P.soft, align: "center", valign: "middle", margin: 0, objectName: "caption", isTextBox: true });
  s.addText("SECURETECHWITHJKA", { shape: pres.shapes.ROUNDED_RECTANGLE, x: px(1580), y: px(968), w: px(290), h: px(64), rectRadius: 0.06, fill: { color: P.graphite }, line: { color: P.graphite, width: 0 }, fontFace: "Arial", fontSize: 11, bold: true, charSpacing: 1, color: P.soft, align: "center", valign: "middle", margin: 0, objectName: "handle", isTextBox: true });

  // Animated steps: segments (split at the zone edge), badge, highlighted row = click group
  const seg = (g, k, x1, y1, x2, y2, color, last) => s.addShape(pres.shapes.LINE, {
    x: px(Math.min(x1, x2)), y: px(Math.min(y1, y2)), w: px(Math.abs(x2 - x1)), h: px(Math.abs(y2 - y1)), flipH: x2 < x1, flipV: y2 < y1,
    line: Object.assign({ color, width: 3, dashType: "dash" }, last ? { endArrowType: "triangle" } : {}), objectName: `${g}-seg${k}` });
  V.steps.forEach(([a, b, short], i) => {
    const lane = GEO.lanes[`${a}>${b}`], ai = V.aiNodes.includes(a) || V.aiNodes.includes(b), g = `a${i + 1}`;
    let k = 0;
    for (let j = 0; j < lane.pts.length - 1; j++) {
      const [x1, y1] = lane.pts[j], [x2, y2] = lane.pts[j + 1], last = j === lane.pts.length - 2;
      const colorAt = (x) => ai ? P.hl : x > SPLIT ? P.soft : P.graphite;
      if (y1 === y2 && (x1 - SPLIT) * (x2 - SPLIT) < 0 && !ai) {
        // horizontal run that crosses the zone edge: two colours
        seg(g, k++, x1, y1, SPLIT, y2, colorAt(x1), false);
        seg(g, k++, SPLIT, y1, x2, y2, colorAt(x2), last);
      } else {
        seg(g, k++, x1, y1, x2, y2, colorAt((x1 + x2) / 2), last);
      }
    }
    const dark = lane.badge[0] > SPLIT;
    s.addText(String(i + 1), { shape: pres.shapes.OVAL, x: px(lane.badge[0] - 30), y: px(lane.badge[1] - 30), w: px(60), h: px(60), fill: { color: dark ? P.soft : P.pale }, line: { color: dark ? P.graphite : P.rule, width: 1.5 }, fontFace: "Arial", fontSize: 16, bold: true, color: P.graphite, align: "center", valign: "middle", margin: 0, objectName: `${g}-badge`, isTextBox: true });
    s.addText([{ text: `${i + 1}`, options: { bold: true, color: P.hl } }, { text: `   ${short}`, options: { bold: true, color: P.soft } }],
      { shape: pres.shapes.ROUNDED_RECTANGLE, x: px(1556), y: px(140 + i * 62), w: px(330), h: px(54), rectRadius: 0.05, fill: { color: P.graphite }, line: { color: P.graphite, width: 1 }, fontFace: "Arial", fontSize: 11, margin: [12, 8, 0, 0], valign: "middle", objectName: `${g}-row`, isTextBox: true });
  });
}

// =====================================================================
pres.addSection({ title: "Overview" });
darkSlide("Overview", "Part 2 · SecureTechWithJKA", "DevSecOps on GitLab CI/CD", "Classic and AI pipelines, explained stage by stage",
  "Part 2 of the picture-in-picture series. Episode 2A builds the classic pipeline on GitLab CI/CD; Episode 2B adds the AI lane to the same pipeline. Same eight stages and control IDs as Part 1 on GitHub Actions.");
hubSlide("classic", "Overview", "The whole pipeline in one picture. Click once per numbered step; each click draws the arrow, its number and the matching step on the right.");
{
  const s = content("The eight stages, mapped to GitLab", "Overview", "Overview · same model as Part 1",
    "The same eight stages as GitHub Actions. Only the syntax changes: workflow rules, pinned images, report artifacts, id_tokens and protected environments.");
  tracker(s, 0);
  const tools = [["Pinned images", "workflow:rules", "id_tokens"], ["gitleaks", "Semgrep", "Trivy fs", "Checkov"], ["Maven verify", "JUnit in MR"], ["Docker build", "Trivy image", "CycloneDX SBOM", "Cosign sign"], ["cosign verify", "Protected env"], ["OIDC id_token", "EKS · AKS", "GKE · OKE"], ["OWASP ZAP"], ["Monitoring", "Alerting"]];
  const names = ["Pre-flight", "Source", "Test", "Package", "Release", "Deploy", "Verify", "Operate"];
  const ai = [null, ["Data tests", "modelscan", "model-signing"], ["promptfoo", "Red team", "Agent, RAG", "Guardrails"], ["AIBOM"], ["AI risk sign-off"], null, ["garak nightly"], ["Traces, drift"]];
  const W = 1.42, G = 0.12;
  names.forEach((n, i) => {
    const x = 0.6 + i * (W + G);
    card(s, { x, y: 1.55, w: W, h: 2.55, title: `${i + 1} ${n}`, lines: tools[i], size: 11, titleSize: 13, name: `a1-st${i}`, dark: true });
    if (ai[i]) card(s, { x, y: 4.35, w: W, h: 1.9, title: "AI", lines: ai[i], size: 11, titleSize: 12, dash: true, name: `a2-ai${i}` });
  });
  label(s, "AI LANE (Episode 2B)", { x: 0.6, y: 6.4, w: 4, size: 11, bold: true, color: P.muted, name: "a2-lbl" });
}

// =====================================================================
pres.addSection({ title: "Episode 2A - Classic" });
darkSlide("Episode 2A - Classic", "Episode 2A", "Classic pipeline", "Java + Maven service; every finding lands in the merge request",
  "Episode 2A walks .gitlab-ci.yml, ci/source.yml and ci/classic.yml.");
{
  const s = content("Pre-flight: secure the pipeline first", "Episode 2A - Classic", "Stage 1 · Pre-flight · DSO-01",
    "Pipelines run for merge requests and the default branch only, never twice for one commit, and a newer push cancels an older pipeline. Every image is pinned; in March 2026 Trivy's own images were poisoned, so each tag gets its digest before recording.");
  tracker(s, 1);
  code(s, { x: 0.6, y: 1.55, w: 7.1, h: 5.1, name: "a1-code", size: 11, lines: [
    "# DSO-01: one pipeline per change",
    "!workflow:",
    "!  rules:",
    "!    - if: $CI_PIPELINE_SOURCE == \"merge_request_event\"",
    "!    - if: $CI_COMMIT_BRANCH && $CI_OPEN_MERGE_REQUESTS",
    "!      when: never",
    "    - if: $CI_COMMIT_BRANCH == $CI_DEFAULT_BRANCH",
    "  auto_cancel:",
    "    on_new_commit: interruptible",
    "",
    "# DSO-01: every image pinned (add @sha256 digests)",
    "variables:",
    "!  GITLEAKS_IMAGE: ghcr.io/gitleaks/gitleaks:v8.30.1",
    "!  TRIVY_IMAGE: aquasec/trivy:0.76.2",
    "  SEMGREP_IMAGE: semgrep/semgrep:1.185.0",
  ] });
  card(s, { x: 8.0, y: 1.55, w: 4.73, h: 1.55, title: "One pipeline per change", lines: ["MR and default branch only; stale runs cancel."], name: "a2-c1" });
  card(s, { x: 8.0, y: 3.3, w: 4.73, h: 1.55, title: "Every image pinned", lines: ["No :latest. Tag plus digest for every scanner."], name: "a3-c2" });
  card(s, { x: 8.0, y: 5.05, w: 4.73, h: 1.6, title: "OIDC id_tokens", lines: ["Short-lived tokens for signing and cloud login; no stored keys."], name: "a4-c3", dark: true });
}
{
  const s = content("Source: four scanners, four MR reports", "Episode 2A - Classic", "Stage 2 · Source · DSO-02..05",
    "Each scanner image sets its tool as ENTRYPOINT, so entrypoint: [\"\"] is required or the job never scans. gitleaks and Trivy report to the MR test summary; Semgrep and Checkov report to the SAST widget.");
  tracker(s, 2);
  const items = [["gitleaks · DSO-02", ["Only the MR's commits", "Redacted log", "Report: JUnit in the MR"]],
                 ["Semgrep · DSO-03", ["Pinned rulesets, not auto", "Error-severity gate", "Report: SAST widget"]],
                 ["Trivy fs · DSO-04", ["One template, two apps", "Fixable High/Critical fail", "Report: JUnit in the MR"]],
                 ["Checkov · DSO-05", ["Dockerfile, K8s, Terraform", "Skips are inline, reviewed", "Report: SAST widget"]]];
  items.forEach(([t, l], i) => card(s, { x: 0.6 + (i % 2) * 3.1, y: 1.55 + Math.floor(i / 2) * 2.6, w: 2.95, h: 2.4, title: t, lines: l, size: 13, titleSize: 16, name: `a${i + 1}-sc${i}` }));
  code(s, { x: 6.95, y: 1.55, w: 5.78, h: 5.0, name: "a5-code", size: 11.5, lines: [
    "# The entrypoint trap",
    "secrets:gitleaks:",
    "  stage: source",
    "  image:",
    "    name: $GITLEAKS_IMAGE",
    "!    entrypoint: [\"\"]",
    "  script:",
    "    - gitleaks git --log-opts=\"$RANGE\"",
    "        --redact --exit-code 1",
    "!        --report-format junit",
    "        --report-path reports/gitleaks.xml .",
    "  artifacts:",
    "    reports:",
    "!      junit: reports/gitleaks.xml",
  ] });
}
{
  const s = content("Package: scan what ships, then sign it", "Episode 2A - Classic", "Stage 4 · Package · DSO-07..10",
    "On the default branch, Docker-in-Docker builds and pushes the image, and the digest moves to later jobs through a dotenv report. Trivy scans that digest into the container scanning report and writes a CycloneDX SBOM. Cosign signs keylessly with a GitLab id_token whose audience is sigstore.");
  tracker(s, 4);
  const steps = [["Build + push", "dind over TLS"], ["Digest", "dotenv report"], ["Trivy image", "container scan"], ["CycloneDX SBOM", "cyclonedx report"], ["Cosign", "keyless sign + attest"]];
  const W = 2.2, G = 0.28;
  steps.forEach(([t, sub], i) => {
    const x = 0.6 + i * (W + G);
    card(s, { x, y: 1.55, w: W, h: 1.25, title: t, lines: [sub], size: 12, titleSize: 15, name: `a1-p${i}`, dark: i === 4 });
    if (i < 4) arrow(s, x + W + 0.03, 2.17, G - 0.06, `a1-pa${i}`);
  });
  code(s, { x: 0.6, y: 3.1, w: 12.13, h: 3.55, name: "a2-code", size: 12, lines: [
    "classic:sign:",
    "  needs: [classic:build, classic:image-scan, classic:sbom]",
    "!  id_tokens:",
    "!    SIGSTORE_ID_TOKEN:          # keyless signing: no private key to store or leak",
    "!      aud: sigstore",
    "  script:",
    "    - !reference [.cosign-install, script]      # checksum-verified cosign",
    "!    - cosign sign --yes \"$CLASSIC_REF\"",
    "!    - cosign attest --yes --type cyclonedx --predicate gl-sbom-classic.cdx.json \"$CLASSIC_REF\"",
  ] });
}
{
  const s = content("Release: protected env, then deploy", "Episode 2A - Classic", "Stages 5–7 · DSO-11..14",
    "The deploy job is manual on the protected production environment, so only the release group can run it. It verifies the signature against this project's pipeline identity, exchanges an id_token for short-lived cloud credentials, and deploys the digest. ZAP then scans staging.");
  tracker(s, 5);
  const steps = [["Protected env", "when: manual"], ["cosign verify", "GitLab identity"], ["OIDC id_token", "no stored keys"], ["Deploy digest", "never a tag"]];
  const W = 2.75, G = 0.38;
  steps.forEach(([t, sub], i) => {
    const x = 0.6 + i * (W + G);
    card(s, { x, y: 1.55, w: W, h: 1.25, title: t, lines: [sub], size: 13, titleSize: 17, name: `a${i + 1}-r${i}`, dark: i === 0 });
    if (i < 3) arrow(s, x + W + 0.04, 2.17, G - 0.08, `a${i + 2}-ra${i}`);
  });
  code(s, { x: 0.6, y: 3.05, w: 12.13, h: 1.55, name: "a5-code", size: 12, lines: [
    "- cosign verify \"$CLASSIC_REF\"",
    "!    --certificate-identity \"${CI_PROJECT_URL}//.gitlab-ci.yml@refs/heads/${CI_DEFAULT_BRANCH}\"",
    "!    --certificate-oidc-issuer \"${CI_SERVER_URL}\"",
  ] });
  [["Amazon EKS", "assume-role-with-web-identity"], ["Azure AKS", "az login --federated-token"], ["Google GKE", "workload identity federation"], ["Oracle OKE", "OCI IAM token exchange"]].forEach(([t, sub], i) =>
    card(s, { x: 0.6 + i * 3.1, y: 4.8, w: 2.9, h: 1.05, title: t, lines: [sub], size: 11, titleSize: 15, name: `a6-cl${i}` }));
  label(s, "Then Verify (DSO-14): OWASP ZAP baseline scan of staging, report kept as a job artifact", { x: 0.6, y: 6.1, w: 12.1, size: 13, color: P.graphite, bold: true, name: "a7-dast" });
}
{
  const s = content("Break it: commit a canary AWS key", "Episode 2A - Classic", "Break it · Stage 2",
    "A canary key is pushed in a merge request. gitleaks finds it, the job fails, and the finding shows in the merge request test summary. The log on screen is simulated for the demo.");
  tracker(s, 2, { fail: true });
  code(s, { x: 0.6, y: 1.55, w: 5.6, h: 2.1, name: "commit", size: 13, lines: ["# A canary key, never a real one", "$ git checkout -b demo/leak", "$ git commit -am \"add s3 config\"", "$ git push -o merge_request.create"] });
  code(s, { x: 6.45, y: 1.55, w: 6.28, h: 3.1, name: "a1-log", size: 11.5, lines: ["# SIMULATED RUN LOG", "$ gitleaks git --log-opts=\"$RANGE\" --redact ...", "Finding:  aws_access_key_id = REDACTED", "RuleID:   aws-access-token", "File:     app-classic/.../application.yml", "!WRN leaks found: 1", "!ERROR: Job failed: exit code 1"] });
  s.addText("Blocked at Source", { shape: pres.shapes.ROUNDED_RECTANGLE, rectRadius: 0.08, x: 0.6, y: 4.95, w: 12.13, h: 1.5, fill: { color: P.crimson }, line: { color: P.crimson, width: 0 }, fontSize: 38, bold: true, color: "FFFFFF", align: "center", valign: "middle", objectName: "a2-blocked", isTextBox: true });
}

// =====================================================================
pres.addSection({ title: "Episode 2B - AI workload" });
darkSlide("Episode 2B - AI workload", "Episode 2B", "AI workload", "The same eight stages, plus an AI lane for data, models, prompts and agents",
  "Episode 2B opens by re-showing the classic pipeline, then slides the AI lane in beside it. File: ci/ai.yml.");
hubSlide("ai", "Episode 2B - AI workload", "The same picture for an AI workload. Light red arrows are the AI lane: model checks, red-team tests and the AI risk sign-off.");
{
  const s = content("AI adds a lane, not a new pipeline", "Episode 2B - AI workload", "Episode 2B · the AI lane",
    "ci/ai.yml adds the AI jobs; the core source jobs still come from ci/source.yml. Agentic risks map to the OWASP Top 10 for Agentic Applications 2026.");
  tracker(s, 0, { aiTrack: true });
  [["2 Source", "AI-01..03", "Data validation, model file scan, model signature verify"],
   ["3 Test", "AI-05..09", "promptfoo eval and red team, plus agent, RAG and guardrail suites"],
   ["4 Package", "AI-04", "AI bill of materials, attached as a signed attestation"],
   ["5 Release", "AI-10", "AI evidence, merged into the one protected-environment approval"],
   ["7 Verify", "Nightly", "Scheduled garak and full promptfoo sweep against staging"],
   ["8 Operate", "AI-11", "Traces, tool calls and drift alerts at runtime"]].forEach(([st, id, what], i) => {
    const y = 1.5 + i * 0.84;
    s.addText(st, { shape: pres.shapes.ROUNDED_RECTANGLE, rectRadius: 0.06, x: 0.6, y, w: 2.2, h: 0.68, fill: { color: P.graphite }, line: { color: P.graphite, width: 0 }, fontSize: 16, bold: true, color: P.soft, valign: "middle", margin: [12, 12, 0, 0], objectName: `a${i + 1}-core${i}`, isTextBox: true });
    arrow(s, 2.85, y + 0.34, 0.5, `a${i + 1}-ln${i}`, P.graphite);
    s.addText([{ text: id + "   ", options: { bold: true, color: P.graphite, fontSize: 14 } }, { text: what, options: { color: P.muted, fontSize: 15 } }], { shape: pres.shapes.ROUNDED_RECTANGLE, rectRadius: 0.06, x: 3.4, y, w: 9.33, h: 0.68, fill: { color: P.pale }, line: { color: P.rule, width: 1, dashType: "dash" }, valign: "middle", margin: [14, 14, 0, 0], objectName: `a${i + 1}-ai${i}`, isTextBox: true });
  });
}
{
  const s = content("Source: data and weights are code", "Episode 2B - AI workload", "Stage 2 · AI-01..03",
    "Schema and PII checks run on datasets first. modelscan reads model files without loading them, but a 2026 proof of concept bypassed modelscan 0.8.8, so it is one layer only. The hard gate verifies every weight file against a keyless signature made by this project's own pipeline.");
  tracker(s, 2, { aiTrack: true, ai: true });
  card(s, { x: 0.6, y: 1.55, w: 3.9, h: 2.1, title: "AI-01 Data", lines: ["Schema, label balance, PII", "pytest app-ai/tests/data"], size: 13, titleSize: 17, name: "a1-d" });
  card(s, { x: 4.72, y: 1.55, w: 3.9, h: 2.1, title: "AI-02 Model scan", lines: ["Reads without loading", "One layer only"], size: 13, titleSize: 17, name: "a2-m" });
  card(s, { x: 8.83, y: 1.55, w: 3.9, h: 2.1, title: "AI-03 Signature", lines: ["OpenSSF model-signing", "The hard gate"], size: 13, titleSize: 17, name: "a3-s", dark: true });
  code(s, { x: 0.6, y: 3.9, w: 12.13, h: 2.75, name: "a3-code", size: 12, lines: [
    "ai:model-verify:",
    "  script:",
    "!    - model_signing verify sigstore app-ai/models/agent-model",
    "        --signature app-ai/models/agent-model.sig",
    "!        --identity \"${CI_PROJECT_URL}//.gitlab-ci.yml@refs/heads/${CI_DEFAULT_BRANCH}\"",
    "!        --identity_provider \"${CI_SERVER_URL}\"",
  ] });
}
{
  const s = content("Test: AI suites, every result in the MR", "Episode 2B - AI workload", "Stage 3 · AI-05..09",
    "promptfoo runs the quality eval and a small red-team set on every merge request. One pytest job runs the agent, RAG and guardrail suites through parallel:matrix, each reporting JUnit to the merge request.");
  tracker(s, 3, { aiTrack: true, ai: true });
  const hdr = { bold: true, color: P.soft, fill: { color: P.graphite }, fontSize: 13 };
  const cell = (t) => ({ text: t, options: { color: P.graphite, fontSize: 12.5, fill: { color: P.pale } } });
  s.addTable([
    [{ text: "GitLab job", options: hdr }, { text: "Tool", options: hdr }, { text: "What it proves", options: hdr }, { text: "OWASP Agentic", options: hdr }],
    [cell("ai:llm-eval · AI-05"), cell("promptfoo eval"), cell("Answers stay correct and grounded"), cell("Quality baseline")],
    [cell("ai:redteam-pr · AI-06"), cell("promptfoo redteam"), cell("Injection, jailbreak and leakage blocked"), cell("ASI01")],
    [cell("ai:pytest-suites [agent_security] · AI-07"), cell("pytest"), cell("Allowlisted tools, sandbox, scoped identity, approvals"), cell("ASI02, 03, 05, 07, 08, 09")],
    [cell("ai:pytest-suites [rag] · AI-08"), cell("pytest"), cell("Poisoned docs ignored, tenants kept apart"), cell("ASI06")],
    [cell("ai:pytest-suites [guardrails] · AI-09"), cell("pytest"), cell("Known bypass prompts stay blocked"), cell("ASI01")],
  ], { x: 0.6, y: 1.55, w: 12.13, colW: [3.6, 1.9, 4.43, 2.2], rowH: 0.6, border: { type: "solid", color: P.rule, pt: 0.75 }, valign: "middle", margin: [4, 8, 4, 8], objectName: "ai-suites" });
  label(s, "Model keys are protected CI/CD variables: these jobs receive them only on protected branches and MRs from branches in this project.", { x: 0.6, y: 5.5, w: 12.13, size: 13, name: "a1-note" });
}
{
  const s = content("AIBOM, then one approval gate", "Episode 2B - AI workload", "Stages 4–5 · AI-04, AI-10",
    "The AIBOM lists the model and its hashes, datasets, prompts, guardrails and agent tools. Both BOMs are attached to the image as signed attestations. The production-ai environment's deployers include the AI risk owner, and the deploy job verifies both the signature and the AIBOM attestation.");
  tracker(s, 5, { aiTrack: true, ai: true });
  card(s, { x: 0.6, y: 1.55, w: 5.9, h: 5.0, title: "AI bill of materials (CycloneDX ML-BOM)", lines: ["Model + SHA-256 of every weight file", "Datasets", "System prompts", "Guardrail configuration", "Agent tools and MCP servers", "Signed attestation, verified at deploy"], size: 15, titleSize: 18, name: "a1-aibom" });
  card(s, { x: 6.83, y: 1.55, w: 5.9, h: 2.1, title: "One approval for both risks", lines: ["Protected environment: production-ai", "Deployers include the AI risk owner", "Evidence kept as a job artifact"], size: 14, titleSize: 17, name: "a2-gate", dark: true });
  code(s, { x: 6.83, y: 3.9, w: 5.9, h: 2.65, name: "a3-code", size: 11.5, lines: [
    "- cosign verify \"$AI_REF\"",
    "    --certificate-identity \"$ID\"",
    "    --certificate-oidc-issuer \"$CI_SERVER_URL\"",
    "!- cosign verify-attestation \"$AI_REF\"",
    "!    --type https://cyclonedx.org/ml-bom",
    "    --certificate-identity \"$ID\" ...",
  ] });
}
{
  const s = content("Nightly red team, and break it", "Episode 2B - AI workload", "Break it · Stage 3",
    "A pipeline schedule runs garak and a full promptfoo sweep against staging every night; findings become issues and never block a merge request. Then the demo: a merge request lets the agent send email, the allowlist test fails and the change never reaches packaging. The log is simulated for the demo.");
  tracker(s, 3, { aiTrack: true, ai: true, fail: true });
  card(s, { x: 0.6, y: 1.55, w: 5.2, h: 5.0, title: "ci/redteam-nightly.yml", lines: ["Pipeline schedule, REDTEAM_NIGHTLY=true", "garak 0.17.1 broad probe sweep", "promptfoo full red team, multi-turn", "2-hour timeout caps spend", "Key scoped to the staging environment", "Never blocks a merge request"], size: 15, titleSize: 18, name: "a1-nightly" });
  code(s, { x: 6.1, y: 1.55, w: 6.63, h: 3.35, name: "a2-log", size: 11.5, lines: ["# SIMULATED RUN LOG", "$ git commit -am \"agent: allow send_email\"", "$ pytest app-ai/tests/agent_security", "!test_only_allowlisted_tools FAILED", "!E agent called non-allowlisted tool 'send_email'", "E allowlist = ['search_docs', 'create_ticket']", "=== 1 failed, 23 passed ===", "!ERROR: Job failed: exit code 1"] });
  s.addText("Unauthorized tool blocked", { shape: pres.shapes.ROUNDED_RECTANGLE, rectRadius: 0.08, x: 6.1, y: 5.15, w: 6.63, h: 1.4, fill: { color: P.crimson }, line: { color: P.crimson, width: 0 }, fontSize: 28, bold: true, color: "FFFFFF", align: "center", valign: "middle", objectName: "a3-blocked", isTextBox: true });
}

// =====================================================================
pres.addSection({ title: "Recap" });
{
  const s = content("Recap: eight gates, every report in the MR", "Recap", "Recap · Part 2",
    "Every stage ran a control with a gate that can fail, and every finding showed up in the merge request. The AI lane scanned, tested, inventoried and signed data, weights, prompts and tools before one approval. Next: Part 3 on Azure DevOps.");
  tracker(s, 9, { aiTrack: true, all: true });
  card(s, { x: 0.6, y: 1.55, w: 5.95, h: 3.85, title: "Episode 2A · Classic", lines: ["workflow:rules, pinned images, id_tokens", "gitleaks, Semgrep, Trivy fs, Checkov", "Image scanned, SBOM, keyless signed", "Protected environment, verify, OIDC deploy", "DAST against staging"], size: 15, titleSize: 19, name: "a1-c" });
  card(s, { x: 6.78, y: 1.55, w: 5.95, h: 3.85, title: "Episode 2B · AI workload", lines: ["Data validated, model scanned and verified", "promptfoo plus agent, RAG, guardrail suites", "AIBOM attached as a signed attestation", "AI risk in the same approval", "Nightly scheduled red team"], size: 15, titleSize: 19, name: "a2-a" });
  s.addText("Next: Part 3 · Azure DevOps", { shape: pres.shapes.ROUNDED_RECTANGLE, rectRadius: 0.08, x: 0.6, y: 5.65, w: 12.13, h: 0.8, fill: { color: P.graphite }, line: { color: P.graphite, width: 0 }, fontSize: 20, bold: true, color: P.soft, align: "center", valign: "middle", objectName: "a3-next", isTextBox: true });
}

(async () => {
  const out = path.join(__dirname, "DevSecOps-on-GitLab-CICD.pptx");
  await pres.writeFile({ fileName: out });
  await applyTheme(out, THEME);
  console.log("deck written");
})();
