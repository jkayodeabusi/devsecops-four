"""One spec drives the code walkthrough AND the deck's code panels.

Each entry points at a range of a REAL pipeline file (first line containing
`start` to the next line containing `end`) and lists substrings whose lines are
highlighted as platform-only. Nothing on screen is retyped by hand.
"""
import pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent

FILES = {
    "gh-classic": "github/.github/workflows/devsecops-classic.yml",
    "gh-ai": "github/.github/workflows/devsecops-ai.yml",
    "gh-nightly": "github/.github/workflows/ai-redteam-nightly.yml",
    "gh-dependabot": "github/.github/dependabot.yml",
    "gl-root": "gitlab/.gitlab-ci.yml",
    "gl-source": "gitlab/ci/source.yml",
    "gl-classic": "gitlab/ci/classic.yml",
    "gl-ai": "gitlab/ci/ai.yml",
    "gl-native": "gitlab/ci/gitlab-native.yml",
    "gl-nightly": "gitlab/ci/redteam-nightly.yml",
    "gl-policy": "gitlab/policies/.gitlab/security-policies/policy.yml",
    "ado-template": "azure-devops/templates/secure-pipeline.yml",
    "ado-classic": "azure-devops/azure-pipelines-classic.yml",
    "ado-nightly": "azure-devops/azure-pipelines-redteam-nightly.yml",
    "jk-classic": "jenkins/Jenkinsfile.classic",
    "jk-ai": "jenkins/Jenkinsfile.ai",
    "jk-nightly": "jenkins/Jenkinsfile.redteam-nightly",
    "jk-secrets": "jenkins/shared-library/vars/dsoSecrets.groovy",
    "jk-cloud": "jenkins/shared-library/vars/dsoCloud.groovy",
    "jk-plugins": "jenkins/plugins.txt",
}

PLAT = {"gh": "GitHub Actions", "gl": "GitLab CI/CD", "ado": "Azure DevOps", "jk": "Jenkins"}

# (lane, stage, platform, file, start, end, highlight substrings, title, narration)
SPEC = [
    # ------------------------------ CLASSIC ------------------------------
    ("classic", 1, "gh", "gh-classic", "# DSO-01: the default token", "cancel-in-progress: true", ["contents: read", "cancel-in-progress"],
     "Least-privilege token, one run per branch",
     "The default token only reads the repo; each job asks for exactly what it needs. Every action is pinned to a full SHA, and an org policy can refuse unpinned actions."),
    ("classic", 1, "gl", "gl-policy", "pipeline_execution_policy:", "ref: v1.0.0", ["pipeline_config_strategy: inject_policy", "ref: v1.0.0"],
     "A policy injects jobs developers cannot delete",
     "This lives in a separate security policy project. Every pipeline in scope runs the enforced jobs, whatever the project's .gitlab-ci.yml says."),
    ("classic", 1, "ado", "ado-classic", "resources:", "template: templates/secure-pipeline.yml@templates", ["ref: refs/tags/v1.0.0", "extends:", "template: templates/secure-pipeline.yml"],
     "The pipeline only extends the security template",
     "No stages of its own. It extends the security team's template by tag, and a Required template check rejects any run that stops doing so."),
    ("classic", 1, "jk", "jk-classic", "@Library('devsecops-lib@v1.4.0') _", "timestamps()", ["@Library", "disableConcurrentBuilds"],
     "Shared library pinned to a release tag",
     "Security steps come from the security team's library, pinned to a tag; JCasC refuses version overrides. A newer build aborts the older one."),

    ("classic", 2, "gh", "gh-classic", "- name: Block new High/Critical vulnerabilities", "comment-summary-in-pr", ["dependency-review-action", "fail-on-severity"],
     "Block a vulnerable dependency in the PR diff",
     "dependency-review-action compares the PR's dependencies with the base branch and fails on a newly introduced vulnerable one."),
    ("classic", 2, "gl", "gl-policy", "      - type: scan_finding", "group_approvers: [security/appsec-reviewers]", ["severity_levels", "newly_detected", "require_approval"],
     "New Critical or High finding? Security must approve",
     "A merge request approval policy blocks the merge until an AppSec reviewer approves any newly detected Critical or High finding."),
    ("classic", 2, "ado", "ado-template", "- task: AdvancedSecurity-Dependency-Scanning@1", "SarifsInputDirectory: $(SARIF_DIR)", ["AdvancedSecurity-Dependency-Scanning@1", "AdvancedSecurity-Publish@1"],
     "GitHub's scanning engine inside Azure Repos",
     "Advanced Security runs dependency scanning, and the publish task pulls every tool's SARIF into the same Advanced Security alerts and PR annotations."),
    ("classic", 2, "jk", "jk-classic", "                    post {", "tools: [sarif(", ["recordIssues", "sarif(pattern"],
     "Warnings NG assembles the findings view",
     "Jenkins has no built-in scanner or findings page. The scanners' exit codes gate the build; Warnings NG renders their SARIF as one report."),

    ("classic", 3, "gh", "gh-classic", "  test:", "surefire-reports", ["surefire-reports"],
     "Tests, then required checks in a ruleset",
     "Maven verify runs the tests; a ruleset makes this check required on every repository in the org."),
    ("classic", 3, "gl", "gl-classic", "classic:test:", "junit:", ["junit:"],
     "JUnit in the MR, merge trains on top",
     "Test results show in the merge request. Merge trains then test each MR against the changes queued ahead of it."),
    ("classic", 3, "ado", "ado-template", "- ${{ each step in parameters.buildSteps }}:", "${{ pair.key }}: ${{ pair.value }}", ["Inline scripts are not allowed"],
     "The template filters the app's build steps",
     "At compile time the template refuses inline scripts in buildSteps, so an app cannot smuggle an unreviewed command into the secure pipeline."),
    ("classic", 3, "jk", "jk-classic", "stage('Test') {", "junit testResults", ["junit testResults"],
     "junit step, superseded builds aborted",
     "The junit step records results; disableConcurrentBuilds(abortPrevious) and milestone stop older builds from overtaking newer ones."),

    ("classic", 4, "gh", "gh-classic", "- name: DSO-10 Build provenance", "push-to-registry: true", ["attest-build-provenance"],
     "Keyless signing plus built-in attestations",
     "After keyless Cosign, one action writes SLSA build provenance as a GitHub artifact attestation, verifiable with gh attestation verify."),
    ("classic", 4, "gl", "gl-classic", "classic:sign:", "cosign attest", ["SIGSTORE_ID_TOKEN", "aud: sigstore"],
     "Keyless with an id_token (GitLab.com)",
     "The job requests an id_token for Sigstore and signs keylessly. Public Sigstore trusts GitLab.com only; self-managed needs its own Sigstore."),
    ("classic", 4, "ado", "ado-template", "displayName: DSO-10 Sign the image", "keyid: $(NOTATION_KEY_ID)", ["plugin: azureKeyVault", "keyid"],
     "Notation with the key in Azure Key Vault",
     "Public Sigstore does not accept Azure DevOps tokens, so the image is signed with Notation; the private key never leaves Key Vault."),
    ("classic", 4, "jk", "jk-classic", "container('cosign') {", "dsoSign.sign(", ["dsoSign.sign", "KMS key"],
     "Cosign with a cloud KMS key",
     "Jenkins can mint OIDC tokens, but no public signer trusts them. Cosign asks the cloud KMS to sign; Jenkins never holds the key."),

    ("classic", 5, "gh", "gh-classic", "  deploy:", "packages: read", ["environment: production"],
     "Environment with required reviewers",
     "The job pauses on the production environment until a required reviewer approves. Custom protection rules can add an external app's verdict."),
    ("classic", 5, "gl", "gl-classic", "classic:deploy:", "deployment_tier: production", ["when: manual", "resource_group", "name: production"],
     "Manual job on a protected environment",
     "Only allowed deployers can run it; resource_group allows one deployment at a time. Deploy freezes can block whole windows."),
    ("classic", 5, "ado", "ado-template", "#  STAGES 5 + 6 - RELEASE GATE and DEPLOY", "REST API / Query Azure Monitor alerts", ["the gate is NOT in this YAML", "Required template"],
     "The gate is not in the YAML",
     "Approvals, branch control, required template, exclusive lock and health checks are set on the environment. Pipeline authors cannot edit them."),
    ("classic", 5, "jk", "jk-classic", "stage('Release gate') {", "milestone(ordinal", ["submitter 'release-approvers'", "milestone"],
     "input step, guarded by folder RBAC",
     "The approval is pipeline code. Folder permissions decide who can submit it; milestone stops an older build from deploying after a newer one."),

    ("classic", 6, "gh", "gh-classic", "- name: DSO-13 Log in to the cloud with OIDC", "OCI   ->", ["role-to-assume", "workload_identity_provider"],
     "One OIDC token, every cloud",
     "id-token: write gives the job a token whose subject can name the environment, e.g. repo:org/app:environment:production."),
    ("classic", 6, "gl", "gl-native", "# DSO-13 alternative - deploy through the GitLab agent", "resource_group: production", ["agent", "ci_access"],
     "Agent for Kubernetes: CI holds no cluster key",
     "The agent runs in the cluster and pulls changes from GitLab, so the deploy job never holds cluster credentials. The default path uses a per-job id_token instead."),
    ("classic", 6, "ado", "ado-template", "displayName: DSO-13 Deploy with workload identity", "addSpnToEnvironment: true", ["azureSubscription: azure-wif-prod", "addSpnToEnvironment"],
     "The service connection is the identity",
     "Workload identity federation lives on the service connection, so its checks protect every pipeline that uses it. idToken reaches the other clouds."),
    ("classic", 6, "jk", "jk-cloud", "case 'aws':", "break", ["AWS_WEB_IDENTITY_TOKEN_FILE", "AWS_ROLE_ARN"],
     "Jenkins is the identity provider",
     "The OIDC Provider plugin mints a token signed by this controller; you publish the issuer and design the claims each cloud trusts."),

    ("classic", 7, "gh", "gh-classic", "  dast:", "zap-baseline.py", ["zap-baseline.py"],
     "ZAP baseline, SARIF into one Security tab",
     "The same ZAP baseline everywhere. On GitHub, every tool's SARIF lands in one Security tab."),
    ("classic", 7, "gl", "gl-classic", "classic:dast:", "exit ${rc:-0}", ["zap-baseline.py"],
     "ZAP, or GitLab's built-in DAST",
     "This runs ZAP; on Ultimate, the DAST and API fuzzing templates are built in."),
    ("classic", 7, "ado", "ado-template", "- job: dast", "-J zap-report.json", ["zap-baseline.py"],
     "ZAP, then health checks on the next stage",
     "ZAP runs here; a Query Azure Monitor alerts check on the next environment makes promotion wait for live health."),
    ("classic", 7, "jk", "jk-classic", "stage('DAST') {", "zap-baseline.py", ["zap-baseline.py"],
     "ZAP stage in its own pod",
     "Any Jenkins job can trigger any other, so verification can span teams' pipelines."),

    ("classic", 8, "gh", "gh-dependabot", "version: 2", "interval: weekly", ["package-ecosystem: github-actions"],
     "Dependabot keeps pins and dependencies current",
     "Dependabot opens the fix pull request, moving each pinned SHA and its version comment together."),
    ("classic", 8, "gl", "gl-policy", "scan_execution_policy:", "cadence:", ["type: schedule", "cadence"],
     "Scheduled scans for every project",
     "A scan execution policy schedules GitLab's scanners across the group; findings land in one Vulnerability Report."),
    ("classic", 8, "ado", "ado-template", "# Defender for Cloud (DevOps security)", "condition: always()", ["CodeAnalysisLogs"],
     "SARIF for Defender for Cloud",
     "Publishing SARIF as CodeAnalysisLogs lets Defender for Cloud map code findings to the running cloud resources."),
    ("classic", 8, "jk", "jk-plugins", "warnings-ng", "prometheus", ["audit-trail", "prometheus"],
     "You run the operations side too",
     "Audit trail and metrics are plugins you install and keep patched; send findings to DefectDojo or your SIEM for triage."),

    # -------------------------------- AI ---------------------------------
    ("ai", 2, "gh", "gh-ai", "model_signing verify sigstore", "--identity_provider", ["sigstore", "--identity"],
     "Keyless model signature tied to the workflow",
     "The weights must be signed by this repository's workflow on main; modelscan is one layer, this is the gate."),
    ("ai", 2, "gl", "gl-ai", "ai:model-verify:", "--identity_provider", ["sigstore", "--identity"],
     "Model signature verified against this project",
     "Same OpenSSF model-signing check with GitLab's identity; the Model Registry then records the version."),
    ("ai", 2, "ado", "ado-template", "displayName: AI-03 Verify the model signature", "--public_key model-signing.pub", ["az keyvault key download", "verify key"],
     "Model verified with a Key Vault public key",
     "No public keyless option here: the training pipeline signs with a Key Vault key, and this job verifies with its public half."),
    ("ai", 2, "jk", "jk-ai", "stage('AI-03 Model signature') {", "fingerprint \"", ["libraryResource", "fingerprint"],
     "Trusted key from the library, weights fingerprinted",
     "The public key ships in the security team's library, not the app repo. Fingerprints show every build that used these exact weights."),

    ("ai", 3, "gh", "gh-ai", "# GITHUB-ONLY: models: read", "GITHUB_MODELS_TOKEN: ${{ github.token }}", ["models: read", "GITHUB_MODELS_TOKEN"],
     "Evals on GitHub Models, no API key",
     "models: read lets the job token call GitHub Models, so the eval and PR red team need no stored key."),
    ("ai", 3, "gl", "gl-ai", ".model-key:", "name: test-model-api-key", ["gitlab_secrets_manager"],
     "Model key from Secrets Manager",
     "Only jobs that declare the secret receive it, within its environment and branch scope, and every read is audited."),
    ("ai", 3, "ado", "ado-template", "- job: foundry_redteam", "--output reports/foundry-redteam.json", ["azure-wif-foundry", "foundry_redteam.py", "--max-asr"],
     "Foundry AI Red Teaming Agent",
     "PyRIT-based red teaming through workload identity; the job fails when the attack success rate exceeds the limit."),
    ("ai", 3, "jk", "jk-ai", "stage('Serve model') {", "ollama list", ["ollama create"],
     "The model runs inside the build pod",
     "A GPU sidecar serves the model on localhost, so red-team prompts and outputs never leave the network."),

    ("ai", 4, "gh", "gh-ai", "- name: AI-04 AIBOM as a GitHub attestation", "push-to-registry: true", ["actions/attest", "predicate-type"],
     "AIBOM as a GitHub attestation",
     "The AIBOM becomes an attestation with its own predicate type, queryable later with gh attestation verify."),
    ("ai", 4, "gl", "gl-native", "ai:register-model:", "--aibom aibom.cdx.json", ["MLFLOW_TRACKING_URI", "register_model.py"],
     "Signed model version in the Model Registry",
     "The model version, its weight hashes, the image digest and the pipeline are linked in GitLab's Model Registry."),
    ("ai", 4, "ado", "ado-template", "attach() {", "BOM_REFS", ["oras attach", "BOM_REFS"],
     "AIBOM attached as an OCI referrer, then signed",
     "ORAS attaches the SBOM and AIBOM to the image in ACR; Notation then signs each attachment with the Key Vault key."),
    ("ai", 4, "jk", "jk-ai", "dsoSign.sign(env.IMAGE_REF", "aibom.cdx.json'])", ["ml-bom"],
     "AIBOM attested with the KMS key",
     "Cosign attaches the AIBOM as a signed attestation; archiveArtifacts and fingerprint keep the evidence on the build page."),

    ("ai", 5, "gh", "gh-ai", "- name: AI-10 Governance evidence", "GITHUB_STEP_SUMMARY", ["GITHUB_STEP_SUMMARY", "AIBOM attached"],
     "Evidence on the run page before approval",
     "The production-ai reviewers, including the AI risk owner, see this summary before they approve."),
    ("ai", 5, "gl", "gl-ai", "ai:deploy:", "aud: https://gitlab.com", ["name: production-ai", "when: manual"],
     "Protected production-ai environment",
     "Approval rules can require both the release group and the AI risk group (Premium)."),
    ("ai", 5, "ado", "ado-template", "echo \"## AI release evidence (AI-10)\"", "uploadsummary", ["uploadsummary"],
     "Evidence on the run summary",
     "Approvals on production-ai include the AI risk owner; an Invoke REST API check can query the AI risk register first."),
    ("ai", 5, "jk", "jk-ai", "stage('Release gate') {", "AI_RISK_TICKET", ["ai-risk-owners", "AI_RISK_TICKET"],
     "Both groups can be required to submit",
     "The input step shows the evidence and records the AI risk ticket; approval and evidence live on one build page."),

    ("ai", 7, "gh", "gh-nightly", "  schedule:", "cron:", ["cron"],
     "Scheduled workflow, default branch only",
     "Scheduled workflows always run from the default branch; findings become issues and never block a PR."),
    ("ai", 7, "gl", "gl-nightly", "# GITLAB-ONLY: staging key", "name: staging-model-api-key", ["gitlab_secrets_manager"],
     "Staging key scoped to the nightly jobs",
     "The staging key exists only for the staging environment; a scan execution policy can schedule scans group-wide."),
    ("ai", 7, "ado", "ado-nightly", "schedules:", "always: true", ["always: true"],
     "Schedule in YAML, scan history in Foundry",
     "always: true runs even with no code change, because models drift; Foundry keeps the scorecard history."),
    ("ai", 7, "jk", "jk-nightly", "triggers {", "cron('H 6 * * *')", ["cron('H 6 * * *')"],
     "Night runs on your own GPU nodes",
     "H spreads the start minute; the sweep uses GPU capacity that is idle overnight."),
]

# Break it: one canary-key demo per platform (code range + platform-flavoured log).
BREAK = [
    ("gh", "gh-classic", "# On a PR: scan base..head", "--report-format sarif", ["gitleaks git"],
     ["$ gitleaks git --log-opts=\"$RANGE\" --redact --exit-code 1 ...", "Finding:  aws_access_key_id = REDACTED", "RuleID:   aws-access-token",
      "WRN leaks found: 1", "Error: Process completed with exit code 1."]),
    ("gl", "gl-source", "# --redact keeps the secret", "--report-format junit", ["gitleaks git"],
     ["$ gitleaks git --log-opts=\"$RANGE\" --redact --exit-code 1 ...", "Finding:  aws_access_key_id = REDACTED", "RuleID:   aws-access-token",
      "WRN leaks found: 1", "ERROR: Job failed: exit code 1"]),
    ("ado", "ado-template", "# PR builds (from a branch policy)", "--report-format sarif --report-path /out/gitleaks.sarif", ["git --log-opts"],
     ["docker run ... gitleaks git --log-opts=\"$RANGE\" --redact --exit-code 1 ...", "Finding:  aws_access_key_id = REDACTED", "RuleID:   aws-access-token",
      "WRN leaks found: 1", "##[error]Bash exited with code '1'."]),
    ("jk", "jk-secrets", "gitleaks git --log-opts", "--report-format sarif", ["gitleaks git"],
     ["+ gitleaks git --log-opts='origin/main..HEAD' --redact --exit-code 1 ...", "Finding:  aws_access_key_id = REDACTED", "RuleID:   aws-access-token",
      "WRN leaks found: 1", "ERROR: script returned exit code 1", "Finished: FAILURE"]),
]


def load():
    return {k: (ROOT / v).read_text().splitlines() for k, v in FILES.items()}


def rng(code, file, start, end):
    lines = code[file]
    s = next(i for i, l in enumerate(lines) if start in l)
    e = next(i for i in range(s, len(lines)) if end in lines[i])
    return s, e
