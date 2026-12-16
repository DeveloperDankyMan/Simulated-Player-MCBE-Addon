import { ItemStack } from '@minecraft/server';
import data from '../data/Recipes.js';

const TYPES = ['shaped', 'shapeless', 'stonecutter', 'furnace', 'smithing', 'brewing', 'other'];
const ns = (id) => (id.includes(':') ? id : `minecraft:${id}`);

/* ---------- parsing ---------- */

function parseIngredient(v) {
    if (!v) return null;
    if (typeof v === 'string') return { id: ns(v) };
    if (v.item) return { id: ns(v.item) };
    if (v.tag) return { tag: ns(v.tag) };
    return null;
}
const keyOf = (ing) => ing.id ?? `#${ing.tag}`;
const matches = (ing, stack) => (ing.id ? stack.typeId === ing.id : stack.hasTag(ing.tag));

/** Result of any recipe type -> { item, count } */
export function getResult(recipe) {
    const r = recipe.result ?? recipe.output;
    const first = Array.isArray(r) ? r[0] : r;
    if (!first) return null;
    if (typeof first === 'string') return { item: ns(first), count: 1 };
    return { item: ns(first.item), count: first.count ?? 1 };
}

/** Everything a recipe consumes: [{ ingredient, count }] */
export function getRequirements(recipe) {
    const need = new Map();
    const add = (v, n = 1) => {
        const ing = parseIngredient(v);
        if (!ing) return;
        const k = keyOf(ing);
        const e = need.get(k);
        if (e) e.count += n;
        else need.set(k, { ingredient: ing, count: n });
    };

    if (recipe.pattern && recipe.key) {
        for (const ch of recipe.pattern.join('')) {
            if (ch !== ' ' && recipe.key[ch]) add(recipe.key[ch]);
        }
    }
    for (const i of recipe.ingredients ?? []) add(i, i.count ?? 1);
    if (recipe.input) add(recipe.input, recipe.input.count ?? 1);
    for (const k of ['template', 'base', 'addition']) if (recipe[k]) add(recipe[k]);

    return [...need.values()];
}

/* ---------- lookups (indexes built lazily) ---------- */

let _all, _byResult, _byIngredient;

export const getAll = () => (_all ??= TYPES.flatMap((t) => data[t] ?? []));
export const getByType = (type) => data[type] ?? [];

export const getFurnaceRecipes = (station) =>
    getByType('furnace').filter((r) => (r.tags ?? []).includes(station));

export const findById = (id) => getAll().find((r) => r.description.identifier === ns(id));

export function findByResult(item) {
    if (!_byResult) {
        _byResult = new Map();
        for (const r of getAll()) {
            const res = getResult(r);
            if (!res) continue;
            if (!_byResult.has(res.item)) _byResult.set(res.item, []);
            _byResult.get(res.item).push(r);
        }
    }
    return _byResult.get(ns(item)) ?? [];
}

export function findByIngredient(item) {
    if (!_byIngredient) {
        _byIngredient = new Map();
        for (const r of getAll()) {
            for (const { ingredient } of getRequirements(r)) {
                const k = keyOf(ingredient);
                if (!_byIngredient.has(k)) _byIngredient.set(k, []);
                _byIngredient.get(k).push(r);
            }
        }
    }
    return _byIngredient.get(ns(item)) ?? [];
}

/** What a furnace-type station makes from an input, e.g. getSmeltResult('minecraft:beef', 'smoker') */
export function getSmeltResult(inputItem, station = 'furnace') {
    const input = ns(inputItem);
    const r = getFurnaceRecipes(station).find((rec) => parseIngredient(rec.input)?.id === input);
    return r ? getResult(r) : null;
}

/** Can this be crafted in the 2x2 inventory grid (no crafting table)? */
export function fitsInventoryGrid(recipe) {
    if (recipe.type === 'shaped') {
        return recipe.pattern.length <= 2 && recipe.pattern.every((row) => row.length <= 2);
    }
    if (recipe.type === 'shapeless') {
        return getRequirements(recipe).reduce((n, r) => n + r.count, 0) <= 4;
    }
    return false;
}

/* ---------- inventory operations ---------- */

function countOf(container, ing) {
    let total = 0;
    for (let i = 0; i < container.size; i++) {
        const s = container.getItem(i);
        if (s && matches(ing, s)) total += s.amount;
    }
    return total;
}

function removeFrom(container, ing, count) {
    for (let i = 0; i < container.size && count > 0; i++) {
        const s = container.getItem(i);
        if (!s || !matches(ing, s)) continue;
        const take = Math.min(s.amount, count);
        count -= take;
        if (take === s.amount) {
            container.setItem(i, undefined);
        } else {
            s.amount -= take;
            container.setItem(i, s);
        }
    }
}

/** What's missing: [{ key, need, have }] (empty = craftable) */
export function getMissing(container, recipe, times = 1) {
    const missing = [];
    for (const { ingredient, count } of getRequirements(recipe)) {
        const need = count * times;
        const have = countOf(container, ingredient);
        if (have < need) missing.push({ key: keyOf(ingredient), need, have });
    }
    return missing;
}

export const canCraft = (container, recipe, times = 1) =>
    getMissing(container, recipe, times).length === 0;

/**
 * Consumes ingredients and adds the result. Works for any recipe type
 * (shaped, shapeless, furnace, smithing...). Does not check station/table.
 * Returns { success, overflow } where overflow = ItemStacks that didn't fit.
 */
export function craft(container, recipe, times = 1) {
    if (!canCraft(container, recipe, times)) return { success: false, overflow: [] };

    for (const { ingredient, count } of getRequirements(recipe)) {
        removeFrom(container, ingredient, count * times);
    }

    const res = getResult(recipe);
    const overflow = [];
    if (res) {
        const max = new ItemStack(res.item, 1).maxAmount;
        let remaining = res.count * times;
        while (remaining > 0) {
            const n = Math.min(remaining, max);
            const left = container.addItem(new ItemStack(res.item, n));
            if (left) overflow.push(left);
            remaining -= n;
        }
    }
    return { success: true, overflow };
}

/** Recipes craftable right now from this container */
export function getCraftable(container, { types = ['shaped', 'shapeless'], inventoryGridOnly = false } = {}) {
    return types
        .flatMap((t) => getByType(t))
        .filter((r) => (!inventoryGridOnly || fitsInventoryGrid(r)) && canCraft(container, r));
}