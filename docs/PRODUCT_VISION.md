# Product vision

## One sentence

VAIS GeoAI lets industrial and research teams register monitored sites, see what satellites observed there, and know which locations deserve an engineer's attention next — with the data quality and limits of every measurement in plain view.

## Problem

Kazakhstan has on the order of a hundred documented tailings storage facilities, many ageing, with incomplete public information. Ground instrumentation is uneven. Sentinel-1 and Sentinel-2 provide free, repeated observations, but turning SAR acquisitions into trustworthy, reviewable evidence requires specialist processing and careful interpretation. Operators and regulators lack a tool that shows *where* surface behaviour changed, *how confident* the measurement is, and *how fresh* it is.

## Positioning

- **Is:** a satellite observation, surface-change analytics, LOS deformation and anomaly-screening workstation that supports inspection prioritisation.
- **Is not:** a dam-safety certification system, an emergency warning service, a failure predictor, or a replacement for geotechnical instrumentation and engineering judgement.
- **Never says** "safe", "stable" or "no risk". The strongest positive statement is *"No anomaly flagged in N valid observations between D1 and D2"*, always with coverage and quality next to it.

## Users

| Persona | Goal | Primary areas |
| --- | --- | --- |
| Public visitor | Understand the method, credibility and limits; request a pilot | Landing, Research |
| Researcher (VAIS) | Inspect products, compare methods, document experiments | Explorer, Analytics, Research |
| Industrial analyst (pilot customer) | Track own sites, review flags, export evidence for engineers | Overview, Explorer, Object, Review |
| Organisation administrator | Manage team, sites, AOIs, notifications | Settings |
| Platform administrator | Tenants, processing status, audit | Admin |

## Value pillars

1. **Map-first evidence.** Every number is reachable from a place on the map and a date on the timeline.
2. **Honest status.** Six explicit states — no anomaly detected in valid observations, flagged for review, insufficient data, processing pending, data outdated, measurement unavailable — never collapsed into green/red.
3. **Traceability.** Each layer and value carries acquisition dates, processing run, model version and quality.
4. **Review workflow.** Flags become documented decisions (notes, reviewed, escalated) with an audit trail.
5. **Extensibility.** Object types beyond TSFs (mines, quarries, reservoirs, infrastructure, agriculture) reuse the same registry, map and contracts.

## Initial scope

- Sites: **Altyntau** and **Varvara** research sites, as published by the Engine's verified site registry. Until verified geometry exists, they appear with explicit "location/geometry not verified" states.
- Data: synthetic, labelled fixtures until the Engine delivers processed products.
- Goal: a functioning demonstrator for research presentation and industrial pilot discussions.

## Out of scope (MVP)

Billing, SAR processing in the browser or web backend, model training, real-time claims, public exposure of fine-grained industrial deformation layers without publication review.

## Success signals for the demonstrator

- A pilot prospect can, in under five minutes and without help, find a site, read its latest observation date and quality, open a time series, and understand why a location is flagged or why no conclusion is possible.
- A researcher can reproduce any displayed value from its provenance block.
- No reviewer can find a screen that implies safety or certainty the data do not support.
