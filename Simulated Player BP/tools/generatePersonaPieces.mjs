#!/usr/bin/env node
/**
 * generatePersonaPieces.mjs
 *
 * Refresh the runtime PlayerPersonaPiece pool AND a separate Hair/Eyes catalog
 * metadata index. The latter resolves identifiers to catalog metadata and
 * preview thumbnails; it does NOT contain native Persona PNG textures or geometry.
 *
 * Source mirror: https://github.com/Daniel-Ric/Bedrock-Persona
 * Its normalized `image` field is selected from an Images entry marked Thumbnail
 * (fallback: first catalog image). Treat it as a preview only.
 * Full PlayFab GetItems responses may include Contents; their metadata is preserved
 * but URLs are redacted and no proprietary binary is downloaded.
 *
 * Usage (run from the behavior pack folder):
 *   node tools/generatePersonaPieces.mjs
 *   node tools/generatePersonaPieces.mjs --check
 *   node tools/generatePersonaPieces.mjs --from FILE
 *   node tools/generatePersonaPieces.mjs --source URL
 *   node tools/inspectPersonaAsset.mjs <piece-uuid|catalog-item-id|offer-id>
 */
import { writeFileSync, readFileSync, existsSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const PACK_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DEFAULT_SOURCE = 'https://raw.githubusercontent.com/Daniel-Ric/Bedrock-Persona/refs/heads/main/data/persona_piece/items.json';
const DEFAULT_PIECES_OUT = path.join(PACK_ROOT, 'scripts/data/PersonaPieces.js');
const DEFAULT_ASSET_OUT = path.join(PACK_ROOT, 'scripts/data/PersonaAssetIndex.js');
const DEFAULT_GALLERY_OUT = path.join(PACK_ROOT, 'tools/personaAssetGallery.html');
const DEFAULT_BASE_SOURCE = path.join(PACK_ROOT, 'tools/persona-base-pieces.json');
const DEFAULT_BASE_OUT = path.join(PACK_ROOT, 'scripts/data/PersonaBasePieces.js');
const HEADER = '// Auto-generated from Bedrock-Persona catalog metadata plus bundled built-in Persona base pieces. Do not edit by hand.';

const TYPE_MAP = {
  persona_head: 'Head', persona_top: 'Top', persona_high_pants: 'HighPants',
  persona_feet: 'Feet', persona_bottom: 'Bottom', persona_dress: 'Dress',
  persona_hand: 'Hands', persona_hood: 'Hood', persona_capes: 'Capes',
  persona_face_accessory: 'FaceAccessory', persona_outerwear: 'Outerwear',
  persona_back: 'Back', persona_eyes: 'Eyes', persona_legs: 'Legs',
  persona_hair: 'Hair', persona_arms: 'Arms', persona_skin: 'Skin',
  persona_mouth: 'Mouth', persona_facial_hair: 'FacialHair',
  persona_body: 'Body', persona_skeleton: 'Skeleton',
};

function parseArgs(argv) {
  const args = {
    check: false, from: null, source: DEFAULT_SOURCE,
    piecesOut: DEFAULT_PIECES_OUT, assetOut: DEFAULT_ASSET_OUT,
    galleryOut: DEFAULT_GALLERY_OUT, gallery: true,
    baseSource: DEFAULT_BASE_SOURCE, baseOut: DEFAULT_BASE_OUT,
  };
  for (let i = 0; i < argv.length; i++) {
    const flag = argv[i];
    if (flag === '--check') args.check = true;
    else if (flag === '--from') args.from = argv[++i];
    else if (flag === '--source') args.source = argv[++i];
    else if (flag === '--out') args.piecesOut = path.resolve(argv[++i]);
    else if (flag === '--asset-out') args.assetOut = path.resolve(argv[++i]);
    else if (flag === '--gallery-out') args.galleryOut = path.resolve(argv[++i]);
    else if (flag === '--base-source') args.baseSource = path.resolve(argv[++i]);
    else if (flag === '--base-out') args.baseOut = path.resolve(argv[++i]);
    else if (flag === '--no-gallery') args.gallery = false;
    else if (flag === '-h' || flag === '--help') {
      console.log('Options: --check --from FILE --source URL --out FILE --asset-out FILE --gallery-out FILE --base-source FILE --base-out FILE --no-gallery');
      process.exit(0);
    } else {
      throw new Error(`Unknown argument: ${flag}`);
    }
  }
  if (args.from && !existsSync(path.resolve(args.from))) throw new Error(`Input file not found: ${args.from}`);
  return args;
}

async function loadItems(args) {
  let value;
  if (args.from) {
    value = JSON.parse(readFileSync(path.resolve(args.from), 'utf8'));
  } else {
    process.stderr.write(`Fetching public catalog metadata from ${args.source} ...\n`);
    const response = await fetch(args.source, { headers: { 'accept': 'application/json' } });
    if (!response.ok) throw new Error(`HTTP ${response.status} while fetching ${args.source}`);
    value = await response.json();
  }
  if (Array.isArray(value)) return value;
  if (Array.isArray(value?.items)) return value.items;
  if (Array.isArray(value?.data?.Items)) return value.data.Items;
  throw new TypeError('Catalog input must be an array or an object containing items / data.Items.');
}

function firstValue(...values) {
  return values.find((value) => value !== undefined && value !== null && value !== '');
}

function cleanHttpsUrl(value) {
  if (typeof value !== 'string' || !value.trim()) return null;
  try {
    const parsed = new URL(value.trim());
    return parsed.protocol === 'https:' ? parsed.href : null;
  } catch { return null; }
}

function getThumbnail(item) {
  const direct = cleanHttpsUrl(item.image ?? item.Image ?? item.thumbnail ?? item.Thumbnail);
  if (direct) return direct;
  const images = item.Images ?? item.images ?? [];
  if (!Array.isArray(images)) return null;
  const preferred = images.find((entry) =>
    String(entry?.Type ?? entry?.type ?? '').toLowerCase() === 'thumbnail' ||
    String(entry?.Tag ?? entry?.tag ?? '').toLowerCase() === 'thumbnail'
  );
  const selected = preferred ?? images[0];
  return cleanHttpsUrl(selected?.Url ?? selected?.url);
}

function normalizeItem(item) {
  const display = item.DisplayProperties ?? item.displayProperties ?? {};
  const identity = display.packIdentity?.[0] ?? display.PackIdentity?.[0] ?? {};
  const uuid = firstValue(item.uuid, item.UUID, identity.uuid, identity.Uuid, item.Id, item.id);
  const catalogItemId = firstValue(item.id, item.Id);
  const rawPieceType = firstValue(item.pieceType, item.PieceType, display.pieceType, display.PieceType);
  const type = TYPE_MAP[String(rawPieceType ?? '').toLowerCase()] ?? null;
  if (!uuid || !type) return null;

  const titleObject = item.Title ?? item.title ?? {};
  const title = typeof titleObject === 'string'
    ? titleObject
    : firstValue(titleObject.neutral, titleObject.NEUTRAL, titleObject.Neutral, titleObject.en, titleObject.EN, '');
  const keywordsObject = item.Keywords ?? item.keywords ?? {};
  const keywords = Array.isArray(keywordsObject)
    ? keywordsObject
    : firstValue(keywordsObject.neutral?.Values, keywordsObject.NEUTRAL?.Values,
        keywordsObject.Neutral?.Values, keywordsObject.Values, []);
  const alternateIds = item.AlternateIds ?? item.alternateIds ?? [];
  const offerAlternate = Array.isArray(alternateIds)
    ? alternateIds.find((entry) => /offer/i.test(String(entry?.Type ?? entry?.type ?? '')))
    : null;
  const offerId = firstValue(item.offerId, item.OfferId, display.offerId, display.OfferId,
    offerAlternate?.Value, offerAlternate?.value) ?? null;
  const contents = item.Contents ?? item.contents ?? [];
  const contentMetadata = Array.isArray(contents) ? contents.map((entry) => {
    const rawUrl = firstValue(entry?.Url, entry?.url);
    let urlHost = null;
    if (typeof rawUrl === 'string') {
      try { urlHost = new URL(rawUrl).hostname; } catch { /* malformed URLs are not retained */ }
    }
    const tags = firstValue(entry?.Tags, entry?.tags, []);
    return {
      id: firstValue(entry?.Id, entry?.id) ?? null,
      type: firstValue(entry?.Type, entry?.type) ?? null,
      tags: Array.isArray(tags) ? tags.map(String) : [],
      minClientVersion: firstValue(entry?.MinClientVersion, entry?.minClientVersion) ?? null,
      maxClientVersion: firstValue(entry?.MaxClientVersion, entry?.maxClientVersion) ?? null,
      binaryUrlAvailable: Boolean(rawUrl),
      binaryUrlHost: urlHost,
    };
  }) : [];
  const images = item.Images ?? item.images ?? [];
  const imageMetadata = Array.isArray(images) ? images.map((entry) => ({
    id: firstValue(entry?.Id, entry?.id) ?? null,
    type: firstValue(entry?.Type, entry?.type) ?? null,
    tag: firstValue(entry?.Tag, entry?.tag) ?? null,
    url: cleanHttpsUrl(firstValue(entry?.Url, entry?.url))
  })) : [];

  return {
    piece: {
      id: String(uuid),
      packId: String(firstValue(item.packId, identity.uuid, identity.Uuid, uuid)),
      productId: String(firstValue(catalogItemId, item.productId, item.ProductId, '')),
      type,
    },
    asset: {
      pieceId: String(uuid),
      packId: String(firstValue(item.packId, identity.uuid, identity.Uuid, uuid)),
      catalogItemId: catalogItemId == null ? null : String(catalogItemId),
      offerId,
      type,
      pieceType: String(rawPieceType),
      title: String(title ?? ''),
      creatorName: firstValue(item.creatorName, item.CreatorName, display.creatorName, display.CreatorName) ?? null,
      rarity: firstValue(item.rarity, item.Rarity, display.rarity, display.Rarity) ?? null,
      keywords: Array.isArray(keywords) ? keywords.map(String) : [],
      price: firstValue(item.price, item.Price, display.price, display.Price) ?? null,
      purchasable: firstValue(item.purchasable, item.Purchasable, display.purchasable, display.Purchasable) ?? null,
      contentType: firstValue(item.contentType, item.ContentType) ?? null,
      creationDate: firstValue(item.creationDate, item.CreationDate) ?? null,
      lastModifiedDate: firstValue(item.lastModifiedDate, item.LastModifiedDate) ?? null,
      previewUrl: getThumbnail(item),
      previewKind: 'catalog_thumbnail',
      previewImages: imageMetadata,
      catalogContents: contentMetadata,
      catalogBinaryContentCount: contentMetadata.filter((entry) => entry.binaryUrlAvailable).length,
      catalogBinaryContentAvailable: contentMetadata.some((entry) => entry.binaryUrlAvailable),
      // Catalog binary files are not automatically render textures or geometry.
      // The metadata inspector must classify a file before we make that claim.
      textureUrl: null,
      geometryUrl: null,
      nativeTextureAvailable: false,
      nativeGeometryAvailable: false,
    },
  };
}

function loadBasePieceData(filePath) {
  if (!existsSync(filePath)) throw new Error(`Built-in Persona base-piece metadata not found: ${filePath}`);
  const value = JSON.parse(readFileSync(filePath, 'utf8'));
  if (!value?.builtInPackId || !value?.variants || typeof value.variants !== 'object') {
    throw new TypeError('Base-piece metadata must contain builtInPackId and variants.');
  }
  const basePieces = [];
  const runtimeVariants = {};
  for (const [variant, pair] of Object.entries(value.variants)) {
    if (!pair?.body?.id || !pair?.skeleton?.id) {
      throw new TypeError(`Body/skeleton metadata is incomplete for variant: ${variant}`);
    }
    const body = {
      id: String(pair.body.id), packId: String(value.builtInPackId),
      productId: '', type: 'Body', isDefaultPiece: true,
    };
    const skeleton = {
      id: String(pair.skeleton.id), packId: String(value.builtInPackId),
      productId: '', type: 'Skeleton', isDefaultPiece: true,
    };
    basePieces.push(body, skeleton);
    runtimeVariants[variant] = {
      body, skeleton,
      bodyName: pair.body.name ?? variant,
      skeletonName: pair.skeleton.name ?? `${variant}_skeleton`,
      bodyGeometrySources: pair.body.geometrySources ?? [],
      skeletonGeometrySources: pair.skeleton.geometrySources ?? [],
    };
  }
  return { basePieces, runtimeVariants, builtInPackId: String(value.builtInPackId) };
}

function baseModuleText(baseData) {
  return `// Auto-generated from the built-in Persona pack metadata bundled with this project.\n` +
    `export const PERSONA_BUILTIN_PACK_ID = ${JSON.stringify(baseData.builtInPackId)};\n` +
    `export const PERSONA_BODY_SKELETON_VARIANTS = ${JSON.stringify(baseData.runtimeVariants, null, 2)};\n`;
}

function writeText(filePath, content, checkOnly) {
  const existing = existsSync(filePath) ? readFileSync(filePath, 'utf8') : null;
  if (existing === content) return false;
  if (!checkOnly) {
    mkdirSync(path.dirname(filePath), { recursive: true });
    writeFileSync(filePath, content);
  }
  return true;
}

function mapCatalog(items, basePieces = []) {
  const pieces = [];
  const assetsById = new Map();
  const skipped = [];
  for (const item of items) {
    const normalized = normalizeItem(item);
    if (!normalized) { skipped.push(item); continue; }
    pieces.push(normalized.piece);
    if (normalized.piece.type === 'Hair' || normalized.piece.type === 'Eyes') {
      assetsById.set(normalized.asset.pieceId, normalized.asset);
    }
  }
  // Stable order, with no duplicate piece UUIDs.
  // Built-in Body/Skeleton records override any duplicate metadata-only catalog rows.
  const uniquePieces = [...new Map([...pieces, ...basePieces].map((piece) => [piece.id, piece])).values()];
  const assets = [...assetsById.values()].sort((a, b) =>
    a.type.localeCompare(b.type) || a.title.localeCompare(b.title) || a.pieceId.localeCompare(b.pieceId)
  );
  return { pieces: uniquePieces, assets, skipped };
}

function readExportedArray(filePath) {
  if (!existsSync(filePath)) return null;
  const source = readFileSync(filePath, 'utf8');
  const match = source.match(/export\s+default\s+(\[[\s\S]*\])\s*;?\s*$/);
  if (!match) return null;
  try { return JSON.parse(match[1]); } catch { return null; }
}

function moduleText(label, value) {
  return `${HEADER}\n// ${label}\nexport default ${JSON.stringify(value, null, 2)};\n`;
}

function writeModule(filePath, label, value, checkOnly) {
  const content = moduleText(label, value);
  const existing = existsSync(filePath) ? readFileSync(filePath, 'utf8') : null;
  if (existing === content) return false;
  if (!checkOnly) {
    mkdirSync(path.dirname(filePath), { recursive: true });
    writeFileSync(filePath, content);
  }
  return true;
}

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (char) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[char]);
}

function galleryHtml(assets) {
  const cards = assets.map((asset) => {
    const image = asset.previewUrl
      ? `<img src="${escapeHtml(asset.previewUrl)}" alt="" loading="lazy" referrerpolicy="no-referrer">`
      : '<div class="no-image">No catalog preview</div>';
    return `<article><div class="preview">${image}</div><div class="meta"><b>${escapeHtml(asset.title || asset.type)}</b><small>${escapeHtml(asset.type)} · ${escapeHtml(asset.creatorName || 'Unknown creator')}</small><code>Piece UUID: ${escapeHtml(asset.pieceId)}</code><code>Catalog item: ${escapeHtml(asset.catalogItemId || '—')}</code><code>Offer ID: ${escapeHtml(asset.offerId || '—')}</code><code>Catalog binary content records: ${asset.catalogBinaryContentCount ?? 0}</code><a href="${escapeHtml(asset.previewUrl || '#')}" target="_blank" rel="noopener">Open catalog preview</a></div></article>`;
  }).join('\n');
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Persona Hair & Eyes Catalog</title><style>body{font:15px system-ui;background:#151515;color:#eee;margin:0;padding:24px}h1{margin:0 0 8px}p{color:#aaa}main{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:14px}article{background:#242424;border:1px solid #444;border-radius:10px;overflow:hidden}.preview{height:190px;display:grid;place-items:center;background:#101010}.preview img{max-width:100%;max-height:100%;object-fit:contain}.no-image{color:#888}.meta{padding:12px;display:grid;gap:6px}small{color:#bbb}code{font-size:11px;overflow-wrap:anywhere;color:#ccc}a{color:#8bc7ff}</style></head><body><h1>Persona Hair & Eyes Catalog</h1><p>${assets.length} metadata records. Images are catalog thumbnails. Catalog binary content records are listed separately and are not assumed to be native textures or geometry.</p><main>${cards}</main></body></html>`;
}

const args = parseArgs(process.argv.slice(2));
const rawItems = await loadItems(args);
const baseData = loadBasePieceData(args.baseSource);
const { pieces, assets, skipped } = mapCatalog(rawItems, baseData.basePieces);
const currentPieces = readExportedArray(args.piecesOut);
const currentAssets = readExportedArray(args.assetOut);
const piecesChanged = writeModule(args.piecesOut, 'PlayerPersonaPiece records', pieces, args.check);
const assetsChanged = writeModule(args.assetOut, 'Hair/Eyes catalog metadata; previewUrl is not a texture', assets, args.check);
const baseText = baseModuleText(baseData);
const baseChanged = writeText(args.baseOut, baseText, args.check);
const previewCount = assets.filter((asset) => asset.previewUrl).length;

console.log(`Persona catalog: ${pieces.length} recognized pieces including ${baseData.basePieces.length} built-in Body/Skeleton records; ${assets.length} Hair/Eyes metadata records.`);
console.log(`Hair: ${assets.filter((asset) => asset.type === 'Hair').length}; Eyes: ${assets.filter((asset) => asset.type === 'Eyes').length}.`);
const contentCount = assets.filter((asset) => asset.catalogBinaryContentAvailable).length;
console.log(`Catalog preview URLs: ${previewCount}/${assets.length}. Hair/Eyes entries with catalog binary content URLs: ${contentCount}/${assets.length}.`);
console.log('Catalog content URLs are metadata only; this generator does not download or redistribute binary marketplace assets.');
if (skipped.length) console.log(`Skipped ${skipped.length} unrecognized/non-piece records.`);
if (args.check) {
  const equalPieces = JSON.stringify(currentPieces) === JSON.stringify(pieces);
  const equalAssets = JSON.stringify(currentAssets) === JSON.stringify(assets);
  const currentBase = existsSync(args.baseOut) ? readFileSync(args.baseOut, 'utf8') : null;
  const equalBase = currentBase === baseText;
  console.log(`--check: PersonaPieces.js ${equalPieces ? 'unchanged' : 'would change'}; PersonaAssetIndex.js ${equalAssets ? 'unchanged' : 'would change'}; PersonaBasePieces.js ${equalBase ? 'unchanged' : 'would change'}.`);
  process.exit(equalPieces && equalAssets && equalBase ? 0 : 2);
}
if (args.gallery) {
  mkdirSync(path.dirname(args.galleryOut), { recursive: true });
  writeFileSync(args.galleryOut, galleryHtml(assets));
  console.log(`Wrote preview gallery: ${path.relative(PACK_ROOT, args.galleryOut)}`);
}
if (piecesChanged) console.log(`Updated ${path.relative(PACK_ROOT, args.piecesOut)}.`);
if (assetsChanged) console.log(`Updated ${path.relative(PACK_ROOT, args.assetOut)}.`);
if (baseChanged) console.log(`Updated ${path.relative(PACK_ROOT, args.baseOut)}.`);
