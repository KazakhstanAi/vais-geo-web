#!/usr/bin/env node
/**
 * Copy the display subset of the M1.1 research publication bundle into public/research/m11/
 * and verify every file against the checksums published with the bundle. Nothing is
 * transformed: the browser decodes the original COG bytes.
 *
 * usage: node scripts/sync-research-bundle.mjs <central-asia-geoai root>
 *   e.g. node scripts/sync-research-bundle.mjs ../vais-ref/central-asia-geoai
 */
import { createHash } from "node:crypto";
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";

const root = resolve(process.argv[2] ?? "../vais-ref/central-asia-geoai");
const bundle = join(root, "data/processed/m11-publication");
const out = resolve("public/research/m11");
mkdirSync(out, { recursive: true });

const sha256 = (p) => createHash("sha256").update(readFileSync(p)).digest("hex");
const inventory = new Map(
  JSON.parse(readFileSync(join(bundle, "bundle-inventory.json"), "utf8")).map((e) => [e.path, e]),
);
const manifest = JSON.parse(readFileSync(join(bundle, "layer-manifest.json"), "utf8"));

/** Rasters served to the browser. The complex interferogram (complex64) is not displayed:
 *  its wrapped phase is published separately in radians. */
const EXCLUDED = new Set(["m11-filtered_interferogram_complex"]);
const METADATA = [
  "pilot-coregistration-qc.json",
  "pilot-topsApp.xml",
  "layer-manifest.json",
  "scientific-qc.json",
  "optical-source.json",
  "esd-review.json",
  "registration-investigation.json",
  "reference-candidates.geojson",
  "README.txt",
];

const served = [];
const fail = (msg) => {
  console.error(`FAIL ${msg}`);
  process.exitCode = 1;
};

for (const item of manifest.items) {
  if (EXCLUDED.has(item.id)) continue;
  const file = item.bundle_asset_href;
  const src = join(bundle, file);
  const got = sha256(src);
  if (got !== item.local_asset.sha256) fail(`${file}: ${got} != manifest ${item.local_asset.sha256}`);
  copyFileSync(src, join(out, file));
  served.push({ path: file, bytes: item.local_asset.bytes, sha256: got, origin: "m11-publication", layer_id: item.id });
}

for (const file of METADATA) {
  const src = join(bundle, file);
  const got = sha256(src);
  const inv = inventory.get(file);
  if (!inv) fail(`${file}: not listed in bundle-inventory.json`);
  else if (inv.sha256 !== got) fail(`${file}: ${got} != inventory ${inv.sha256}`);
  copyFileSync(src, join(out, file));
  served.push({ path: file, bytes: readFileSync(src).length, sha256: got, origin: "m11-publication" });
}

// Filtered phase consistency (ISCE2 phsig.cor) is part of the first-pilot exports, not of the
// M1.1 bundle. It is served only so the UI can show it next to, and distinct from, SLC coherence.
{
  const rel = "data/processed/altyntau-summer/exports/filtered_phase_coherence.tif";
  const artifacts = JSON.parse(readFileSync(join(root, "data/manifests/altyntau-summer/artifacts.json"), "utf8"));
  const find = (o) =>
    Array.isArray(o)
      ? o.map(find).find(Boolean)
      : o && typeof o === "object"
        ? o.path === rel
          ? o
          : find(Object.values(o))
        : null;
  const rec = find(artifacts);
  const got = sha256(join(root, rel));
  if (!rec) fail(`${rel}: not listed in artifacts.json`);
  else if (rec.sha256 !== got) fail(`${rel}: ${got} != artifacts ${rec.sha256}`);
  copyFileSync(join(root, rel), join(out, "filtered_phase_coherence.tif"));
  served.push({
    path: "filtered_phase_coherence.tif",
    bytes: readFileSync(join(root, rel)).length,
    sha256: got,
    origin: "altyntau-summer/exports (first pilot); recorded in data/manifests/altyntau-summer/artifacts.json",
  });
}

writeFileSync(
  join(out, "delivery.json"),
  JSON.stringify(
    {
      snapshot_id: manifest.snapshot_id,
      delivery: "static assets (Cloudflare Workers Static Assets); original bytes, checksum-verified at sync time",
      excluded: [...EXCLUDED].map((id) => ({
        layer_id: id,
        reason: "complex64; wrapped phase is served in radians instead",
      })),
      files: served,
    },
    null,
    2,
  ) + "\n",
);

const total = served.reduce((s, f) => s + f.bytes, 0);
console.log(`${served.length} files, ${(total / 1048576).toFixed(2)} MiB → ${out}`);
if (process.exitCode) console.error("checksum verification failed");
