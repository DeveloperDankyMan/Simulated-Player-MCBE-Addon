import { InventoryUtil } from "../utils/InventoryUtil.js";

/**
 * The brain's inventory API, backed by a player's real container.
 *
 * The pack's inventory component only ever attaches to mobs, so on a simulated
 * player every inventory read returned nothing: crafting, eating, throwing and
 * chest work silently did nothing. This adapter gives the same methods over the
 * player's own 36 slots, which is where the items actually are.
 */
export class PlayerInventoryAdapter {
    static #cache = new Map();

    static get(entity) {
        if (!entity?.id) return undefined;
        let adapter = this.#cache.get(entity.id);
        if (!adapter || adapter.entity !== entity) {
            adapter = new PlayerInventoryAdapter(entity);
            this.#cache.set(entity.id, adapter);
        }
        return adapter;
    }

    constructor(entity) {
        this.entity = entity;
    }

    get container() {
        try {
            return InventoryUtil.getContainer(this.entity);
        } catch {
            return undefined;
        }
    }

    get size() {
        return this.container?.size ?? 0;
    }

    get slots() {
        const container = this.container;
        if (!container) return [];
        const slots = new Array(container.size);
        for (let slot = 0; slot < container.size; slot++) slots[slot] = container.getItem(slot);
        return slots;
    }

    refreshSlots() {
        // The container is the source of truth, so there is nothing to sync.
    }

    // #region Reading

    getSlot(slot) {
        return this.container?.getItem(slot);
    }

    findItemType(typeId) {
        const container = this.container;
        if (!container) return undefined;
        for (let slot = 0; slot < container.size; slot++) {
            const item = container.getItem(slot);
            if (item?.typeId === typeId) return item;
        }
        return undefined;
    }

    countItemType(typeId) {
        const container = this.container;
        if (!container) return 0;
        let count = 0;
        for (let slot = 0; slot < container.size; slot++) {
            const item = container.getItem(slot);
            if (item?.typeId === typeId) count += item.amount;
        }
        return count;
    }

    countItemTypeOfFamily(family) {
        const container = this.container;
        if (!container) return 0;
        let count = 0;
        for (let slot = 0; slot < container.size; slot++) {
            const item = container.getItem(slot);
            if (item?.typeId?.includes(family)) count += item.amount;
        }
        return count;
    }

    hasItemType(typeId) {
        return this.findItemType(typeId) !== undefined;
    }

    hasItemStack(itemStack) {
        return this.countItemType(itemStack?.typeId) >= (itemStack?.amount ?? 1);
    }

    hasSpaceForItemStack(itemStack) {
        const container = this.container;
        if (!container) return false;
        const max = itemStack?.maxAmount ?? 64;
        let remaining = itemStack?.amount ?? 1;
        for (let slot = 0; slot < container.size; slot++) {
            const existing = container.getItem(slot);
            if (!existing) return true;
            if (existing.typeId !== itemStack?.typeId) continue;
            remaining -= max - existing.amount;
            if (remaining <= 0) return true;
        }
        return false;
    }

    // #region Writing

    giveItem(itemStack) {
        const container = this.container;
        if (!container || !itemStack) return undefined;
        try {
            return container.addItem(itemStack);
        } catch {
            return itemStack;
        }
    }

    addItem(itemStack) {
        return this.giveItem(itemStack);
    }

    setSlot(slot, itemStack) {
        this.container?.setItem(slot, itemStack);
    }

    clearSlot(slot) {
        this.setSlot(slot, undefined);
    }

    removeItem(itemStack) {
        InventoryUtil.removeItem(this.entity, itemStack);
    }

    depositSlotToContainer(slot, container, count) {
        return InventoryUtil.transferItemAmount(this.container, slot, container, count);
    }

    depositItemStackToContainerSlot(itemStack, container, toSlot) {
        return InventoryUtil.tryMoveItemToContainer(this.entity, itemStack, toSlot, container);
    }

    withdrawFromContainerSlot(source, slot, count) {
        return InventoryUtil.transferItemAmount(source, slot, this.container, count);
    }

    mergeAndCompact() {
        // A container manages its own stacking; nothing to do here.
    }
}
