#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const file = path.join(root, 'scripts/data/PersonaAssetIndex.js');
const source = readFileSync(file, 'utf8');
const match = source.match(/export\s+default\s+(\[[\s\S]*\])\s*;?\s*$/);
if (!match) throw new Error(`Could not parse ${file}`);
const assets = JSON.parse(match[1]);
const [query] = process.argv.slice(2);
if (!query || ['--list','-l'].includes(query)) {
  const type = process.argv[3]?.toLowerCase();
  const filtered = type ? assets.filter((asset) => asset.type.toLowerCase() === type) : assets;
  console.log(JSON.stringify(filtered, null, 2));
  process.exit(0);
}
const key = query.toLowerCase();
const found = assets.find((asset) => [asset.pieceId, asset.id, asset.packId, asset.catalogItemId, asset.offerId]
  .some((value) => value != null && String(value).toLowerCase() === key));
if (!found) {
  console.error(`No Hair/Eyes catalog record found for: ${query}`);
  console.error('Run tools/generatePersonaPieces.mjs first to refresh the asset index.');
  process.exit(2);
}
console.log(JSON.stringify(found, null, 2));
