#!/usr/bin/env node
/**
 * Download and inspect a Persona binary referenced by an authorized PlayFab
 * Catalog/GetItems response.
 *
 * Inspired by the direct-GET + bounded-read + ZIP-signature validation pattern
 * in Chlna6666/Cosmetics/scripts/import_cosmos.py. This is an independent
 * diagnostic utility; it does not alter Minecraft, account inventory,
 * entitlements, signatures, or premium cache.
 *
 * Usage:
 *   node tools/downloadPersonaContent.mjs --from getitems.json --id <catalog-item-id>
 *   node tools/downloadPersonaContent.mjs --from getitems.json --id <catalog-item-id> --content-id <content-id>
 *   node tools/downloadPersonaContent.mjs --inspect-zip ./downloaded-content.zip
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { inflateRawSync } from 'node:zlib';

const DEFAULT_MAX_BYTES = 64 * 1024 * 1024;
const MAX_REDIRECTS = 5;
const MAX_JSON_ENTRY_BYTES = 1024 * 1024;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const TRUSTED_HOST_SUFFIXES = ['xboxlive.com', 'playfab.com'];

function parseArgs(argv) {
  const args = {
    from: null,
    id: null,
    contentId: null,
    inspectZip: null,
    outDir: 'persona-content-downloads',
    maxBytes: DEFAULT_MAX_BYTES,
    extraRedirectHosts: []
  };
  for (let i = 0; i < argv.length; i++) {
    const key = argv[i];
    if (key === '--from') args.from = argv[++i];
    else if (key === '--id') args.id = argv[++i];
    else if (key === '--content-id') args.contentId = argv[++i];
    else if (key === '--inspect-zip') args.inspectZip = argv[++i];
    else if (key === '--out-dir') args.outDir = argv[++i];
    else if (key === '--max-bytes') args.maxBytes = Number(argv[++i]);
    else if (key === '--allow-redirect-host') args.extraRedirectHosts.push(String(argv[++i] || '').toLowerCase());
    else if (key === '--help' || key === '-h') {
      console.log([
        'Usage:',
        '  node tools/downloadPersonaContent.mjs --from getitems.json --id <catalog-item-id> [--content-id <content-id>] [--out-dir DIR]',
        '  node tools/downloadPersonaContent.mjs --inspect-zip FILE',
        '',
        'The tool reads only a saved catalog response. It makes a GET to the exact HTTPS Contents[].Url.',
        'Only HTTPS Xbox Live / PlayFab URLs are accepted by default. For a documented trusted CDN redirect,',
        'add its exact hostname with --allow-redirect-host <hostname>. No token is needed.'
      ].join('\n'));
      process.exit(0);
    } else {
      throw new Error(`Unknown argument: ${key}`);
    }
  }
  if (args.inspectZip) return args;
  if (!args.from || !args.id) throw new Error('Both --from and --id are required.');
  if (args.contentId && !UUID_RE.test(args.contentId)) throw new Error('--content-id must be a UUID.');
  if (!Number.isInteger(args.maxBytes) || args.maxBytes < 1024 || args.maxBytes > 512 * 1024 * 1024) {
    throw new Error('--max-bytes must be an integer from 1024 to 536870912.');
  }
  return args;
}

function unwrapItems(value) {
  if (Array.isArray(value)) return value;
  if (Array.isArray(value?.data?.Items)) return value.data.Items;
  if (Array.isArray(value?.Items)) return value.Items;
  if (Array.isArray(value?.items)) return value.items;
  if (value?.data?.Item && typeof value.data.Item === 'object') return [value.data.Item];
  if (value?.Item && typeof value.Item === 'object') return [value.Item];
  throw new TypeError('Input must contain CatalogItem objects (GetItems/SearchItems response or an array).');
}

function hostAllowed(host, extraHosts = []) {
  const h = String(host || '').toLowerCase().replace(/\.$/, '');
  return TRUSTED_HOST_SUFFIXES.some((suffix) => h === suffix || h.endsWith(`.${suffix}`))
    || extraHosts.includes(h);
}

function safeUrlForRequest(raw, extraHosts = []) {
  let url;
  try { url = new URL(raw); } catch { throw new Error('Catalog content URL is not a valid URL.'); }
  if (url.protocol !== 'https:') throw new Error('Refusing non-HTTPS content URL.');
  if (url.username || url.password) throw new Error('Refusing a URL containing embedded credentials.');
  if (!hostAllowed(url.hostname, extraHosts)) {
    throw new Error(`Content host is not in the Xbox Live / PlayFab allowlist: ${url.hostname}`);
  }
  url.hash = '';
  return url;
}

function safeIdPart(value) {
  return String(value || 'unknown').replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 100) || 'unknown';
}

async function fetchBounded(url, maxBytes, extraHosts) {
  let current = safeUrlForRequest(url, extraHosts);
  const redirects = [];
  for (let attempt = 0; attempt <= MAX_REDIRECTS; attempt++) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 30000);
    let response;
    try {
      response = await fetch(current, {
        method: 'GET',
        redirect: 'manual',
        signal: controller.signal,
        headers: {
          'Accept': 'application/zip, application/octet-stream, */*',
          'User-Agent': 'SimulatedPlayer-PersonaContentInspector/1.0.21'
        }
      });
    } catch (error) {
      clearTimeout(timeout);
      const causeCode = error?.cause?.code ? ` (${error.cause.code})` : '';
      throw new Error(`GET failed: ${error?.name === 'AbortError' ? 'request timed out after 30 seconds' : `${error.message}${causeCode}`}`);
    }

    if ([301, 302, 303, 307, 308].includes(response.status)) {
      clearTimeout(timeout);
      const location = response.headers.get('location');
      if (!location) throw new Error(`HTTP ${response.status} redirect did not include a Location header.`);
      if (attempt === MAX_REDIRECTS) throw new Error(`Too many redirects (limit ${MAX_REDIRECTS}).`);
      const next = new URL(location, current);
      next.hash = '';
      // Each hop is revalidated; HTTPS downgrades and untrusted redirect hosts are rejected.
      current = safeUrlForRequest(next.href, extraHosts);
      redirects.push({ status: response.status, host: current.hostname });
      continue;
    }

    const contentType = response.headers.get('content-type');
    const contentLength = response.headers.get('content-length');
    if (!response.ok) {
      let preview = '';
      try { preview = (await response.text()).slice(0, 240).replace(/[\r\n\t]+/g, ' '); } catch { /* ignore */ }
      clearTimeout(timeout);
      return {
        ok: false,
        httpStatus: response.status,
        statusText: response.statusText,
        contentType,
        contentLength,
        finalHost: current.hostname,
        redirects,
        bodyPreview: preview
      };
    }

    const chunks = [];
    let total = 0;
    if (!response.body) throw new Error('HTTP response had no readable body.');
    const reader = response.body.getReader();
    while (true) {
      let readResult;
      try { readResult = await reader.read(); } catch (error) { clearTimeout(timeout); throw error; }
      const { value, done } = readResult;
      if (done) break;
      total += value.byteLength;
      if (total > maxBytes) {
        try { await reader.cancel(); } catch { /* ignore */ }
        clearTimeout(timeout);
        throw new Error(`Download exceeded the ${maxBytes}-byte safety limit.`);
      }
      chunks.push(Buffer.from(value));
    }
    clearTimeout(timeout);
    return {
      ok: true,
      httpStatus: response.status,
      statusText: response.statusText,
      contentType,
      contentLength,
      finalHost: current.hostname,
      redirects,
      bytes: Buffer.concat(chunks, total)
    };
  }
  throw new Error('Redirect handling ended unexpectedly.');
}

function findEocd(buffer) {
  const min = Math.max(0, buffer.length - 65557);
  for (let i = buffer.length - 22; i >= min; i--) {
    if (buffer.readUInt32LE(i) === 0x06054b50) return i;
  }
  return -1;
}

function parseZipDirectory(buffer) {
  const hasLocalHeader = buffer.length >= 4 && buffer.readUInt32LE(0) === 0x04034b50;
  const hasEmptyArchiveSignature = buffer.length >= 4 && buffer.readUInt32LE(0) === 0x06054b50;
  if (!hasLocalHeader && !hasEmptyArchiveSignature) {
    return { isZip: false, signature: buffer.subarray(0, 8).toString('hex'), entries: [], error: 'No ZIP local-file or empty-archive signature at byte zero.' };
  }
  const eocd = findEocd(buffer);
  if (eocd < 0) {
    return { isZip: true, directoryValid: false, entries: [], error: 'ZIP-like header found, but the end-of-central-directory record is missing (truncated, nonstandard, or ZIP64).'};
  }
  const totalEntries = buffer.readUInt16LE(eocd + 10);
  const cdSize = buffer.readUInt32LE(eocd + 12);
  let offset = buffer.readUInt32LE(eocd + 16);
  if (totalEntries === 0xffff || cdSize === 0xffffffff || offset === 0xffffffff) {
    return { isZip: true, directoryValid: false, zip64: true, entries: [], error: 'ZIP64 archive detected; this inspector currently lists classic ZIP central directories only.' };
  }
  if (offset + cdSize > buffer.length) {
    return { isZip: true, directoryValid: false, entries: [], error: 'Central-directory bounds exceed downloaded file size.' };
  }
  const entries = [];
  for (let index = 0; index < totalEntries; index++) {
    if (offset + 46 > buffer.length || buffer.readUInt32LE(offset) !== 0x02014b50) {
      return { isZip: true, directoryValid: false, entries, error: `Invalid central-directory entry at index ${index}.` };
    }
    const flags = buffer.readUInt16LE(offset + 8);
    const method = buffer.readUInt16LE(offset + 10);
    const compressedSize = buffer.readUInt32LE(offset + 20);
    const uncompressedSize = buffer.readUInt32LE(offset + 24);
    const nameLen = buffer.readUInt16LE(offset + 28);
    const extraLen = buffer.readUInt16LE(offset + 30);
    const commentLen = buffer.readUInt16LE(offset + 32);
    const localOffset = buffer.readUInt32LE(offset + 42);
    const end = offset + 46 + nameLen + extraLen + commentLen;
    if (end > buffer.length) return { isZip: true, directoryValid: false, entries, error: `Truncated central-directory metadata at entry ${index}.` };
    const nameBytes = buffer.subarray(offset + 46, offset + 46 + nameLen);
    const name = nameBytes.toString((flags & 0x0800) ? 'utf8' : 'utf8').replace(/\\/g, '/');
    entries.push({ name, method, compressedSize, uncompressedSize, encrypted: Boolean(flags & 1), localOffset });
    offset = end;
  }
  return { isZip: true, directoryValid: true, zip64: false, entries };
}

function readZipEntry(buffer, entry) {
  if (entry.encrypted) throw new Error('entry is encrypted');
  if (entry.uncompressedSize > MAX_JSON_ENTRY_BYTES) throw new Error('JSON entry exceeds the 1 MiB inspection limit');
  const start = entry.localOffset;
  if (start + 30 > buffer.length || buffer.readUInt32LE(start) !== 0x04034b50) throw new Error('invalid local-file header');
  const nameLen = buffer.readUInt16LE(start + 26);
  const extraLen = buffer.readUInt16LE(start + 28);
  const dataStart = start + 30 + nameLen + extraLen;
  const dataEnd = dataStart + entry.compressedSize;
  if (dataEnd > buffer.length) throw new Error('entry data exceeds archive bounds');
  const compressed = buffer.subarray(dataStart, dataEnd);
  if (entry.method === 0) return compressed;
  if (entry.method === 8) return inflateRawSync(compressed, { maxOutputLength: MAX_JSON_ENTRY_BYTES });
  throw new Error(`unsupported ZIP compression method ${entry.method}`);
}

function summarizeJsonEntry(buffer, entry) {
  try {
    const raw = readZipEntry(buffer, entry);
    const json = JSON.parse(raw.toString('utf8'));
    if (entry.name.toLowerCase().endsWith('manifest.json')) {
      const header = json.header ?? {};
      const modules = Array.isArray(json.modules) ? json.modules : [];
      return {
        path: entry.name,
        parsed: true,
        header: {
          name: header.name ?? null,
          uuid: header.uuid ?? null,
          version: header.version ?? null
        },
        modules: modules.map((m) => ({ type: m.type ?? null, uuid: m.uuid ?? null, version: m.version ?? null }))
      };
    }
    const keys = Object.keys(json ?? {}).slice(0, 40);
    return { path: entry.name, parsed: true, topLevelKeys: keys };
  } catch (error) {
    return { path: entry.name, parsed: false, error: error.message };
  }
}

function inspectZip(buffer) {
  const directory = parseZipDirectory(buffer);
  if (!directory.isZip || !directory.directoryValid) {
    return {
      isZip: Boolean(directory.isZip),
      directoryValid: Boolean(directory.directoryValid),
      zip64: Boolean(directory.zip64),
      entryCount: directory.entries.length,
      entries: directory.entries.slice(0, 100).map(({ name, method, compressedSize, uncompressedSize, encrypted }) => ({ name, method, compressedSize, uncompressedSize, encrypted })),
      error: directory.error ?? null,
      personaPieceModuleDetected: false,
      containsTextureFile: false,
      containsGeometryFile: false,
      jsonManifests: []
    };
  }
  const entries = directory.entries;
  const entryNames = entries.map((e) => e.name);
  const jsonTargets = entries.filter((e) => /(^|\/)(manifest|contents)\.json$/i.test(e.name));
  const jsonManifests = jsonTargets.slice(0, 8).map((entry) => summarizeJsonEntry(buffer, entry));
  let personaPieceModuleDetected = false;
  for (const entry of jsonTargets.filter((e) => /manifest\.json$/i.test(e.name)).slice(0, 4)) {
    try {
      const raw = readZipEntry(buffer, entry);
      const manifest = JSON.parse(raw.toString('utf8'));
      if ((manifest.modules ?? []).some((module) => String(module.type ?? '').toLowerCase() === 'persona_piece')) {
        personaPieceModuleDetected = true;
      }
    } catch { /* summarized above */ }
  }
  return {
    isZip: true,
    directoryValid: true,
    zip64: false,
    entryCount: entries.length,
    entries: entries.slice(0, 150).map(({ name, method, compressedSize, uncompressedSize, encrypted }) => ({ name, method, compressedSize, uncompressedSize, encrypted })),
    entriesTruncated: entries.length > 150,
    personaPieceModuleDetected,
    containsTextureFile: entryNames.some((name) => /\.(png|tga|dds|ktx2?)$/i.test(name)),
    containsGeometryFile: entryNames.some((name) => /(geometry|\.geo\.json|\.geometry)(\.|$)/i.test(name)),
    containsSignatureNamedFile: entryNames.some((name) => /signature|\.sig$|integrity/i.test(name)),
    jsonManifests
  };
}

function sha256(buffer) {
  return createHash('sha256').update(buffer).digest('hex');
}

function pickCatalogItem(items, id) {
  const query = String(id).toLowerCase();
  return items.find((item) => String(item.Id ?? item.id ?? '').toLowerCase() === query) ?? null;
}

function makeReportPath(outDir, fileBase) {
  return path.join(outDir, `${fileBase}.report.json`);
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.inspectZip) {
    const filePath = path.resolve(args.inspectZip);
    const bytes = readFileSync(filePath);
    const report = { mode: 'local-zip-inspection', file: path.basename(filePath), bytes: bytes.length, sha256: sha256(bytes), inspection: inspectZip(bytes) };
    console.log(JSON.stringify(report, null, 2));
    return;
  }

  const inputPath = path.resolve(args.from);
  const catalog = JSON.parse(readFileSync(inputPath, 'utf8'));
  const items = unwrapItems(catalog);
  const item = pickCatalogItem(items, args.id);
  if (!item) throw new Error(`Catalog item ID not found in input response: ${args.id}`);
  const contents = Array.isArray(item.Contents) ? item.Contents : (Array.isArray(item.contents) ? item.contents : []);
  if (!contents.length) throw new Error('Selected catalog item has no Contents[] array.');

  let content;
  if (args.contentId) content = contents.find((x) => String(x.Id ?? x.id ?? '').toLowerCase() === args.contentId.toLowerCase());
  else content = contents.find((x) => String(x.Type ?? x.type ?? '').toLowerCase() === 'personabinary') ?? contents[0];
  if (!content) throw new Error(`No Contents[] entry matched content ID ${args.contentId}.`);
  const contentType = content.Type ?? content.type ?? null;
  if (String(contentType ?? '').toLowerCase() !== 'personabinary') {
    throw new Error(`Refusing content Type ${JSON.stringify(contentType)}; expected personabinary.`);
  }
  const rawUrl = content.Url ?? content.url;
  if (typeof rawUrl !== 'string' || !rawUrl) throw new Error('Selected content record has no Url.');

  const catalogId = String(item.Id ?? item.id);
  const contentId = String(content.Id ?? content.id ?? 'content');
  const base = `${safeIdPart(catalogId)}__${safeIdPart(contentId)}`;
  const outputDir = path.resolve(args.outDir);
  mkdirSync(outputDir, { recursive: true });
  const reportPath = makeReportPath(outputDir, base);
  const report = {
    mode: 'catalog-content-get',
    catalogItemId: catalogId,
    contentId,
    contentType,
    pieceType: item.DisplayProperties?.pieceType ?? item.displayProperties?.pieceType ?? null,
    pieceUuid: item.DisplayProperties?.packIdentity?.[0]?.uuid ?? item.displayProperties?.packIdentity?.[0]?.uuid ?? null,
    requestedHost: null,
    requestedUrl: '[redacted]',
    httpStatus: null,
    contentTypeHeader: null,
    contentLengthHeader: null,
    finalHost: null,
    redirects: [],
    downloadedBytes: 0,
    sha256: null,
    savedFile: null,
    zipInspection: null,
    error: null
  };

  try {
    const requested = safeUrlForRequest(rawUrl, args.extraRedirectHosts);
    report.requestedHost = requested.hostname;
    const result = await fetchBounded(requested.href, args.maxBytes, args.extraRedirectHosts);
    report.httpStatus = result.httpStatus;
    report.contentTypeHeader = result.contentType;
    report.contentLengthHeader = result.contentLength;
    report.finalHost = result.finalHost;
    report.redirects = result.redirects;
    if (!result.ok) {
      report.error = `HTTP ${result.httpStatus} ${result.statusText}`;
      if (result.bodyPreview) report.errorBodyPreview = result.bodyPreview;
      writeFileSync(reportPath, `${JSON.stringify(report, null, 2)}\n`);
      console.log(JSON.stringify({ ...report, reportFile: reportPath }, null, 2));
      process.exitCode = 2;
      return;
    }
    const bytes = result.bytes;
    report.downloadedBytes = bytes.length;
    report.sha256 = sha256(bytes);
    report.zipInspection = inspectZip(bytes);
    if (!report.zipInspection.isZip || !report.zipInspection.directoryValid) {
      report.error = 'GET returned HTTP success, but the body is not a valid classic ZIP archive readable by this inspector. No .zip was saved.';
    } else {
      const zipPath = path.join(outputDir, `${base}.zip`);
      writeFileSync(zipPath, bytes);
      report.savedFile = zipPath;
    }
    writeFileSync(reportPath, `${JSON.stringify(report, null, 2)}\n`);
    console.log(JSON.stringify({ ...report, reportFile: reportPath }, null, 2));
    if (report.error) process.exitCode = 3;
  } catch (error) {
    report.error = error.message;
    writeFileSync(reportPath, `${JSON.stringify(report, null, 2)}\n`);
    console.log(JSON.stringify({ ...report, reportFile: reportPath }, null, 2));
    process.exitCode = 1;
  }
}

main().catch((error) => {
  console.error(`Persona content inspector failed: ${error.message}`);
  process.exitCode = 1;
});
