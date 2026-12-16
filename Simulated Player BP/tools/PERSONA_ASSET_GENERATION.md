# Persona Hair/Eyes catalog and content investigation

This add-on ships an offline index of Persona piece identifiers. The public Bedrock-Persona mirror supplies normalized catalog metadata and thumbnail URLs, but its normalizer does **not** retain the PlayFab `Contents` array.

## What the identifiers do

- `pieceId` is the UUID stored in `DisplayProperties.packIdentity[0].uuid`.
- `catalogItemId` is the PlayFab Catalog item's `Id`.
- `offerId` is a Marketplace/offer identifier when present in the display properties or alternate IDs.

These are lookup keys, not encoded images. A UUID cannot be decoded into a PNG.

## New content metadata inspection

PlayFab Economy v2 CatalogItem objects may include a `Contents` array. Each content record exposes an ID, type, tags, client-version limits, and a CDN URL for the catalog binary. The URL is deliberately redacted by our inspector because it may be temporary or signed, and catalog content is not automatically a renderable Persona texture.

The official `Catalog/GetItems` endpoint requires an Entity Token. To inspect an item you are authorized to query, either save a full GetItems response locally and run:

```sh
node tools/inspectPersonaCatalogItem.mjs --from full-getitems-response.json --id <catalog-item-id>
```

Or set your own valid PlayFab Entity Token in the environment (do not paste it into chat, source files, or a shared add-on) and run:

```sh
PLAYFAB_ENTITY_TOKEN='<your-local-token>' node tools/inspectPersonaCatalogItem.mjs --id <catalog-item-id>
```

The tool only reads item metadata. It does not download or redistribute catalog binaries. Output includes `Contents[].Type`, `Tags`, version limits, and whether a binary URL exists, plus its host. The `Type` still needs to be identified before anyone can conclude that a file is a native Persona texture or geometry.

## Direct Persona binary download and ZIP inspection (v1.0.21 tool)

The new `downloadPersonaContent.mjs` adapts the useful part of the public Cosmetics importer: it performs a real HTTP **GET** of the catalog `Contents[].Url`, reads the response with a size cap, and validates the ZIP central directory before saving it. It does not use `HEAD`, rewrite the CDN URL, change game files, or alter ownership/entitlements. The implementation is based on the general GET-and-validate approach visible in [Cosmetics' importer](https://github.com/Chlna6666/Cosmetics/blob/main/scripts/import_cosmos.py), but is independently written for a saved PlayFab CatalogItem response.

First save the complete `Catalog/GetItems` response as a local JSON file. Then run (Node.js 18 or newer):

```sh
node tools/downloadPersonaContent.mjs --from full-getitems-response.json --id 7afa67fb-0c11-49ae-964f-dc03d9fa0868 --content-id 65389979-cec0-440b-bf32-bfa0c9e97575
```

The tool uses the exact URL in that content record. It does not try alternate CDN hostnames or manufacture a replacement URL. It follows up to five HTTPS redirects, accepts Xbox Live / PlayFab hosts by default, caps downloads at 64 MiB, and redacts the full URL from its report. If a trusted CDN redirect uses another hostname, add that exact host explicitly with `--allow-redirect-host <hostname>`.

A successful ZIP is saved under `persona-content-downloads/` along with a JSON report containing the HTTP status, response host, byte count, SHA-256, ZIP entries, and any readable `manifest.json` / `contents.json` summaries. It checks for likely texture/geometry filenames and a `persona_piece` manifest module, but those clues do **not** prove Minecraft will accept the file or that it is a player hair/eye texture. ZIP64 directories are reported as unsupported by this lightweight inspector.

To inspect a ZIP you already have locally without making a network request:

```sh
node tools/downloadPersonaContent.mjs --inspect-zip ./some-persona-content.zip
```

The tool only downloads the binary referenced by the catalog response you supply. It does not request or store an Entity Token, alter Microsoft account inventory, bypass ownership checks, generate signatures, or write to Minecraft's premium cache.

## Generator

Run from the behavior pack folder:

```sh
node tools/generatePersonaPieces.mjs --from tools/persona_catalog_seed.json
```

For a full raw PlayFab response, use `--from <file>` instead. The generator preserves safe content metadata (type/tags/version/URL host) in `PersonaAssetIndex.js`, but never puts the full CDN URL into the shipped add-on.

## Current limitation

The bundled offline seed contains piece identifiers and types only. The catalog mirror's normalized `items.json` contains titles/creator/rarity/keywords/thumbnail metadata but omits `Contents`. We cannot determine whether a specific hair/eye item has an associated binary payload until a full authenticated `Catalog/GetItems` response for that item is available. No attempt is made to bypass PlayFab authentication or marketplace entitlements.
