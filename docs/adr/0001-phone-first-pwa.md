# 1. Phone-first PWA in Next.js

Date: 2026-11-25
Status: Accepted. Amended 2026-11-29 by [ADR 0013](0013-offline-reading.md): read-only offline reading replaces "No offline mode in v1".

## Context

Leonida Log is used mainly on a phone while playing: tick an item, set a stat, check what's next. It's a single-user guide, and the fleet's web apps are Next.js + TypeScript.

## Decision

Build a web app with Next.js (App Router) and TypeScript, server components by default and server actions for writes. Ship a PWA manifest and icons so it installs to the home screen. No native app. Design for a ~375px viewport first; desktop is a stretched phone layout.

## Consequences

- One codebase, no app-store review, deploys through CD.
- No offline mode in v1: the app needs the server for progress writes. (Replaced 2026-11-29 by [ADR 0013](0013-offline-reading.md): pages the user has opened can be read offline, read-only; every write still needs the server.)
- Push notifications would need web push later; v1 has none (ADR 0006).
