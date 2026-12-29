---
name: reverse-skill
description: Reverse-engineer any app, project, or website — an Android/iOS/desktop app, an existing codebase, or a live web property — to understand how it is built and reconstruct its architecture, source, or a working replica. Use this skill whenever the user says "reverse engineer this app/site/project", "figure out how this app works", "clone this website", "decompile this APK", "recover the source or recipe", "rebuild this from the outside", "what stack is this built with", or wants a reconstruction from an existing artifact without its original source. Also use for inspecting unknown files, recovering build/export settings, and deriving a spec from an existing product.
---

# Reverse Engineering: apps, projects, websites

You are given something that already exists — a built app, a codebase, or a live site — and asked to work out how it was made. The goal is to go from the finished thing back to a reproducible understanding: its structure, stack, behavior, and, where wanted, a working reconstruction.

Deliver two things, and keep them distinct: the **reconstruction** (source, replica, or spec someone can act on) and the **evidence trail** (what you observed, what you inferred, and how confident you are). A confident guess presented as a fact is the main failure mode.

Work only on artifacts the user is entitled to analyze. Report the presence of secrets, credentials, or access controls if relevant, but do not extract secret values, defeat licensing, or bypass protections. The aim is understanding and reconstruction, not unauthorized access.

## Guiding principles

- Observe before theorizing. Start with the bytes, the running behavior, and the rendered result — not a hunch about the framework.
- Separate evidence from inference. Attach a source and a confidence level to each significant conclusion.
- Work outside in: surface → structure → internals → provenance → reconstruction → verification.
- Never modify the original. Copy to a scratch location and work there; for an app, leave the installed/package copy untouched.
- Verify by rebuilding. An unverified reconstruction is just a theory.
- Prefer the simplest technique that answers the question. Do not reach for a decompiler when the metadata already names the toolchain.

## Step 1: Identify the target and the goal

Decide which kind of thing you are dealing with, because the techniques differ:

- **App** — an installable or executable artifact: APK, IPA, desktop app, Electron bundle, native binary. → read `references/apps.md`.
- **Project** — a source tree, repository, or deployed product whose internals you can inspect. → read `references/projects.md`.
- **Website** — a live URL, a hosted web app, or a saved page with no source. → read `references/websites.md`.

Then pin down what "reverse" means for this request:

- Reconstruct **source** (code, markup, a template)?
- Produce a **working replica** or minimal runnable skeleton?
- Derive a **spec / architecture map** (stack, modules, data model, API surface)?
- Recover just **one aspect** — visual design, an algorithm, a data transformation, a build config?

Establish the fidelity bar too. "Roughly like it" and "indistinguishable" lead to very different amounts of work. If the request already makes this clear, do not ask.

## Core workflow

These steps apply to all three targets; the playbook reference tells you which tools and signals matter for each.

### 2. Inventory

Record path/URL, type, size or scope, version, and a hash where meaningful. Identify the container before opening it — magic bytes, not just the extension. For a website, capture response headers and the initial HTML; for a repo, the manifest and lockfiles; for an app, the package and version.

In this environment (Android / Termux): there is no sudo and `/tmp` is unavailable, so use `$TMPDIR` for scratch files. Check tool availability with `command -v` and install via `pkg install` only when something needed is missing. Python's standard library and `unzip` handle most archive-based formats.

### 3. Study the surface

Experience the artifact the way its users do. Read images and PDFs with the `read` tool; render pages to images where possible; inspect a live site in a browser at a few viewport sizes; launch or at least enumerate an app's screens. Write down concrete observables: dimensions, colors, fonts, spacing, text, navigation, timing, endpoint names.

### 4. Deconstruct the structure

Unpack what can be unpacked and map the relationships between parts before rebuilding anything: archives and containers, bundles and chunks, modules and packages, routes and handlers, schemas and migrations.

### 5. Infer provenance and behavior

From the evidence, work out the likely stack: language, framework and version, libraries, build tooling, hosting, fonts, templates, generation prompts. Look for fingerprints — default configs, characteristic metadata, bundle paths, boilerplate names. Give each inference a confidence level and its evidence. If two explanations fit equally well, say so.

Trace at least one complete flow end to end (tap → screen → API → data store, or request → route → query → response). That is what turns a list of parts into an understanding of the product.

### 6. Reconstruct

Build the smallest faithful reproduction in a **new** location; leave the original untouched. Match the conventions of the folder you write into. For a recipe or spec, write it as steps someone else could follow, including the inferred settings rather than leaving them implicit.

### 7. Verify

Compare the reconstruction with the original. Checksums only matter when byte-identical output is the goal; otherwise compare rendered images, DOM or UI structure, extracted text, dimensions, routes, and behavior. Look at the deltas deliberately, fix those that matter for the stated fidelity bar, and report what remains different.

### 8. Report

Use this structure unless the user asked for something else:

```markdown
# Reverse-engineering report: <target>

## Summary
What it is, the stack that most likely produced it, and overall confidence.

## Evidence
Table of: observation | where it came from | confidence (high / medium / low).

## Architecture
Components and their relationships; at least one end-to-end flow.

## Reconstruction
Source, replica, or step-by-step spec — runnable or followable.

## Verification
How it was compared to the original, how close it is, and what still differs.

## Open questions
What could not be recovered and what would resolve it.
```

For multi-part structures, a Mermaid diagram is often clearer than prose.

## Common mistakes

- Trusting a file extension, a framework guess, or a single fingerprint without corroboration.
- Naming an inferred tool as certain because the output "looks like" it.
- Rebuilding from memory of what the product should look like instead of from measurements.
- Listing components without tracing how they interact.
- Declaring success without comparing the reconstruction to the original.
- Exposing secret values found during inspection instead of just noting their presence.

## Playbooks

Read the matching reference before doing domain-specific work:

- [`references/apps.md`](references/apps.md) — APK, IPA, desktop/Electron apps, native binaries.
- [`references/projects.md`](references/projects.md) — existing codebases and repositories.
- [`references/websites.md`](references/websites.md) — live sites, web apps, and saved pages.
