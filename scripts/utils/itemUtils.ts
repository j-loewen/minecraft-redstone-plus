import { ItemStack } from "@minecraft/server";

export class ItemUtils {
    /**
     * Adds a lore line; with `prefix`, replaces an existing "prefix: ..." line instead of adding a duplicate.
     * The stack is changed in place: if it came from `container.getItem()`, write it back with `setItem()`
     * (or use a `ContainerSlot`, which edits the item directly).
     */
    public static addLore(item: ItemStack, lore: string, prefix?: string): void {
        let existingLore = item.getLore();

        if (prefix) {
            existingLore = existingLore.filter((line) => !line.startsWith(`${prefix}:`));
        }

        existingLore.push(prefix ? `${prefix}: ${lore}` : lore);

        item.setLore(existingLore);
    }
}
