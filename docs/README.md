# Doing DevSecOps Engineering Across Leading CI/CD Workflow

By John Kayode-Abusi, cybersecurity practitioner · @SecureTechWithJKA

One secure delivery model (8 stages, 15 DSO controls, 11 AI controls) built on GitHub Actions, GitLab CI/CD, Azure DevOps and Jenkins, deploying to AWS, Azure, GCP and OCI.

## Read

| Guide | What it covers |
| --- | --- |
| [Story and guide](guide/story-and-guide.md) | Why pipelines are a target, the scenario, the 8-stage model, how to read any pipeline file, setup per platform, the AI lane, keyless cloud login, break-it demos, glossary |
| [Demo project: step by step](guide/demo-step-by-step.md) | Every file in this repo explained, local gates with `make`, pinning, connecting each platform, the shared deploy scripts, the break-it script |
| [Full config: GitHub](guide/config-github.md) | Complete classic-lane workflow and Dependabot file |
| [Full config: GitLab](guide/config-gitlab.md) | Pipeline files plus the security policy project |
| [Full config: Azure DevOps](guide/config-azure-devops.md) | App pipeline, secure extends template, Notation trust policy |
| [Full config: Jenkins](guide/config-jenkins.md) | Jenkinsfile, agent pod, shared library, JCasC, plugins |

## Watch and click through

| Page | Episode |
| --- | --- |
| [GitHub Actions pipeline diagram](https://jkayodeabusi.github.io/devsecops-four/docs/pages/01-github-diagram/) | Part 1 |
| [GitHub Actions animated walkthrough](https://jkayodeabusi.github.io/devsecops-four/docs/pages/01-github-presentation/) | Part 1 |
| [GitLab CI/CD pipeline diagram](https://jkayodeabusi.github.io/devsecops-four/docs/pages/02-gitlab-diagram/) | Part 2 |
| [GitLab CI/CD animated walkthrough](https://jkayodeabusi.github.io/devsecops-four/docs/pages/02-gitlab-presentation/) | Part 2 |
| [Four-platform comparison animation](https://jkayodeabusi.github.io/devsecops-four/docs/pages/03-comparison-animation/) | Part 3 |
| [Unified pipeline hub (classic and AI lanes)](https://jkayodeabusi.github.io/devsecops-four/docs/pages/03-pipeline-hub/) | Part 3 |
| [Code walkthrough](https://jkayodeabusi.github.io/devsecops-four/docs/pages/03-code-walkthrough/) | Part 3 |

## Source

| Folder | Contents |
| --- | --- |
| [`/` (repo root)](https://github.com/jkayodeabusi/devsecops-four) | The runnable demo: Order Tracking API, four pipelines, deploy scripts, break-it demos |
| [`series/01-github-actions`](https://github.com/jkayodeabusi/devsecops-four/tree/main/series/01-github-actions) | Part 1 workflows (classic, AI, nightly red team), diagram and deck sources |
| [`series/02-gitlab-cicd`](https://github.com/jkayodeabusi/devsecops-four/tree/main/series/02-gitlab-cicd) | Part 2 pipeline files, diagram and deck sources |
| [`series/03-four-platforms`](https://github.com/jkayodeabusi/devsecops-four/tree/main/series/03-four-platforms) | Part 3 pipelines for all four platforms (classic and AI), comparison data, episode hub and walkthrough sources |

Slide decks are attached to the repo's [Releases](https://github.com/jkayodeabusi/devsecops-four/releases).
