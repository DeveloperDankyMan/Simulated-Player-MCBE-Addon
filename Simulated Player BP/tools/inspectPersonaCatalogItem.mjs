#!/usr/bin/env node
/**
 * Inspect a full PlayFab Economy v2 CatalogItem for a Persona cosmetic.
 *
 * This tool reports catalog Content metadata only. It never downloads binary
 * content and redacts complete CDN URLs (which may be temporary/signed).
 *
 * Examples:
 *   node tools/inspectPersonaCatalogItem.mjs --from raw-getitems.json --id 7afa67fb-0c11-49ae-964f-dc03d9fa0868
 *   PLAYFAB_ENTITY_TOKEN='...' node tools/inspectPersonaCatalogItem.mjs --id 7afa67fb-0c11-49ae-964f-dc03d9fa0868
 *
 * Never paste an entity token into chat or commit it to the add-on.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const DEFAULT_TITLE_ID = process.env.PLAYFAB_TITLE_ID || '20ca2';

function parseArgs(argv) {
  const args = { id: null, from: null, output: null, titleId: DEFAULT_TITLE_ID,
    tokenEnv: 'PLAYFAB_ENTITY_TOKEN' };
  for (let i = 0; i < argv.length; i++) {
    const key = argv[i];
    if (key === '--id') args.id = argv[++i];
    else if (key === '--from') args.from = argv[++i];
    else if (key === '--output') args.output = argv[++i];
    else if (key === '--title-id') args.titleId = argv[++i];
    else if (key === '--token-env') args.tokenEnv = argv[++i];
    else if (key === '--help' || key === '-h') {
      console.log('Usage: node tools/inspectPersonaCatalogItem.mjs --id <catalog-item-id> [--from FILE] [--output FILE] [--title-id 20ca2] [--token-env PLAYFAB_ENTITY_TOKEN]');
      process.exit(0);
    } else throw new Error(`Unknown argument: ${key}`);
  }
  if (!args.id) throw new Error('Missing --id <catalog-item-id>.');
  return args;
}

function unwrapItems(value) {
  if (Array.isArray(value)) return value;
  if (Array.isArray(value?.data?.Items)) return value.data.Items;
  if (Array.isArray(value?.Items)) return value.Items;
  if (Array.isArray(value?.items)) return value.items;
  throw new TypeError('Input must be a PlayFab GetItems/SearchItems response or an array of CatalogItem objects.');
}

function itemMatches(item, query) {
  const q = String(query).toLowerCase();
  const display = item.DisplayProperties ?? item.displayProperties ?? {};
  const rawIdentities = display.packIdentity ?? display.PackIdentity ?? [];
  const identities = Array.isArray(rawIdentities) ? rawIdentities : [rawIdentities];
  const rawAlternate = item.AlternateIds ?? item.alternateIds ?? [];
  const alternate = Array.isArray(rawAlternate) ? rawAlternate : [];
  const values = [item.Id, item.id, item.uuid, item.UUID,
    ...identities.flatMap((x) => [x?.uuid, x?.Uuid]),
    ...alternate.flatMap((x) => [x?.Value, x?.value])];
  return values.some((v) => v != null && String(v).toLowerCase() === q);
}

function getTitle(item) {
  const title = item.Title ?? item.title ?? {};
  if (typeof title === 'string') return title;
  return title.neutral ?? title.NEUTRAL ?? title.Neutral ?? '';
}

function urlHost(value) {
  try { return new URL(value).hostname; } catch { return null; }
}

function summarizeItem(item) {
  const display = item.DisplayProperties ?? item.displayProperties ?? {};
  const rawIdentities = display.packIdentity ?? display.PackIdentity ?? [];
  const identity = (Array.isArray(rawIdentities) ? rawIdentities : [rawIdentities])[0] ?? {};
  const contents = item.Contents ?? item.contents ?? [];
  const images = item.Images ?? item.images ?? [];
  const alternateIds = item.AlternateIds ?? item.alternateIds ?? [];
  return {
    catalogItemId: item.Id ?? item.id ?? null,
    pieceId: identity.uuid ?? identity.Uuid ?? item.uuid ?? item.UUID ?? null,
    packId: identity.uuid ?? identity.Uuid ?? null,
    pieceType: display.pieceType ?? display.PieceType ?? item.pieceType ?? null,
    title: getTitle(item),
    contentType: item.ContentType ?? item.contentType ?? null,
    creator: display.creatorName ?? display.CreatorName ?? null,
    alternateIds: alternateIds.map((x) => ({ type: x.Type ?? x.type ?? null, value: x.Value ?? x.value ?? null })),
    images: Array.isArray(images) ? images.map((x) => ({
      id: x.Id ?? x.id ?? null,
      type: x.Type ?? x.type ?? null,
      tag: x.Tag ?? x.tag ?? null,
      urlHost: urlHost(x.Url ?? x.url ?? '')
    })) : [],
    contents: Array.isArray(contents) ? contents.map((x) => ({
      id: x.Id ?? x.id ?? null,
      type: x.Type ?? x.type ?? null,
      tags: x.Tags ?? x.tags ?? [],
      minClientVersion: x.MinClientVersion ?? x.minClientVersion ?? null,
      maxClientVersion: x.MaxClientVersion ?? x.maxClientVersion ?? null,
      binaryUrlAvailable: Boolean(x.Url ?? x.url),
      binaryUrlHost: urlHost(x.Url ?? x.url ?? '')
    })) : [],
    interpretation: {
      catalogBinaryContentAvailable: Array.isArray(contents) && contents.some((x) => Boolean(x.Url ?? x.url)),
      catalogBinaryContentCount: Array.isArray(contents) ? contents.length : 0,
      catalogContentIsNativePersonaTexture: 'Unknown until the content Type and actual file format are identified.',
      nativeTextureAvailable: false,
      nativeGeometryAvailable: false,
      note: 'Full CDN URLs are deliberately redacted. Catalog content metadata does not by itself prove that a file is a player-renderable Persona texture or geometry.'
    }
  };
}

async function fetchItem(args) {
  const token = process.env[args.tokenEnv];
  if (!token) throw new Error(`No ${args.tokenEnv} environment variable. Use --from FILE, or set a valid PlayFab Entity Token locally. Do not share the token in chat or commit it.`);
  const titleId = String(args.titleId).toLowerCase();
  if (!/^[a-z0-9]{3,16}$/.test(titleId)) throw new Error('Invalid PlayFab title ID format.');
  const response = await fetch(`https://${titleId}.playfabapi.com/Catalog/GetItems`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'X-EntityToken': token },
    body: JSON.stringify({ Ids: [args.id] })
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message = body?.errorMessage ?? body?.error ?? `HTTP ${response.status}`;
    throw new Error(`PlayFab Catalog/GetItems failed: ${message}`);
  }
  return unwrapItems(body);
}

const args = parseArgs(process.argv.slice(2));
let items;
if (args.from) items = unwrapItems(JSON.parse(readFileSync(path.resolve(args.from), 'utf8')));
else items = await fetchItem(args);
const found = items.find((item) => itemMatches(item, args.id));
if (!found) throw new Error(`Catalog item not found in response: ${args.id}`);
const report = summarizeItem(found);
const output = JSON.stringify(report, null, 2);
if (args.output) writeFileSync(path.resolve(args.output), `${output}\n`);
console.log(output);
