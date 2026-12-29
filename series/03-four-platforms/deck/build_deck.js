// Builds DevSecOps-Four-Platforms.pptx from ../comparison/comparison.json.
// Shapes named "aN-..." are animated by add_animations.py (group N fades in on click N).
const pptxgen = require("pptxgenjs");
const path = require("path");
let applyTheme = async () => {};
try { ({ applyTheme } = require(process.env.APPLY_THEME || "./apply_theme.js")); } catch (e) { /* optional */ }

const D = require(path.join(__dirname, "..", "comparison", "comparison.json"));
const PL = D.platforms;

const P = { bg: "E3E4E5", ink: "24262A", crimson: "B5121B", muted: "56595E", rule: "A9ABAF", pale: "EDEEEF", soft: "D5D7DA", mid: "A9ACB0", hl: "F28B82", white: "F4F4F5" };
const THEME = {
  name: "Platinum Graphite", headFontFace: "Arial", bodyFontFace: "Calibri",
  colors: { dk1: P.ink, lt1: "FFFFFF", dk2: P.ink, lt2: P.bg, accent1: P.crimson, accent2: P.hl, accent3: P.muted,
            accent4: P.rule, accent5: P.pale, accent6: P.mid, hlink: P.crimson, folHlink: P.muted },
};

const pres = new pptxgen();
pres.layout = "LAYOUT_WIDE";
pres.title = "Same 8 gates, four engines: DevSecOps on GitHub, GitLab, Azure DevOps and Jenkins";
pres.author = "John Kayode-Abusi";
pres.theme = { headFontFace: THEME.headFontFace, bodyFontFace: THEME.bodyFontFace };

pres.defineSlideMaster({
  title: "CMP_DARK",
  background: { color: P.ink },
  objects: [
    { placeholder: { options: { name: "title", type: "title", x: 0.8, y: 2.55, w: 11.7, h: 1.3, fontSize: 44, bold: true, color: P.soft, align: "left", valign: "top", margin: 0 }, text: "" } },
    { placeholder: { options: { name: "body", type: "body", x: 0.8, y: 3.95, w: 11.7, h: 1.2, fontSize: 20, color: P.mid, align: "left", valign: "top", margin: 0 }, text: "" } },
  ],
});
pres.defineSlideMaster({
  title: "CMP_CONTENT",
  background: { color: P.bg },
  objects: [
    { placeholder: { options: { name: "title", type: "title", x: 0.6, y: 0.62, w: 8.0, h: 0.7, fontSize: 26, bold: true, color: P.ink, align: "left", valign: "middle", margin: 0 }, text: "" } },
    { line: { x: 0.6, y: 6.95, w: 12.13, h: 0, line: { color: P.rule, width: 0.75 } } },
    { text: { text: "SecureTechWithJKA · Same 8 gates, four engines", options: { x: 0.6, y: 7.02, w: 7, h: 0.3, fontSize: 10, color: P.muted, margin: 0 } } },
  ],
  slideNumber: { x: 12.2, y: 7.02, w: 0.53, h: 0.3, fontSize: 10, color: P.muted, align: "right" },
});

const STAGES = ["Pre", "Source", "Test", "Package", "Release", "Deploy", "Verify", "Operate"];
const AI_N = D.ai.stages.map((s) => s.n);

function kicker(s, text, dark = false) {
  s.addText(text.toUpperCase(), { x: dark ? 0.8 : 0.6, y: dark ? 2.1 : 0.32, w: 8, h: 0.3, fontSize: 12, bold: true, charSpacing: 3,
    color: dark ? P.hl : P.crimson, margin: 0, objectName: "kicker", isTextBox: true });
}
// Stage tracker = the picture-in-picture inset motif, top right.
function tracker(s, cur, ai = false) {
  const x0 = 8.75, y0 = 0.36, w = 0.48, g = 0.04;
  STAGES.forEach((st, i) => {
    const n = i + 1, isCur = n === cur, done = cur === 99 || n < cur, off = ai && !AI_N.includes(n);
    s.addText([{ text: String(n), options: { bold: true, fontSize: 10, breakLine: true } }, { text: st, options: { fontSize: 7 } }], {
      shape: pres.shapes.ROUNDED_RECTANGLE, rectRadius: 0.05, x: x0 + i * (w + g), y: y0, w, h: 0.5,
      fill: { color: isCur ? (ai ? P.hl : P.ink) : P.pale },
      line: { color: isCur || done ? P.ink : P.rule, width: isCur ? 1.5 : 0.75, dashType: off ? "dash" : "solid" },
      color: isCur ? (ai ? P.ink : P.soft) : done ? P.ink : off ? P.rule : P.muted,
      align: "center", valign: "middle", margin: 0, objectName: `trk-${n}`, isTextBox: true,
    });
  });
}
function content(title, section, kick, notes) {
  const s = pres.addSlide({ masterName: "CMP_CONTENT", sectionTitle: section });
  kicker(s, kick);
  s.addText(title, { placeholder: "title" });
  if (notes) s.addNotes(notes);
  return s;
}
function dark(section, kick, title, sub, notes) {
  const s = pres.addSlide({ masterName: "CMP_DARK", sectionTitle: section });
  kicker(s, kick, true);
  s.addText(title, { placeholder: "title" });
  s.addText(sub, { placeholder: "body" });
  if (notes) s.addNotes(notes);
  return s;
}
function sameBar(s, ids, text, name = "a1-same") {
  s.addText([{ text: "SAME ON ALL FOUR   ", options: { fontSize: 10, bold: true, charSpacing: 2, color: P.mid } },
             { text: ids + "   ", options: { fontSize: 14, bold: true, color: P.hl } },
             { text, options: { fontSize: 14, bold: true, color: P.soft } }],
    { shape: pres.shapes.ROUNDED_RECTANGLE, rectRadius: 0.08, x: 0.6, y: 1.45, w: 12.13, h: 0.55, fill: { color: P.ink }, line: { color: P.ink, width: 0 },
      valign: "middle", margin: [16, 16, 0, 0], objectName: name, isTextBox: true });
}
// One column per platform: name, how-lines, and the "only here" callout.
function platformColumns(s, stage, startGroup) {
  const W = 2.88, G = 0.2, y = 2.2;
  PL.forEach((p, i) => {
    const c = stage.p[p.id], x = 0.6 + i * (W + G), g = `a${startGroup + i}`;
    const runs = [{ text: p.name, options: { bold: true, fontSize: 16, color: P.ink, breakLine: true } }];
    c.how.forEach((h, j) => runs.push({ text: h, options: { fontSize: 12, color: P.muted, breakLine: j < c.how.length - 1, paraSpaceBefore: j === 0 ? 8 : 4 } }));
    s.addText(runs, { shape: pres.shapes.ROUNDED_RECTANGLE, rectRadius: 0.08, x, y, w: W, h: 2.25, fill: { color: P.pale }, line: { color: P.rule, width: 1 },
      valign: "top", margin: [12, 12, 10, 10], objectName: `${g}-how-${p.id}`, isTextBox: true });
    const lbl = [{ text: `ONLY ON ${p.short.toUpperCase()}`, options: { fontSize: 9.5, bold: true, charSpacing: 2, color: P.hl } }];
    if (c.tier) lbl.push({ text: `   ${c.tier}`, options: { fontSize: 9.5, bold: true, color: P.mid } });
    lbl[lbl.length - 1].options.breakLine = true;
    lbl.push({ text: c.only, options: { fontSize: 13, bold: true, color: P.soft, paraSpaceBefore: 6 } });
    s.addText(lbl, { shape: pres.shapes.ROUNDED_RECTANGLE, rectRadius: 0.08, x, y: y + 2.4, w: W, h: 2.1, fill: { color: P.ink }, line: { color: P.ink, width: 0 },
      valign: "top", margin: [14, 12, 10, 12], objectName: `${g}-only-${p.id}`, isTextBox: true });
  });
}
function stageSlide(stage, section, ai) {
  const lane = ai ? "AI lane" : "Classic";
  const notes = `${stage.caption}\n\n` + PL.map((p) => `${p.name}: ${stage.p[p.id].only}${stage.p[p.id].tier ? ` (${stage.p[p.id].tier})` : ""}`).join("\n");
  const s = content(`Stage ${stage.n} · ${stage.name}`, section, `${lane} · ${stage.controls}`, notes);
  tracker(s, stage.n, ai);
  sameBar(s, stage.controls, ai ? D.ai.same : stage.same);
  platformColumns(s, stage, 2);
}

// =====================================================================
pres.addSection({ title: "Overview" });
dark("Overview", "SecureTechWithJKA · four-platform comparison", D.title, D.subtitle + " · classic and AI pipelines",
  "One DevSecOps model on four engines. The stages, control IDs and scanners stay the same, so what each platform does differently stands out.");
{
  const s = content("Who controls the pipeline?", "Overview", "Overview · the one-line difference",
    "GitHub: the workflow author, inside org policy. GitLab: the project, plus security policies it cannot remove. Azure DevOps: the security team's template, enforced by checks on resources. Jenkins: you, for everything.");
  tracker(s, 0);
  const take = {
    gh: "Workflow author, inside org rulesets. Strongest built-in supply chain: SHA pinning policy, keyless signing, attestations.",
    gl: "Project plus a security policy project developers cannot edit (Ultimate): enforced jobs and approvals.",
    ado: "Security team's extends template; gates live on environments and service connections, outside the YAML.",
    jk: "You: controller, plugins, library, identity provider and signer. Full control, full responsibility.",
  };
  PL.forEach((p, i) => {
    const y = 1.5 + i * 1.32;
    s.addText(p.name, { shape: pres.shapes.ROUNDED_RECTANGLE, rectRadius: 0.06, x: 0.6, y, w: 2.9, h: 1.12, fill: { color: P.ink }, line: { color: P.ink, width: 0 },
      fontSize: 18, bold: true, color: P.soft, valign: "middle", margin: [14, 10, 0, 0], objectName: `a${i + 1}-n${i}`, isTextBox: true });
    s.addText([{ text: p.model, options: { fontSize: 12, color: P.muted, breakLine: true } }, { text: take[p.id], options: { fontSize: 15, bold: true, color: P.ink, paraSpaceBefore: 4 } }],
      { shape: pres.shapes.ROUNDED_RECTANGLE, rectRadius: 0.06, x: 3.7, y, w: 9.03, h: 1.12, fill: { color: P.pale }, line: { color: P.rule, width: 1 },
        valign: "middle", margin: [16, 14, 0, 0], objectName: `a${i + 1}-t${i}`, isTextBox: true });
  });
}
{
  const s = content("Platform-only features at a glance", "Overview", "Overview · the matrix",
    "One row per stage; each cell is the thing only that platform does at that stage. The stage slides that follow walk through each row.");
  tracker(s, 99);
  const hdr = { bold: true, color: P.soft, fill: { color: P.ink }, fontSize: 11 };
  const rows = [[{ text: "Stage", options: hdr }, ...PL.map((p) => ({ text: p.short, options: hdr }))]];
  D.stages.forEach((st) => rows.push([{ text: `${st.n} ${st.name}`, options: { bold: true, color: P.ink, fontSize: 10, fill: { color: P.pale } } },
    ...PL.map((p) => ({ text: st.p[p.id].only, options: { color: P.ink, fontSize: 8.5, fill: { color: "FFFFFF" } } }))]));
  s.addTable(rows, { x: 0.6, y: 1.45, w: 12.13, colW: [1.33, 2.7, 2.7, 2.7, 2.7], rowH: 0.56, border: { type: "solid", color: P.rule, pt: 0.75 },
    valign: "middle", margin: [3, 6, 3, 6], objectName: "matrix" });
}

// =====================================================================
pres.addSection({ title: "Classic" });
dark("Classic", "Classic pipeline", "Eight stages, four engines", "Java + Maven service · gitleaks · Semgrep · Trivy · Checkov · SBOM · signed digest · one approval",
  "Each stage slide: the bar says what is the same on all four; each column shows how one platform does it and what only it can do.");
D.stages.forEach((st) => stageSlide(st, "Classic", false));
{
  const s = content("Signing: why the four platforms split", "Classic", "Stage 4 deep dive · DSO-10..11",
    "Keyless signing needs a public signer that trusts the CI system's tokens. Public Sigstore trusts GitHub Actions and GitLab.com; Azure DevOps and self-hosted Jenkins are not on its list, so they sign with a managed key.");
  tracker(s, 4);
  const hdr = { bold: true, color: P.soft, fill: { color: P.ink }, fontSize: 12 };
  const c = (t, b = false) => ({ text: t, options: { color: P.ink, fontSize: 11, bold: b, fill: { color: b ? P.pale : "FFFFFF" } } });
  s.addTable([
    [{ text: "Platform", options: hdr }, { text: "Image signing", options: hdr }, { text: "Model signing", options: hdr }, { text: "Verify at deploy", options: hdr }],
    [c("GitHub Actions", true), c("Keyless Cosign + attest-build-provenance"), c("model_signing sigstore, identity = workflow"), c("cosign verify + gh attestation verify")],
    [c("GitLab CI/CD", true), c("Keyless Cosign with id_tokens (GitLab.com; self-managed needs own Sigstore)"), c("model_signing sigstore"), c("cosign verify, project + branch identity")],
    [c("Azure DevOps", true), c("Notation@0, key in Azure Key Vault; BOMs attached with ORAS"), c("model_signing key, public key from Key Vault"), c("Notation@0 verify + trustpolicy.json")],
    [c("Jenkins", true), c("Cosign with a cloud KMS key (awskms, azurekms, gcpkms, hashivault)"), c("model_signing key, public key in shared library"), c("cosign verify --key <kms uri>")],
  ], { x: 0.6, y: 1.5, w: 12.13, colW: [1.9, 4.0, 3.2, 3.03], rowH: 0.78, border: { type: "solid", color: P.rule, pt: 0.75 }, valign: "middle", margin: [4, 8, 4, 8], objectName: "signing" });
  s.addText("Public Sigstore trusts a fixed list of identity providers. OCI has no Cosign KMS URI: use Vault transit or another cloud's KMS.",
    { x: 0.6, y: 5.9, w: 12.13, h: 0.6, fontSize: 13, bold: true, color: P.ink, margin: 0, objectName: "a1-note", isTextBox: true });
}
{
  const s = content("Cloud login without stored keys", "Classic", "Stage 6 deep dive · DSO-13 · all four clouds",
    "Every cell is a short-lived credential from an OIDC token. The difference is who issues the token and what its subject names.");
  tracker(s, 6);
  const hdr = { bold: true, color: P.soft, fill: { color: P.ink }, fontSize: 12 };
  const c = (t, b = false) => ({ text: t, options: { color: P.ink, fontSize: 10.5, bold: b, fill: { color: b ? P.pale : "FFFFFF" } } });
  s.addTable([
    [{ text: "Platform", options: hdr }, { text: "AWS · EKS", options: hdr }, { text: "Azure · AKS", options: hdr }, { text: "GCP · GKE", options: hdr }, { text: "OCI · OKE", options: hdr }],
    [c("GitHub Actions", true), c("configure-aws-credentials; trust repo:…:environment:production"), c("azure/login federated credential"), c("google-github-actions/auth + WIF"), c("OCI IAM token exchange")],
    [c("GitLab CI/CD", true), c("id_tokens → assume-role-with-web-identity"), c("az login --federated-token"), c("WIF provider on the GitLab issuer"), c("OCI IAM token exchange")],
    [c("Azure DevOps", true), c("AWS Toolkit 1.15+ connection with use OIDC"), c("Workload identity federation connection"), c("idToken from AzureCLI@2 → WIF"), c("idToken → OCI IAM token exchange")],
    [c("Jenkins", true), c("OIDC Provider plugin: token file + AWS_ROLE_ARN"), c("az login --federated-token"), c("external_account credential file"), c("OCI IAM token exchange")],
  ], { x: 0.6, y: 1.5, w: 12.13, colW: [1.9, 2.75, 2.5, 2.5, 2.48], rowH: 0.82, border: { type: "solid", color: P.rule, pt: 0.75 }, valign: "middle", margin: [4, 8, 4, 8], objectName: "clouds" });
}

// =====================================================================
pres.addSection({ title: "AI lane" });
dark("AI lane", "AI workload lane", "Same AI checks, four engines", D.ai.same,
  "Same AI controls everywhere. What changes: identity for signing, where the model runs during tests, and where the evidence lives.");
D.ai.stages.forEach((st) => stageSlide(st, "AI lane", true));

// =====================================================================
pres.addSection({ title: "Break it" });
{
  const s = content("Break it: the platform-only twist", "Break it", "Break it · one demo per platform",
    "Same two demos everywhere first: a canary AWS key and an unauthorized agent tool. Then one twist per platform that only works because of that platform's own control.");
  tracker(s, 99);
  const tw = {
    gh: ["Change one action from a SHA to a tag (@v4)", "The org SHA-pinning policy fails the run before any step executes"],
    gl: ["Delete the gitleaks job from .gitlab-ci.yml", "policy:gitleaks still runs: the pipeline execution policy injects it"],
    ado: ["Remove extends: from the pipeline", "The Required template check stops the deploy stage"],
    jk: ["Request @Library('devsecops-lib@main')", "Refused: version override is off in JCasC"],
  };
  const W = 2.88, G = 0.2;
  PL.forEach((p, i) => {
    const x = 0.6 + i * (W + G);
    s.addText([{ text: p.name, options: { bold: true, fontSize: 16, color: P.ink, breakLine: true } }, { text: tw[p.id][0], options: { fontSize: 13, color: P.muted, paraSpaceBefore: 8 } }],
      { shape: pres.shapes.ROUNDED_RECTANGLE, rectRadius: 0.08, x, y: 1.5, w: W, h: 2.3, fill: { color: P.pale }, line: { color: P.rule, width: 1 }, valign: "top", margin: [12, 12, 10, 10], objectName: `a${i + 1}-try-${p.id}`, isTextBox: true });
    s.addText([{ text: "RESULT", options: { fontSize: 9.5, bold: true, charSpacing: 2, color: P.hl, breakLine: true } }, { text: tw[p.id][1], options: { fontSize: 14, bold: true, color: P.soft, paraSpaceBefore: 6 } }],
      { shape: pres.shapes.ROUNDED_RECTANGLE, rectRadius: 0.08, x, y: 4.0, w: W, h: 2.5, fill: { color: P.ink }, line: { color: P.ink, width: 0 }, valign: "top", margin: [14, 12, 10, 12], objectName: `a${i + 1}-res-${p.id}`, isTextBox: true });
  });
}

// =====================================================================
pres.addSection({ title: "Recap" });
dark("Recap", "Recap", "Pick the engine your teams already run", "The controls do not change. Who enforces them does. Next: cloud-native pipelines on AWS, Azure, GCP and OCI.",
  "Recap: same eight gates and AI checks on all four. GitHub leads on built-in supply chain; GitLab on central policy; Azure DevOps on resource checks outside the YAML; Jenkins on control and air-gapped AI testing, at the cost of owning everything.");

(async () => {
  const out = path.join(__dirname, "DevSecOps-Four-Platforms.pptx");
  await pres.writeFile({ fileName: out });
  await applyTheme(out, THEME);
  console.log("deck written");
})();
