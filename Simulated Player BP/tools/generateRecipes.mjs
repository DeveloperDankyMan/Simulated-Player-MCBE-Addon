#!/usr/bin/env node
/**
 * generateRecipes.mjs — refresh scripts/data/Recipes.js
 *
 * Source: Mojang's official bedrock-samples repository (vanilla Bedrock
 * recipe JSONs, behavior_pack/recipes/*.json).
 *   https://github.com/Mojang/bedrock-samples
 *
 * The tool downloads the repository tarball, extracts only the recipe
 * files, converts them to the pack's Recipes.js format, compares with the
 * file already in the pack and rewrites it only when the recipes changed.
 *
 * Conversion rules (matches the shipped Recipes.js exactly):
 *   { format_version, "minecraft:recipe_X": { ... } }
 *     -> { type: "X", format_version, ...body }
 *   Categories:
 *     shaped      - minecraft:recipe_shaped
 *     shapeless   - minecraft:recipe_shapeless with crafting_table tag
 *     stonecutter - minecraft:recipe_shapeless with stonecutter tag
 *     furnace     - minecraft:recipe_furnace
 *     smithing    - minecraft:recipe_smithing_* (trim/transform)
 *     brewing     - minecraft:recipe_brewing_* (mix/container)
 *     other       - anything else (currently unused)
 *   Each category is sorted by recipe identifier.
 *
 * Usage (run from the behavior pack folder):
 *   node tools/generateRecipes.mjs                  fetch latest, write if changed
 *   node tools/generateRecipes.mjs --check         only report changes, never write
 *   node tools/generateRecipes.mjs --from DIR      use a local bedrock-samples
 *                                                  checkout (behavior_pack/recipes
 *                                                  or the repo root) instead of
 *                                                  downloading
 *   node tools/generateRecipes.mjs --tarball FILE  use a downloaded tarball (.tar.gz)
 *                                                  instead of fetching it
 *   node tools/generateRecipes.mjs --source URL    use a different tarball URL
 *                                                  (default: codeload bedrock-samples main)
 */
import { writeFileSync, readFileSync, existsSync, readdirSync } from 'node:fs';
import { createGunzip } from 'node:zlib';
import { Readable } from 'node:stream';
import { pathToFileURL, fileURLToPath } from 'node:url';
import path from 'node:path';

const PACK_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DEFAULT_SOURCE = 'https://codeload.github.com/Mojang/bedrock-samples/tar.gz/refs/heads/main';
const OUT_REL = 'scripts/data/Recipes.js';
const HEADER = '// Auto-generated from Mojang/bedrock-samples@main';
const RECIPE_PATH_RE = /(^|\/)behavior_pack\/recipes\/[^/]+\.json$/;

function parseArgs(argv) {
    const args = { check: false, from: null, tarball: null, source: DEFAULT_SOURCE, out: path.join(PACK_ROOT, OUT_REL) };
    for (let i = 0; i < argv.length; i++) {
        if (argv[i] === '--check') args.check = true;
        else if (argv[i] === '--from') args.from = argv[++i];
        else if (argv[i] === '--tarball') args.tarball = argv[++i];
        else if (argv[i] === '--source') args.source = argv[++i];
        else if (argv[i] === '--out') args.out = path.resolve(argv[++i]);
        else if (argv[i] === '-h' || argv[i] === '--help') { console.log('See the header comment of this file.'); process.exit(0); }
        else { console.error(`Unknown argument: ${argv[i]}`); process.exit(1); }
    }
    return args;
}

/* ---------- recipe conversion ---------- */

function convertRecipeFile(text, fileName) {
    let json;
    try { json = JSON.parse(text); }
    catch (e) { console.warn(`  ! skipping ${fileName}: invalid JSON (${e.message})`); return null; }
    const key = Object.keys(json ?? {}).find((k) => k.startsWith('minecraft:recipe_'));
    if (!key) return null;
    const type = key.replace('minecraft:recipe_', '');
    const body = json[key];
    return { type, format_version: json.format_version, ...body };
}

function categorize(recipe) {
    switch (true) {
        case recipe.type === 'shaped': return 'shaped';
        case recipe.type === 'shapeless':
            return (recipe.tags ?? []).includes('stonecutter') ? 'stonecutter' : 'shapeless';
        case recipe.type === 'furnace': return 'furnace';
        case recipe.type.startsWith('smithing'): return 'smithing';
        case recipe.type.startsWith('brewing'): return 'brewing';
        default: return 'other';
    }
}

function buildFromFiles(entries) {
    const cats = { shaped: [], shapeless: [], stonecutter: [], furnace: [], smithing: [], brewing: [], other: [] };
    let converted = 0;
    for (const [name, text] of entries) {
        const recipe = convertRecipeFile(text, name);
        if (!recipe) continue;
        cats[categorize(recipe)].push(recipe);
        converted++;
    }
    const identifier = (r) => r.description?.identifier ?? '';
    for (const list of Object.values(cats)) list.sort((a, b) => identifier(a).localeCompare(identifier(b)));
    return { counts: converted, recipes: { source: 'Mojang/bedrock-samples@main', ...cats } };
}

/* ---------- sources: local dir or tarball ---------- */

function readLocalDir(fromDir) {
    // Accept either the repo root, a behavior_pack dir, or the recipes dir itself.
    let dir = path.resolve(fromDir);
    const candidates = [dir, path.join(dir, 'behavior_pack/recipes'), path.join(dir, 'recipes')];
    dir = candidates.find((c) => existsSync(c) && readdirSync(c).some((f) => f.endsWith('.json')));
    if (!dir) throw new Error(`No recipes folder found under ${fromDir}`);
    const files = readdirSync(dir).filter((f) => f.endsWith('.json')).sort();
    process.stderr.write(`Reading ${files.length} recipe files from ${dir} ...\n`);
    return files.map((f) => [f, readFileSync(path.join(dir, f), 'utf8')]);
}

/**
 * Minimal streaming tar reader (ustar + GNU LongLink + pax path overrides).
 * Only the file names are kept; everything else is skipped without buffering.
 */
async function* tarEntries(tarStream) {
    let buf = Buffer.alloc(0);
    let pendingName = null; // from GNU 'L' LongLink or pax "path=" record
    for await (const chunk of tarStream) {
        buf = Buffer.concat([buf, chunk]);
        while (buf.length >= 512) {
            const header = buf.subarray(0, 512);
            const rawNameField = header.toString('utf8', 0, 100).replace(/\0[\s\S]*$/, '');
            // ustar split path: 155-byte prefix field + '/' + name
            const prefixField = header.toString('utf8', 345, 500).replace(/\0[\s\S]*$/, '');
            const rawName = prefixField ? `${prefixField}/${rawNameField}` : rawNameField;
            const sizeField = header.toString('utf8', 124, 136).replace(/\0[\s\S]*$/, '').trim();
            const size = sizeField ? parseInt(sizeField, 8) : 0;
            const typeflag = String.fromCharCode(header[156] || 0x30);
            const total = 512 + Math.ceil(size / 512) * 512;
            if (buf.length < total) break;
            const data = buf.subarray(512, 512 + size);
            buf = buf.subarray(total);
            if (typeflag === 'L' || typeflag === 'K') { // GNU long name/link
                pendingName = data.toString('utf8').replace(/\0[\s\S]*$/, '');
                continue;
            }
            if (typeflag === 'x' || typeflag === 'g') { // pax extended header
                const pax = data.toString('utf8');
                const pathMatch = pax.match(/^.*? path=([^\n]*)/m);
                if (pathMatch) pendingName = pathMatch[1];
                continue;
            }
            if (typeflag === '0' || typeflag === 0x30 || typeflag === '\0' || typeflag === '7') {
                yield { name: pendingName ?? rawName, data };
            }
            pendingName = null;
        }
    }
}

async function readTarball(source) {
    let stream;
    if (source.startsWith('file:') || existsSync(source)) {
        // Local tarball (--tarball / file path): stream from disk.
        const { createReadStream } = await import('node:fs');
        stream = createReadStream(source);
    } else {
        process.stderr.write(`Downloading ${source} (this can take a minute) ...\n`);
        const res = await fetch(source, { redirect: 'follow' });
        if (!res.ok) throw new Error(`HTTP ${res.status} while fetching ${source}`);
        stream = Readable.fromWeb(res.body);
    }
    const entries = [];
    for await (const entry of tarEntries(stream.pipe(createGunzip()))) {
        if (!RECIPE_PATH_RE.test(entry.name)) continue;
        entries.push([entry.name.split('/').pop(), entry.data.toString('utf8')]);
    }
    if (!entries.length) throw new Error('No recipe files found in the tarball');
    return entries;
}

/* ---------- main ---------- */

const args = parseArgs(process.argv.slice(2));
const entries = args.from
    ? readLocalDir(args.from)
    : await readTarball(args.tarball ?? args.source);
const { counts, recipes } = buildFromFiles(entries);

const catCounts = Object.entries(recipes)
    .filter(([, v]) => Array.isArray(v))
    .map(([k, v]) => `${k} ${v.length}`).join(', ');
console.log(`Parsed ${counts} recipes (${catCounts}).`);

let existing = null;
if (existsSync(args.out)) {
    try { existing = (await import(pathToFileURL(args.out).href)).default ?? null; }
    catch (e) { console.warn(`Could not read existing ${args.out} (${e.message}); treating as missing.`); }
}

if (existing && JSON.stringify(existing) === JSON.stringify(recipes)) {
    console.log('No changes — recipes are up to date.');
    process.exit(0);
}

if (existing) {
    const idKey = (r) => `${r.description?.identifier ?? '?'}`;
    let added = 0, removed = 0, changed = 0;
    for (const cat of ['shaped', 'shapeless', 'stonecutter', 'furnace', 'smithing', 'brewing']) {
        const before = new Map((existing[cat] ?? []).map((r) => [idKey(r), r]));
        const after = new Map((recipes[cat] ?? []).map((r) => [idKey(r), r]));
        for (const [id, r] of after) {
            if (!before.has(id)) { added++; console.log(`  + ${cat}: ${id}`); }
            else if (JSON.stringify(before.get(id)) !== JSON.stringify(r)) { changed++; console.log(`  ~ ${cat}: ${id}`); }
        }
        for (const id of before.keys()) if (!after.has(id)) { removed++; console.log(`  - ${cat}: ${id}`); }
    }
    console.log(`${added} added, ${changed} changed, ${removed} removed.`);
} else {
    console.log('No previous Recipes.js found.');
}

if (args.check) {
    console.log('--check given: not writing.');
    process.exit(2);
}

const body = `${HEADER}\nexport default ${JSON.stringify(recipes, null, 2)};\n`;
writeFileSync(args.out, body);
console.log(`Wrote ${path.relative(process.cwd(), args.out)}.`);
