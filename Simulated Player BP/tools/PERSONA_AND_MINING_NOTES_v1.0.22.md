# Persona base pieces and mining recovery — v1.0.22

## Built-in Body/Skeleton source

The generator now reads `tools/persona-base-pieces.json`, a structured extraction of the user's v14 archive at:

`brarchive-tool/persona-extracted/pieces/body/`

The corresponding built-in resource pack manifest identifies pack UUID `2099de18-429a-465a-a49b-fc4710a17bb3`. These are default pieces, so the generated `PlayerPersonaPiece` records use `isDefaultPiece: true` and an empty `productId`. Their actual piece UUIDs come from each extracted `.meta.json`, not a catalog thumbnail or a generated placeholder.

| Variant | Body piece UUID | Skeleton piece UUID |
|---|---|---|
| smaller | `c3ea4527-e2d7-4aae-86a4-0bb3d1b98d84` | `142782c6-93bb-4e5a-af32-df6cd4164dca` |
| small | `98ec3d94-064e-493f-b251-04761563c5a8` | `05539998-c08b-408f-9211-4f42fd8bebc1` |
| medium | `1042557f-d1f9-44e3-ba78-f404e8fb7363` | `8f96d1f8-e9bb-40d2-acc8-eb79746c5d7c` |
| tall | `7b75b1d1-1ff6-4ca7-a8d8-49e5f3b3ff97` | `b6e896c8-a385-4284-b1f3-94696698d1e8` |

`generatePersonaPieces.mjs` includes these eight entries in `PersonaPieces.js` on every generation and emits `PersonaBasePieces.js` with the paired variant/geometry-source metadata. It also recognizes `persona_body` and `persona_skeleton` in catalog inputs. The extracted geometry and body maps are retained under `tools/persona-base-geometry/` for inspection; the game still performs native Persona rendering.

`PersonaAlt.randomSkinData()` preserves an existing Body and chooses the Skeleton for that same known variant. If the current skin has no Body, it selects one of the four bundled default Body/Skeleton pairs. It does not randomly mismatch the four rigs.

## Stone/progression stack-overflow investigation

The code contained a risky synchronous failure cycle:

1. A mining child could fail and `GoMiningProcedure` propagated `onFailure` immediately.
2. `ProgressAgesProcedure.onSubstateFailure()` immediately re-entered the mining procedure from inside that signal callback.
3. `GoMiningProcedure.createMemory()` returned `undefined` when no target was held, so an older persisted target id could remain in the state store. On re-entry, that stale feature could be restored and fail again.

This was a concrete source-level recursion hazard around mining/progression failure, not a runtime stack trace from a live world. The fix in v1.0.22 clears a failed target before propagating failure, explicitly persists `{ targetId: null }`, filters invalid/out-of-range features, exits the failed child, and defers the parent's retry to a later active tick with a bounded 20–100 tick backoff. Unknown missing-ingredient mappings now safely fall back to the current age's normal resource target.

The JavaScript files pass Node syntax checks. The Minecraft runtime behavior still needs an in-world playtest; this package does not claim that a live stone-age stack overflow has been reproduced or confirmed fixed without that playtest.
