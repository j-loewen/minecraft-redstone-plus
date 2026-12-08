import { Container, ItemStack, ItemType } from "@minecraft/server";

export enum SlotFilterMode {
    Only,
    Exclude
}

/**
 * Item helpers that match by item type id (ignoring lore, enchantments, ...).
 * For exact matching including item data, use the built-in `Container.find` / `contains`.
 */
export class ContainerUtils {
    /** Builds an ItemStack; returns undefined for an unknown item id. */
    private static _getItemStack(item: ItemStack | ItemType | string, amount: number = 1): ItemStack | undefined {
        if (item instanceof ItemStack) return item;

        try {
            return new ItemStack(item, amount);
        } catch {
            return undefined;
        }
    }

    private static _getTypeId(item: ItemStack | ItemType | string): string {
        if (item instanceof ItemStack) return item.typeId;
        if (item instanceof ItemType) return item.id;

        return item;
    }

    public static setItem(container: Container, slot: number, item: ItemStack | ItemType | string | undefined, amount: number = 1): boolean {
        if (amount <= 0) return false;

        if (!item) {
            container.setItem(slot, undefined);
            return true;
        }

        const itemStack = ContainerUtils._getItemStack(item, amount);
        if (!itemStack) return false;

        container.setItem(slot, itemStack);
        return true;
    }

    /** Slot indices to search, optionally filtered, with `preferredSlot` moved to the front. */
    public static getSlots(container: Container, preferredSlot?: number, slots: number[] = [], mode: SlotFilterMode = SlotFilterMode.Only): number[] {
        const res: number[] = [];

        for (let idx = 0; idx < container.size; idx++) {
            if (mode === SlotFilterMode.Only && slots.length > 0 && slots.indexOf(idx) === -1) continue;
            if (mode === SlotFilterMode.Exclude && slots.length > 0 && slots.indexOf(idx) !== -1) continue;

            if (preferredSlot !== undefined && idx === preferredSlot) {
                res.unshift(idx);
            } else {
                res.push(idx);
            }
        }

        return res;
    }

    public static getAmountOf(container: Container, item: ItemStack | ItemType | string, slots: number[] = []): number {
        const typeId = ContainerUtils._getTypeId(item);
        let amount = 0;

        for (const slot of slots.length > 0 ? slots : ContainerUtils.getSlots(container)) {
            if (slot < 0 || slot >= container.size) continue;

            const stack = container.getItem(slot);
            if (stack?.typeId === typeId) amount += stack.amount;
        }

        return amount;
    }

    public static findItem(container: Container, item: ItemStack | ItemType | string, slots: number[] = []): number | undefined {
        const typeId = ContainerUtils._getTypeId(item);

        for (const slot of slots.length > 0 ? slots : ContainerUtils.getSlots(container)) {
            if (slot < 0 || slot >= container.size) continue;
            if (container.getItem(slot)?.typeId === typeId) return slot;
        }

        return undefined;
    }

    /** Adds the items; returns false if they did not all fit (the leftover is not added). */
    public static addItem(container: Container, item: ItemStack | ItemType | string, amount: number = 1): boolean {
        if (!item || amount <= 0) return false;
        const itemStack = ContainerUtils._getItemStack(item, amount);
        if (!itemStack) return false;

        return container.addItem(itemStack) === undefined;
    }

    /** Removes `amount` items of the type from the given slots (in order); does nothing and returns false if there aren't enough. */
    public static removeItem(container: Container, item: ItemStack | ItemType | string, amount: number = 1, slots: number[] = []): boolean {
        if (!item || amount <= 0) return false;

        const typeId = ContainerUtils._getTypeId(item);
        const searchSlots = slots.length > 0 ? slots : ContainerUtils.getSlots(container);
        if (ContainerUtils.getAmountOf(container, typeId, searchSlots) < amount) return false;

        let remaining = amount;
        for (const index of searchSlots) {
            if (remaining <= 0) break;
            if (index < 0 || index >= container.size) continue;

            const slot = container.getSlot(index);
            if (!slot.hasItem() || slot.typeId !== typeId) continue;

            const taken = Math.min(slot.amount, remaining);
            if (taken === slot.amount) {
                slot.setItem(undefined);
            } else {
                slot.amount -= taken;
            }
            remaining -= taken;
        }

        return true;
    }
}
