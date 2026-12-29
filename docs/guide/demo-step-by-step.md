# Demo project: step by step

## What you get

The demo is one repository, `devsecops-demo.zip`, that runs the same secure pipeline on all four platforms. Push it to GitHub, GitLab, Azure Repos or a Git server behind Jenkins, and that platform picks up its own pipeline file. Everything else is shared.

```text
devsecops-demo/
├── app-classic/              the Order Tracking API (Java 21), tests, Dockerfile
├── deploy/k8s/               hardened Kubernetes manifests
├── scripts/
│   ├── ci-jwt.sh             the only platform-specific deploy piece: get the OIDC token
│   ├── cloud-login.sh        swap the token for AWS / Azure / GCP / OCI credentials
│   ├── deploy.sh             apply the manifests with the signed digest, roll back on failure
│   └── pin-digests.py        pin every image tag to its @sha256 digest
├── .github/                  GitHub Actions workflow + Dependabot
├── .gitlab-ci.yml, ci/       GitLab CI/CD pipeline
├── azure-pipelines.yml       Azure DevOps pipeline (extends the security template)
├── azure-devops/notation/    Notation trust policy for Azure DevOps signatures
├── Jenkinsfile, jenkins/     Jenkins pipeline + Kubernetes agent pod
├── platform-repos/           files that belong in SEPARATE repos (see below)
├── tools/cloud-cli/          deploy-job image: aws, az, gcloud, oci, kubectl, cosign
├── demo/break-it.sh          one bad change per scenario, for the break-it demos
├── Makefile                  run every gate locally with Docker
├── CODEOWNERS                pipeline files need a security review
└── README.md
```

`platform-repos/` holds the pieces the security or platform team owns. On a real setup they live in their own repos, where app developers can't edit them:

| Folder | Becomes | Used by |
| --- | --- | --- |
| `ado-pipeline-templates/` | repo `Security/pipeline-templates`, tag `v1.0.0` | Azure DevOps |
| `gitlab-security-policies/` | project `security/devsecops-policies`, tag `v1.0.0` | GitLab Ultimate |
| `jenkins-devsecops-lib/` | repo `security/jenkins-devsecops-lib`, tag `v1.4.0` | Jenkins |
| `jenkins-controller/` | the controller's JCasC and plugin list | Jenkins |

**What changed from the config tabs:** the pipelines are the same, with one difference. The placeholder cloud login step now calls `scripts/deploy.sh`, so a real deploy runs on any of the four clouds.

**What was tested in this build:**

- The app compiles, and every endpoint was called over HTTP.
- Checkov and Trivy config pass on all Dockerfiles and manifests once pinned.
- gitleaks finds no secrets.
- shellcheck, actionlint, yamllint, npm-groovy-lint and a GitLab job-graph check all pass.
- The deploy scripts were run against mocked cloud CLIs.
- All eight break-it scenarios were run.

**Still to do on your machine:** Maven Central, Semgrep's rules and Trivy's vulnerability database were blocked here. Your first `make gates` is the first full test run.

## Step 1: the app

The Order Tracking API answers one question: where is order `ORD-100001`? It's small on purpose. With no third-party code at runtime, the gates start green, and a break-it demo stands out clearly.

### app-classic/pom.xml

```xml
<properties>
  <maven.compiler.release>21</maven.compiler.release>
  <junit.version>5.11.4</junit.version>
</properties>

<dependencies>
  <!-- Test only: never packaged into the image -->
  <dependency>
    <groupId>org.junit.jupiter</groupId>
    <artifactId>junit-jupiter</artifactId>
    <version>${junit.version}</version>
    <scope>test</scope>
  </dependency>
</dependencies>

<build>
  <finalName>order-tracking</finalName>
  <plugins>
    <!-- Plugins pinned to exact versions, the Maven side of DSO-01 -->
    <plugin>
      <artifactId>maven-jar-plugin</artifactId>
      <version>3.4.2</version>
      <configuration>
        <archive><manifest>
          <mainClass>com.example.orders.OrderTrackingApp</mainClass>
        </manifest></archive>
      </configuration>
    </plugin>
    <!-- maven-compiler-plugin 3.13.0 and maven-surefire-plugin 3.5.2 likewise -->
  </plugins>
</build>
```

- **One dependency, test scope only.** JUnit runs the tests but never ships in the image, so the SBOM stays short and the SCA gate stays green.
- **Pinned plugins.** Maven plugins are code that runs in your pipeline too. Exact versions stop a build from silently picking up a new release.
- **`mainClass`** makes `java -jar order-tracking.jar` start the server, which is what the Dockerfile runs.

### Order.java

```java
public record Order(String id, String status, String carrier, String eta) {
    public String toJson() {
        return "{\"id\":\"" + Json.escape(id)
                + "\",\"status\":\"" + Json.escape(status)
                + "\",\"carrier\":\"" + Json.escape(carrier)
                + "\",\"eta\":\"" + Json.escape(eta) + "\"}";
    }
}
```

A `record` is immutable, so no request handler can change stored data. Every value goes through `Json.escape` before it reaches the response.

### Json.java

```java
static String escape(String value) {
    StringBuilder out = new StringBuilder(value.length() + 8);
    for (char c : value.toCharArray()) {
        switch (c) {
            case '"' -> out.append("\\\"");
            case '\\' -> out.append("\\\\");
            case '\n' -> out.append("\\n");
            case '<' -> out.append("\\u003c");   // safe even if a browser renders it
            case '>' -> out.append("\\u003e");
            // ... \r, \t and other control characters as \uXXXX
            default -> out.append(c);
        }
    }
    return out.toString();
}
```

This is output encoding, the partner of input validation. A quote can't close the JSON string early. Angle brackets are written as Unicode escapes, so even a browser that renders the response as HTML can't run injected script.

### OrderStore.java

```java
static final Pattern ORDER_ID = Pattern.compile("^ORD-[0-9]{6}$");

private final Map<String, Order> orders = Map.of(
        "ORD-100001", new Order("ORD-100001", "IN_TRANSIT", "Canada Post", "2026-11-21"),
        "ORD-100002", new Order("ORD-100002", "DELIVERED", "Purolator", "2026-11-18"),
        "ORD-100003", new Order("ORD-100003", "PROCESSING", "UPS", "2026-11-24"));

public static boolean isValidId(String id) {
    return id != null && ORDER_ID.matcher(id).matches();
}
```

- **Allow-list validation.** An ID must be exactly `ORD-` plus six digits. Everything else is rejected before it touches the data, including `../etc/passwd`, `' OR '1'='1` and `<script>`. That's stronger than a block-list, which tries to guess every bad input.
- **`Map.of`** is an immutable in-memory store. A real service would query a database, and the same validation would sit in front of it.

### OrderTrackingApp.java

```java
server = HttpServer.create(new InetSocketAddress(port), 0);
server.createContext("/health", ex -> send(ex, 200, "{\"status\":\"ok\"}"));
server.createContext("/orders/", this::orders);
server.createContext("/", ex -> send(ex, 404, "{\"error\":\"not found\"}"));
server.setExecutor(Executors.newVirtualThreadPerTaskExecutor());
```

It uses the JDK's built-in HTTP server, so there's no web framework to patch. `/` catches every unknown path with a plain 404. Virtual threads (Java 21) handle each request cheaply.

```java
private void orders(HttpExchange ex) throws IOException {
    if (!"GET".equals(ex.getRequestMethod())) {
        ex.getResponseHeaders().set("Allow", "GET");
        send(ex, 405, "{\"error\":\"method not allowed\"}");
        return;
    }
    String id = ex.getRequestURI().getPath().substring("/orders/".length());
    if (!OrderStore.isValidId(id)) {
        // Never echo the bad input back: that is how reflected XSS starts.
        send(ex, 400, "{\"error\":\"invalid order id\"}");
        return;
    }
    var order = store.find(id);
    if (order.isPresent()) send(ex, 200, order.get().toJson());
    else send(ex, 404, "{\"error\":\"order not found\"}");
}
```

The handler reads top to bottom as three gates: wrong method gets 405, a bad ID gets 400, an unknown order gets 404. The 400 message is fixed text, never the user's input.

```java
static void send(HttpExchange ex, int status, String json) throws IOException {
    var h = ex.getResponseHeaders();
    h.set("Content-Type", "application/json; charset=utf-8");
    h.set("X-Content-Type-Options", "nosniff");
    h.set("X-Frame-Options", "DENY");
    h.set("Content-Security-Policy", "default-src 'none'; frame-ancestors 'none'");
    h.set("Referrer-Policy", "no-referrer");
    h.set("Cache-Control", "no-store");
    h.set("Cross-Origin-Resource-Policy", "same-origin");
    h.set("Permissions-Policy", "geolocation=(), camera=(), microphone=()");
    ...
}
```

Every response, errors included, goes through one function that sets the security headers. These are exactly what the ZAP baseline checks for in stage 7, so the DAST gate starts green.

```java
public static void main(String[] args) throws IOException {
    int port = Integer.parseInt(System.getenv().getOrDefault("PORT", "8080"));
    var app = new OrderTrackingApp(port);
    Runtime.getRuntime().addShutdownHook(new Thread(app::stop));   // clean stop on SIGTERM
    app.start();
}
```

The port comes from the environment (12-factor style), and the shutdown hook lets Kubernetes stop the pod cleanly during a rollout.

### HealthCheck.java

```java
public static void main(String[] args) {
    String port = System.getenv().getOrDefault("PORT", "8080");
    try {
        var res = HttpClient.newHttpClient().send(
                HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + port + "/health"))
                        .timeout(Duration.ofSeconds(2)).build(),
                HttpResponse.BodyHandlers.discarding());
        System.exit(res.statusCode() == 200 ? 0 : 1);
    } catch (Exception e) {
        System.exit(1);
    }
}
```

The runtime image has no shell and no `curl`, so Docker's `HEALTHCHECK` can't call `curl /health`. Instead it runs this class with the JVM that's already in the image. Exit 0 means healthy.

## Step 2: the tests (DSO-06)

### OrderStoreTest.java: unit and security tests

```java
@ParameterizedTest
@ValueSource(strings = {"", "ORD-1", "ORD-1000011", "ord-100001", "ORD-10000A",
        "../etc/passwd", "ORD-100001' OR '1'='1", "<script>", "ORD-100001\n"})
void rejectsAnythingOutsideTheAllowList(String id) {
    assertFalse(OrderStore.isValidId(id));
}

@Test
void jsonEscapingKeepsValuesInsideTheirQuotes() {
    String json = new Order("x\"}", "<b>", "a\\b", "line\nbreak").toJson();
    assertTrue(json.contains("x\\\"}"));
    assertTrue(json.contains("\\u003cb\\u003e"));
}
```

The validator is the app's main defence, so it has its own attack cases: wrong length, wrong case, path traversal, SQL injection, script tags and a trailing newline. The `\n` case matters because in many regex engines `$` also matches before a final newline. Java's `matches()` doesn't, and this test keeps it that way.

### OrdersApiTest.java: integration tests over real HTTP

```java
@BeforeAll
static void start() throws Exception {
    app = new OrderTrackingApp(0);   // port 0 = any free port
    app.start();
}

@Test
void badIdIs400AndNotEchoed() throws Exception {
    var res = call("GET", "/orders/%3Cscript%3E");
    assertEquals(400, res.statusCode());
    assertFalse(res.body().contains("script"));
}

@Test
void everyResponseHasSecurityHeaders() throws Exception {
    for (String path : new String[] {"/health", "/orders/ORD-100001", "/nope"}) {
        var h = call("GET", path).headers();
        assertEquals("nosniff", h.firstValue("X-Content-Type-Options").orElse(""));
        assertEquals("DENY", h.firstValue("X-Frame-Options").orElse(""));
        assertTrue(h.firstValue("Content-Security-Policy").isPresent());
    }
}
```

These start the real server on a free port and call it over HTTP. They check the ID, 404, 405 and 400 paths, that bad input isn't echoed, and that the headers are on *every* response, including 404s. `mvn verify` runs both test classes in every pipeline.

## Step 3: the Dockerfile (DSO-07)

```dockerfile
# ---- Stage 1: build ----
FROM maven:3.9.9-eclipse-temurin-21 AS build
WORKDIR /src
COPY pom.xml .
RUN mvn -B -q --no-transfer-progress dependency:go-offline
COPY src ./src
RUN mvn -B -q --no-transfer-progress -DskipTests package
```

The first stage has the full JDK and Maven, and it never ships. Copying `pom.xml` before `src` means the dependency download is cached until the pom changes. `-DskipTests` is safe here because tests already ran as their own gate in stage 3.

```dockerfile
# ---- Stage 2: runtime ----
FROM cgr.dev/chainguard/jre:latest
WORKDIR /app
COPY --from=build /src/target/order-tracking.jar /app/order-tracking.jar
USER nonroot
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=3s --start-period=10s --retries=3 \
  CMD ["java", "-cp", "/app/order-tracking.jar", "com.example.orders.HealthCheck"]
ENTRYPOINT ["java", "-XX:MaxRAMPercentage=75", "-jar", "/app/order-tracking.jar"]
```

- **Minimal runtime (Chainguard JRE on Wolfi).** It has the JRE and almost nothing else: no shell, no package manager, no `curl`. An attacker who gets code execution finds no tools, and Trivy finds very few OS packages to flag.
- **`USER nonroot`** (UID 65532). The process never runs as root.
- **Only the jar is copied** from the build stage. Maven, the JDK and the source code stay behind.
- **`MaxRAMPercentage=75`** sizes the heap from the container's memory limit instead of the host's memory.
- **Both `FROM` lines get a digest** when you run `make pin` (Step 6). `app-classic/.dockerignore` keeps `target/`, `.git`, `.env` and `*.pem` out of the build context.

Checkov passes all 43 Dockerfile checks on this file.

**Why Chainguard, not distroless:** the first build used `gcr.io/distroless/java21-debian12`. The DSO-08 image scan failed it with 1 Critical and 9 High OS vulnerabilities in `libbrotli1`, `libexpat1` and `liblcms2-2`, all with fixes already in Debian. Chainguard rebuilds its images daily, and the same app on its JRE scans clean: 0 findings. That swap is the fix-forward path. The alternative is a documented, expiring exception in `.trivyignore.yaml`.

## Step 4: the Kubernetes manifests (deploy/k8s)

The pipeline secures how the image gets to the cluster. These manifests secure how it runs once it's there. All five files pass Checkov's Kubernetes checks.

### namespace.yaml

```yaml
apiVersion: v1
kind: Namespace
metadata:
  name: app
  labels:
    pod-security.kubernetes.io/enforce: restricted
    pod-security.kubernetes.io/enforce-version: latest
```

The app gets its own namespace, so the pipeline's deploy permission can be limited to `app` only. The label turns on Kubernetes Pod Security Admission at the strictest level. The cluster itself then rejects any pod in this namespace that runs as root, allows privilege escalation or keeps extra capabilities, even if someone edits the deployment by hand.

### serviceaccount.yaml

```yaml
apiVersion: v1
kind: ServiceAccount
metadata:
  name: classic
  namespace: app
automountServiceAccountToken: false
```

The pod gets a dedicated identity with **no API token mounted**. The app never talks to the Kubernetes API, so a compromised pod has no token to steal.

### deployment.yaml

```yaml
spec:
  replicas: 2
  template:
    spec:
      serviceAccountName: classic
      automountServiceAccountToken: false
      securityContext:
        runAsNonRoot: true
        runAsUser: 65532                  # distroless "nonroot"
        runAsGroup: 65532
        fsGroup: 65532
        seccompProfile:
          type: RuntimeDefault
```

The pod-level settings come first. `runAsNonRoot` makes the kubelet refuse to start the container as root. UID 65532 matches the image's `nonroot` user and is high enough not to clash with users on the node. `RuntimeDefault` seccomp blocks unusual kernel system calls.

```yaml
      containers:
        - name: app
          image: registry.example.com/devsecops/classic@sha256:0000...0000
          imagePullPolicy: Always
```

The image is a placeholder written as a digest. `scripts/deploy.sh` swaps in the real signed `IMAGE@sha256:...` at deploy time, so the file in Git never names a tag. `Always` makes the node check with the registry instead of trusting a cached copy.

```yaml
          securityContext:
            allowPrivilegeEscalation: false
            readOnlyRootFilesystem: true
            capabilities:
              drop: ["ALL"]
          resources:
            requests: { cpu: 100m, memory: 192Mi }
            limits:   { cpu: 500m, memory: 384Mi }
```

The container-level settings:

- **No privilege escalation.** A setuid binary can't gain root.
- **Read-only filesystem.** An attacker can't drop tools or change code inside the container.
- **All Linux capabilities dropped.** A web API needs none.
- **Resource limits.** One pod can't starve the node, and the JVM sizes its heap from the memory limit.

```yaml
          readinessProbe:
            httpGet: { path: /health, port: http }
          livenessProbe:
            httpGet: { path: /health, port: http }
          volumeMounts:
            - name: tmp
              mountPath: /tmp
      volumes:
        - name: tmp
          emptyDir:
            sizeLimit: 64Mi
```

The readiness probe keeps traffic away until the app answers, which is what `rollout status` waits for. The liveness probe restarts a hung pod. The JVM needs a writable `/tmp`, so it gets a small `emptyDir` while the rest of the filesystem stays read-only.

### service.yaml

```yaml
apiVersion: v1
kind: Service
metadata:
  name: classic
  namespace: app
spec:
  selector:
    app: classic
  ports:
    - name: http
      port: 80
      targetPort: http
```

This is a cluster-internal address for the pods. Expose it with your cloud's ingress or load balancer, and use that URL as `STAGING_URL` for the ZAP stage.

### networkpolicy.yaml

```yaml
kind: NetworkPolicy
metadata:
  name: default-deny
  namespace: app
spec:
  podSelector: {}
  policyTypes: [Ingress, Egress]
---
kind: NetworkPolicy
metadata:
  name: classic-allow-http
  namespace: app
spec:
  podSelector:
    matchLabels:
      app: classic
  policyTypes: [Ingress]
  ingress:
    - ports:
        - port: 8080
          protocol: TCP
```

The first policy denies all traffic in and out of the namespace. The second allows only TCP 8080 into the app. Egress stays closed, because the app makes no outbound calls. If an attacker gets in, they can't download tools or send data out.

Network policies only work if the cluster's network plugin enforces them. EKS needs the VPC CNI network policy feature turned on, AKS needs a network policy engine chosen, GKE needs Dataplane V2 or network policy enforcement, and on OKE use a CNI that supports them.

## Step 5: run every gate on your laptop

Before any platform is involved, run the gates locally. The `Makefile` calls the same scanner images, versions and flags as the pipelines, so a green `make gates` means a green PR. Only Docker is needed.

```bash
unzip devsecops-demo.zip && cd devsecops-demo
make help          # list every target
make gates         # stages 2 + 3
make release       # stage 4: image, image scan, SBOM
make run           # then: curl localhost:8080/orders/ORD-100001
```

### The pinned tool versions

```make
GITLEAKS_IMAGE ?= ghcr.io/gitleaks/gitleaks:v8.30.1
SEMGREP_IMAGE  ?= semgrep/semgrep:1.185.0
TRIVY_IMAGE    ?= aquasec/trivy:0.76.2
CHECKOV_IMAGE  ?= bridgecrew/checkov:3.4.5
MAVEN_IMAGE    ?= maven:3.9.9-eclipse-temurin-21

RUN    := docker run --rm -v "$(CURDIR):/src" -w /src
TRIVY  := docker run --rm -v /var/run/docker.sock:/var/run/docker.sock -v "$(CURDIR):/src" -v trivy-cache:/root/.cache -w /src $(TRIVY_IMAGE)
```

These are the same versions as the pipelines. `RUN` mounts the repo at `/src`, so every tool sees exactly what the CI checkout sees. The `trivy-cache` volume keeps Trivy's vulnerability database between runs, so only the first scan downloads it.

### Stages 2 and 3

```make
gates: secrets sast sca iac test

secrets:  ## DSO-02
	$(RUN) $(GITLEAKS_IMAGE) dir --redact --exit-code 1 --verbose /src
sast:     ## DSO-03
	$(RUN) -e SEMGREP_SEND_METRICS=off $(SEMGREP_IMAGE) semgrep scan \
	  --config p/default --config p/owasp-top-ten --severity ERROR --error $(APP)
sca:      ## DSO-04
	$(TRIVY) fs --scanners vuln --severity HIGH,CRITICAL --ignore-unfixed --exit-code 1 $(APP)
iac:      ## DSO-05
	$(RUN) $(CHECKOV_IMAGE) -d /src --framework dockerfile kubernetes terraform --compact
test:     ## DSO-06
	$(RUN) -v maven-repo:/root/.m2 $(MAVEN_IMAGE) mvn -B --no-transfer-progress -f $(APP)/pom.xml verify
```

- **`secrets`** uses `gitleaks dir`, which scans the files as they are now. That catches a key before you even commit. The pipelines use `gitleaks git` to scan only the commits in the change.
- **`--exit-code 1` and `--error`** make each scanner fail on a finding. Without them, the target prints problems and still passes, and so does the pipeline.
- **`--ignore-unfixed`** gates only on vulnerabilities that already have a fix, the ones a team can act on today.
- **`--severity ERROR`** limits Semgrep to its highest-confidence rules, so the gate fails on real problems rather than noise.

### Stage 4 and running the app

```make
release: image image-scan sbom
image:
	docker build -t $(IMAGE) $(APP)
image-scan:
	$(TRIVY) image --severity HIGH,CRITICAL --ignore-unfixed --exit-code 1 $(IMAGE)
sbom:
	$(TRIVY) image --format cyclonedx --output /src/sbom.cdx.json $(IMAGE)
run:
	docker run --rm -p 8080:8080 --read-only --tmpfs /tmp --cap-drop ALL \
	  --security-opt no-new-privileges $(IMAGE)
```

`make run` starts the container with the same limits as the cluster: read-only filesystem, writable `/tmp` only, no capabilities, no privilege escalation. If the app works under `make run`, it works under the Kubernetes security context.

### What you should see

| Target | Expected result |
| --- | --- |
| `make secrets` | `no leaks found` |
| `make iac` | Dockerfile checks all pass. Before `make pin`, one Kubernetes finding remains: `CKV_K8S_43 Image should use digest` on the Jenkins pod. That's the gate working, and Step 6 clears it |
| `make test` | `Tests run: 18, Failures: 0`: 6 API tests and 12 store runs (one store test runs once per attack input, 9 inputs) |
| `make image-scan` | No fixable High or Critical findings on the distroless image |
| `make run` | `curl localhost:8080/orders/ORD-100001` returns the order as JSON |

## Step 6: pin every image to its digest (DSO-01)

A tag like `trivy:0.76.2` is a label someone can move to different content. A digest is the content's fingerprint. `scripts/pin-digests.py` rewrites every `name:tag` as `name:tag@sha256:...`: humans still read the tag, and the machine pulls the digest.

```bash
make pin          # needs crane or docker buildx; rewrites files in place
make check-pins   # exits 1 if anything is still unpinned
git diff --stat   # review the rewrite like any other change, then commit
```

### How the script finds images

```python
KEYED = re.compile(
    r"(?P<lead>(?:^\s*FROM\s+|^\s*-?\s*image:\s+|^\s*name:\s+|^\s*value:\s+|_IMAGE:\s+))"
    r"(?P<ref>[a-z0-9][a-z0-9._/-]*:[A-Za-z0-9._-]+)(?![@\w.-])",
    re.MULTILINE,
)
INLINE = re.compile(
    r"(?P<lead>(?<![\w/.-]))(?P<ref>(?:ghcr\.io|gcr\.io|quay\.io|docker\.io)/[a-z0-9._/-]+:[A-Za-z0-9._-]+)(?![@\w.-])"
)
```

`KEYED` finds images where each file format names them: `FROM` in Dockerfiles, `image:` and `name:` in Kubernetes and GitLab YAML, `value:` in Azure DevOps variables, and `*_IMAGE:` variables. `INLINE` finds images named inside shell commands, like the ZAP image in `docker run`. The `(?![@\w.-])` at the end skips anything already followed by `@sha256`, so running the script twice changes nothing.

### How it gets the digest

```python
def digest_of(ref: str) -> str:
    if shutil.which("crane"):
        out = subprocess.run(["crane", "digest", ref], check=True, capture_output=True, text=True)
        return out.stdout.strip()
    if shutil.which("docker"):
        out = subprocess.run(
            ["docker", "buildx", "imagetools", "inspect", ref, "--format", "{{json .Manifest.Digest}}"],
            check=True, capture_output=True, text=True)
        return out.stdout.strip().strip('"')
```

It asks the registry, without pulling the image, which digest the tag points to right now. That's the moment you trust: pin, review, commit. From then on, Dependabot (GitHub) or your update bot moves the digest only through a reviewed pull request.

If a registry can't be reached, the script prints a warning and leaves that one image as it is. Your own `cloud-cli` image is one example: it gets pinned once you've built and pushed it (Step 7).

## Step 7: connect one platform

Pick one platform for the first run. Do its setup from that platform's section in the main guide, then add the demo-specific pieces below.

### 7a. Settings every platform needs

`scripts/deploy.sh` reads the target cloud from `CLOUD` and that cloud's settings from variables. Set **only the row for your cloud**.

| CLOUD | Variables to set | One-time cloud setup |
| --- | --- | --- |
| `aws` | `AWS_ROLE_ARN`, `AWS_REGION`, `EKS_CLUSTER` | IAM OIDC provider and role trust (see *Cloud login* in the main guide); EKS access entry for the role, limited to namespace `app` |
| `azure` | `AZURE_CLIENT_ID`, `AZURE_TENANT_ID`, `AZURE_SUBSCRIPTION_ID`, `AKS_RESOURCE_GROUP`, `AKS_CLUSTER` | Federated credential on the app registration or managed identity; AKS RBAC role on namespace `app` |
| `gcp` | `GCP_WIF_AUDIENCE`, `GCP_SERVICE_ACCOUNT`, `GCP_PROJECT_ID`, `GKE_CLUSTER`, `GKE_LOCATION` | Workload identity pool and provider; `roles/iam.workloadIdentityUser` on the service account; GKE RBAC on namespace `app` |
| `oci` | `OCI_JWT_AUDIENCE`, `OCI_DOMAIN_URL`, `OCI_EXCHANGE_CLIENT_ID`, `OCI_EXCHANGE_CLIENT_SECRET` (secret), `OCI_TENANCY_OCID`, `OCI_REGION`, `OKE_CLUSTER_OCID` | Identity propagation trust, exchange app and service user; IAM policy for the OKE cluster |

The cluster must also be able to pull your image. EKS pulls from ECR through the node role, and AKS from ACR once it's attached. For GHCR or the GitLab registry, add an image pull secret in namespace `app`, or make the package public for the demo.

### 7b. GitHub Actions

```bash
git init -b main && git add -A && git commit -m "DevSecOps demo"
gh repo create <you>/devsecops-demo --private --source . --push
```

1. Do the GitHub setup steps in the main guide: SHA-pinning policy, Advanced Security, environment `production` with reviewers, ruleset on `main`.
2. Under Settings → Secrets and variables → Actions → Variables, add `CLOUD`, your cloud's row and `STAGING_URL`. For OCI, add `OCI_EXCHANGE_CLIENT_SECRET` as an environment secret on `production`.
3. Open a PR with any small change to `app-classic/`. Then merge it.

The deploy job's new last step is the only change from the config tab:

```yaml
      - name: DSO-13 Log in with OIDC and deploy the signed digest
        env:
          CLOUD: ${{ vars.CLOUD }}                       # aws | azure | gcp | oci
          AWS_ROLE_ARN: ${{ vars.AWS_ROLE_ARN }}
          # ... one line per variable in the table above
          OCI_EXCHANGE_CLIENT_SECRET: ${{ secrets.OCI_EXCHANGE_CLIENT_SECRET }}
        run: ./scripts/deploy.sh "$CLOUD" "$REF"
```

`$REF` is the digest the package job signed and the step above it verified. A step before this one installs the GKE auth plugin, kubelogin or the OCI CLI, depending on `CLOUD`.

### 7c. GitLab CI/CD

1. Push the repo to a GitLab.com project, and do the GitLab setup steps in the main guide.
2. Build the deploy image once and push it to the project registry:

```bash
docker build -t registry.gitlab.com/<group>/<project>/cloud-cli:1.0.0 tools/cloud-cli
docker push registry.gitlab.com/<group>/<project>/cloud-cli:1.0.0
```

3. Add protected CI/CD variables, scoped to environment `production`: `CLOUD`, `OIDC_AUDIENCE` (the audience for your cloud), your cloud's row and `STAGING_URL`.
4. For the policy demos (Ultimate), create the policy project from `platform-repos/gitlab-security-policies/` and link it.

```yaml
classic:deploy:
  image: $CLOUD_CLI_IMAGE
  id_tokens:
    CLOUD_ID_TOKEN:
      aud: $OIDC_AUDIENCE
  script:
    - cosign verify "$CLASSIC_REF" ...
    - ./scripts/deploy.sh "$CLOUD" "$CLASSIC_REF"
```

The job's token audience now comes from a variable, so the same file works for every cloud. The deploy image has cosign, kubectl and all four cloud CLIs baked in and pinned.

### 7d. Azure DevOps

1. Create repo `Security/pipeline-templates` from `platform-repos/ado-pipeline-templates/` and tag it `v1.0.0`.
2. Push the app repo to Azure Repos, and do the Azure DevOps setup steps in the main guide.
3. Create a variable group named `deploy-<cloud>` (for example `deploy-aws`) with your cloud's row. Link it to Key Vault for the OCI secret.
4. Set `cloud:` in `azure-pipelines.yml` to your cloud.

```yaml
                - task: AzureCLI@2
                  inputs:
                    azureSubscription: azure-wif-prod
                    addSpnToEnvironment: true          # exposes $idToken to the script
                    inlineScript: ./scripts/deploy.sh "${{ parameters.cloud }}" "$(IMAGE_REF)"
                  env:
                    OCI_EXCHANGE_CLIENT_SECRET: $(OCI_EXCHANGE_CLIENT_SECRET)
```

For Azure, the task's own login is used directly. For AWS, GCP and OCI, the script exchanges the service connection's `$idToken`. Those clouds must trust the issuer and subject shown on the service connection page, with audience `api://AzureADTokenExchange`. Secret variables have to be mapped into `env:` explicitly; Azure DevOps never exposes them otherwise.

### 7e. Jenkins

1. Set up the controller from `platform-repos/jenkins-controller/` and publish `platform-repos/jenkins-devsecops-lib/` as the shared library, tag `v1.4.0`.
2. Build and push `tools/cloud-cli` to your registry, and update the `cloud` image in `jenkins/pod-templates/devsecops.yaml`.
3. Create the OIDC credential `oidc-<cloud>` with your cloud's audience. For OCI, also create the secret-text credential `oci-exchange-client-secret`.
4. Set `CLOUD` and your cloud's variables in the `environment` block or as folder properties. Then create the Multibranch job.

```groovy
container('cloud') {
    script {
        def creds = [file(credentialsId: "oidc-${env.CLOUD}", variable: 'OIDC_TOKEN_FILE')]
        if (env.CLOUD == 'oci') {
            creds << string(credentialsId: 'oci-exchange-client-secret', variable: 'OCI_EXCHANGE_CLIENT_SECRET')
        }
        withCredentials(creds) {
            sh './scripts/deploy.sh "$CLOUD" "$IMAGE_REF"'
        }
    }
}
```

`withCredentials` mints a fresh Jenkins OIDC token for this block only, writes it to a temp file and deletes it when the block ends. The OCI secret is added only when the target is OCI.

In the demo, the image registry, KMS signing key and registry login on Jenkins are AWS (ECR and `awskms://`). To build elsewhere, change `IMAGE`, `SIGN_KEY` and the token command in `dsoRegistryLogin`.

## Step 8: the deploy scripts, one deploy for 4 platforms × 4 clouds

Sixteen combinations would normally mean sixteen deploy blocks. Here they share three small scripts, and only the first one knows which platform it's on.

```text
pipeline ──▶ deploy.sh <cloud> <image@digest>
                │  1. refuse anything that is not a digest
                ├─▶ cloud-login.sh <cloud>
                │      └─▶ ci-jwt.sh <cloud>    (the only platform-specific part)
                │  2. kubectl apply with the digest
                └  3. rollout status, roll back on failure
```

### scripts/ci-jwt.sh: get this run's OIDC token

```bash
case "$cloud" in
  aws)   aud="sts.amazonaws.com" ;;
  azure) aud="api://AzureADTokenExchange" ;;
  gcp)   aud="${GCP_WIF_AUDIENCE:?set GCP_WIF_AUDIENCE ...}" ;;
  oci)   aud="${OCI_JWT_AUDIENCE:?set OCI_JWT_AUDIENCE ...}" ;;
esac
```

Each cloud expects its own audience, the `aud` claim, in the token. AWS and Azure use fixed values. GCP and OCI use the name of the trust you created. `${VAR:?message}` stops the script with a clear message if a setting is missing.

```bash
if [ -n "${GITHUB_ACTIONS:-}" ]; then
  curl -sSf -H "Authorization: bearer ${ACTIONS_ID_TOKEN_REQUEST_TOKEN}" \
    "${ACTIONS_ID_TOKEN_REQUEST_URL}&audience=$(jq -rn --arg a "$aud" '$a|@uri')" | jq -r .value
elif [ -n "${GITLAB_CI:-}" ]; then
  printf '%s' "${CLOUD_ID_TOKEN:?declare id_tokens: CLOUD_ID_TOKEN in this job}"
elif [ -n "${TF_BUILD:-}" ]; then
  printf '%s' "${idToken:?run inside AzureCLI@2 with addSpnToEnvironment: true}"
elif [ -n "${JENKINS_URL:-}" ]; then
  cat "${OIDC_TOKEN_FILE:?wrap this step in withCredentials with an OIDC id token file}"
fi
```

Every platform sets its own marker variable, so the script can tell where it's running:

- **GitHub** gives the job a token endpoint, and the script asks it for a token with the right audience.
- **GitLab** puts the token in `CLOUD_ID_TOKEN`, declared by the job.
- **Azure DevOps** puts it in `$idToken`.
- **Jenkins** writes it to a file.

The token is printed to the caller and never written to the log.

### scripts/cloud-login.sh: swap the token for cloud credentials

```bash
LOGIN_DIR="$(mktemp -d)"
chmod 700 "$LOGIN_DIR"
trap 'rm -rf "$LOGIN_DIR"' EXIT     # tokens and keys never outlive the job
export KUBECONFIG="$LOGIN_DIR/kubeconfig"
```

Everything the login creates lives in one private temp folder: the token, the kubeconfig and, for OCI, a key pair. The `trap` deletes it when the job ends, even if the deploy fails. Nothing goes into `$HOME`, where a later job on the same runner could find it.

```bash
  aws)
    printf '%s' "$JWT" > "$LOGIN_DIR/aws.jwt"
    export AWS_WEB_IDENTITY_TOKEN_FILE="$LOGIN_DIR/aws.jwt"
    aws sts get-caller-identity --query Arn --output text
    aws eks update-kubeconfig --name "$EKS_CLUSTER" --region "$AWS_REGION" --kubeconfig "$KUBECONFIG"
```

**AWS.** With `AWS_WEB_IDENTITY_TOKEN_FILE` and `AWS_ROLE_ARN` set, the AWS CLI calls `AssumeRoleWithWebIdentity` itself. `get-caller-identity` prints the assumed role into the log, which is your evidence of who deployed.

```bash
  azure)
    if [ -n "$JWT" ]; then
      export AZURE_CONFIG_DIR="$LOGIN_DIR/azure"
      az login --service-principal -u "$AZURE_CLIENT_ID" -t "$AZURE_TENANT_ID" \
        --federated-token "$JWT" --output none
    fi
    az aks get-credentials -g "$AKS_RESOURCE_GROUP" -n "$AKS_CLUSTER" --file "$KUBECONFIG" --overwrite-existing
    if command -v kubelogin >/dev/null; then kubelogin convert-kubeconfig -l azurecli; fi
```

**Azure.** `--federated-token` logs in with the JWT instead of a client secret. On Azure DevOps, `JWT` is empty because the `AzureCLI@2` task already logged in. `kubelogin` makes kubectl reuse that login on Entra ID-enabled clusters.

```bash
  gcp)
    jq -n --arg aud "$GCP_WIF_AUDIENCE" --arg sa "$GCP_SERVICE_ACCOUNT" --arg f "$LOGIN_DIR/gcp.jwt" '{
      type: "external_account",
      audience: $aud,
      subject_token_type: "urn:ietf:params:oauth:token-type:jwt",
      token_url: "https://sts.googleapis.com/v1/token",
      service_account_impersonation_url: ("https://iamcredentials.googleapis.com/v1/projects/-/serviceAccounts/" + $sa + ":generateAccessToken"),
      credential_source: { file: $f, format: { type: "text" } }
    }' > "$LOGIN_DIR/gcp-creds.json"
    gcloud auth login --brief --cred-file="$LOGIN_DIR/gcp-creds.json"
```

**GCP.** This is an `external_account` credential file. Google's STS swaps the JWT for a federated token, which then impersonates the deploy service account. `jq -n` builds the JSON safely, so no value can break the file's quoting.

```bash
  oci)
    openssl genrsa -out "$LOGIN_DIR/oci.pem" 2048 2>/dev/null
    pub="$(openssl rsa -in "$LOGIN_DIR/oci.pem" -pubout 2>/dev/null | sed '1d;$d' | tr -d '\n')"
    curl -sSf "${OCI_DOMAIN_URL%/}/oauth2/v1/token" \
      -u "${OCI_EXCHANGE_CLIENT_ID}:${OCI_EXCHANGE_CLIENT_SECRET}" \
      --data-urlencode 'grant_type=urn:ietf:params:oauth:grant-type:token-exchange' \
      --data-urlencode 'requested_token_type=urn:oci:token-type:oci-upst' \
      --data-urlencode "public_key=${pub}" \
      --data-urlencode "subject_token=${JWT}" \
      --data-urlencode 'subject_token_type=jwt' | jq -er .token > "$LOGIN_DIR/oci.token"
    export OCI_CLI_CONFIG_FILE="$LOGIN_DIR/oci.config"
    export OCI_CLI_AUTH=security_token
```

**OCI.** The job creates a throwaway key pair, and the identity domain issues a session token (UPST) bound to that public key. The token is useless without the private key, which never leaves the temp folder. `jq -e` fails the step if the response has no token, instead of carrying on with an empty file. The CLI profile then points at the token and the key.

### scripts/deploy.sh: apply, wait, roll back

```bash
if ! [[ "$REF" =~ @sha256:[0-9a-f]{64}$ ]]; then
  echo "deploy: refusing '$REF': deploy by digest (image@sha256:...), never by tag" >&2
  exit 1
fi
. "$HERE/cloud-login.sh" "$CLOUD"
```

The script refuses anything that isn't a digest, even when it's called by hand. It then *sources* the login script, so the kubeconfig and credentials it exports stay in this shell.

```bash
kubectl apply -f "$K8S/namespace.yaml"
kubectl apply -f "$K8S/serviceaccount.yaml" -f "$K8S/service.yaml" -f "$K8S/networkpolicy.yaml"
sed -E "s#^( *image: ).*#\1${REF}#" "$K8S/deployment.yaml" | kubectl apply -f -
```

The namespace goes first, so its Pod Security label is in force before any pod exists. The deployment is applied with the signed digest swapped in on the fly. The file in Git never changes, and the image line always names an exact digest. A check just before this confirms there is exactly one `image:` line to replace.

```bash
if ! kubectl -n app rollout status deployment/classic --timeout=5m; then
  kubectl -n app describe deployment/classic | tail -20 >&2 || true
  kubectl -n app rollout undo deployment/classic
  exit 1
fi
```

If the new pods don't become ready within five minutes, the script prints why, rolls back to the previous version and fails the job. A bad release turns the pipeline red and puts the old version back.

## Step 9: break it on camera

Once one green run has gone end to end, `demo/break-it.sh` creates each failure for you. Every scenario makes one bad change on its own branch, `break/<scenario>`, and commits it with the gate it expects in the message.

```bash
demo/break-it.sh list
demo/break-it.sh vuln-lib
git push -u origin break/vuln-lib      # open a PR / MR into main and watch it fail
git switch main && git branch -D break/vuln-lib   # undo afterwards
```

| Scenario | The bad change | Gate that stops it |
| --- | --- | --- |
| `leaked-key` | A random AWS-format key in `application.properties` | DSO-02 gitleaks. On GitHub, push protection may block the push itself, which is an earlier gate |
| `vuln-lib` | Adds `log4j-core 2.14.1` (Log4Shell) | DSO-04 dependency review or Trivy fs |
| `open-bucket` | Terraform for a public-read S3 bucket | DSO-05 Checkov or Trivy config (12 Checkov failures) |
| `bad-base-image` | Runtime image swapped for a 2023 JRE | DSO-08 Trivy image scan; nothing gets signed |
| `unpinned-action` | `actions/checkout@v7` instead of a SHA | GitHub org SHA-pinning policy, before any step runs |
| `skip-scan` | Developer neuters gitleaks in `ci/source.yml` *and* leaks a key | GitLab: the project job passes, the policy job `policy:gitleaks` fails |
| `no-extends` | `azure-pipelines.yml` replaced by a direct deploy | Azure DevOps Required template check on `production` |
| `library-main` | `@Library('devsecops-lib@main')` | Jenkins refuses the version override |

### How the script works

```bash
if [ -n "$(git status --porcelain)" ]; then
  echo "break-it: commit or stash your changes first" >&2
  exit 1
fi
git switch --quiet -c "break/${scenario}"
```

The script refuses to run with uncommitted work, so a demo never mixes with your real changes. Each scenario gets its own branch, so `main` is never touched.

```bash
fake_key() {
  local id secret
  id="AKIA$(set +o pipefail; LC_ALL=C tr -dc 'A-Z2-7' </dev/urandom | head -c 16)"
  secret="$(set +o pipefail; LC_ALL=C tr -dc 'A-Za-z0-9/+' </dev/urandom | head -c 40)"
  printf 'aws.accessKeyId=%s\naws.secretAccessKey=%s\n' "$id" "$secret" \
    > app-classic/src/main/resources/application.properties
}
```

This generates a fresh, random key in AWS's exact format every time. It isn't a real credential, but no scanner can tell, and that's the point. The script avoids AWS's documented `...EXAMPLE` key because gitleaks ignores it on purpose. The `set +o pipefail` matters: `head` closes the pipe early by design, and without it the strict shell would treat that as an error.

```bash
skip-scan)
  python3 - <<'EOF'
import re, pathlib
p = pathlib.Path("ci/source.yml")
s = p.read_text()
s = re.sub(r"    - gitleaks git .*?\n(        .*\n)*", "    - echo \"secret scan skipped\"\n", s, count=1)
p.write_text(s)
EOF
  fake_key
```

This is the most telling GitLab demo. It replaces the gitleaks command with `echo`, the way a developer in a hurry might, but leaves the job in place so the pipeline stays valid. Then it leaks a key in the same commit. The developer's own job goes green, but the security team's injected `policy:gitleaks` job catches the key anyway.

## Recording order

One run-through that tells the whole story in each episode:

1. **The app** (Steps 1–4): show the code briefly. Spend the time on the validator, the headers and the hardened manifests.
2. **Local gates** (Step 5): `make gates` and `make release`, all green. "Everything you'll see in CI, you can run here."
3. **Pin** (Step 6): `make pin`, then show the diff. "From now on, nothing can be swapped under us."
4. **The green run** (Step 7): open a PR, show the checks, merge, approve, watch the deploy. Show `kubectl get deploy -n app -o wide` with the digest.
5. **Break it**: `leaked-key`, `vuln-lib`, then the platform-only scenario for that episode. End on the strongest one.
6. **Close** on the CISO's question: what runs in production is exactly what passed the checks. Point at the signature, the SBOM and the approval record.
