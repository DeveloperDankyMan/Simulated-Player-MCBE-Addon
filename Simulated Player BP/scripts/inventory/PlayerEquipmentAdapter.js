import { EntityComponentTypes, EquipmentSlot } from "@minecraft/server";

/** The player's real equipment, with the methods the brain already calls. */
export class PlayerEquipmentAdapter {
    static #cache = new Map();

    static get(entity) {
        if (!entity?.id) return undefined;
        let adapter = this.#cache.get(entity.id);
        if (!adapter || adapter.entity !== entity) {
            adapter = new PlayerEquipmentAdapter(entity);
            this.#cache.set(entity.id, adapter);
        }
        return adapter;
    }

    constructor(entity) { this.entity = entity; }

    get equippable() {
        try { return this.entity.getComponent(EntityComponentTypes.Equippable); }
        catch { return undefined; }
    }

    getSlot(slot) {
        try { return this.equippable?.getEquipment(slot) ?? null; }
        catch { return null; }
    }

    setSlot(slot, itemStack) {
        try { this.equippable?.setEquipment(slot, itemStack); } catch {}
    }

    clearSlot(slot) { this.setSlot(slot, undefined); }
    validate() {}
}
