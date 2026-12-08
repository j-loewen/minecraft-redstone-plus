import { Block, BlockRaycastOptions, Direction, EntityComponentTypes, EquipmentSlot, GameMode, Player, RawMessage, system } from "@minecraft/server";
import { EntityUtils } from "./entityUtils";

export class PlayerUtils extends EntityUtils {
    public static getLookingAt(player: Player, maxDistance: number = 5): { block: Block; face: Direction } | undefined {
        const raycastOptions: BlockRaycastOptions = {
            includeLiquidBlocks: true,
            includePassableBlocks: true,
            maxDistance: maxDistance
        };

        const raycastResult = player.getBlockFromViewDirection(raycastOptions);
        if (!raycastResult) return undefined;

        return { block: raycastResult.block, face: raycastResult.face };
    }

    /** Shows an action bar message. Deferred one tick, so it is also safe to call from before-events. */
    public static setActionBar(player: Player, message: RawMessage | string): void {
        system.run(() => {
            if (player.isValid) player.onScreenDisplay.setActionBar(message);
        });
    }

    /** Shows a title. Deferred one tick, so it is also safe to call from before-events. */
    public static setTitle(player: Player, title: RawMessage | string): void {
        system.run(() => {
            if (player.isValid) player.onScreenDisplay.setTitle(title);
        });
    }

    /**
     * Uses up one of the item the player is holding in the main hand, if it is of the given type.
     * Does nothing in creative mode. Returns true if the held item matched.
     */
    public static consumeHeldItem(player: Player, itemTypeId: string): boolean {
        const slot = player.getComponent(EntityComponentTypes.Equippable)?.getEquipmentSlot(EquipmentSlot.Mainhand);
        if (!slot?.hasItem() || slot.typeId !== itemTypeId) return false;
        if (player.getGameMode() === GameMode.Creative) return true;

        if (slot.amount > 1) {
            slot.amount -= 1;
        } else {
            slot.setItem(undefined);
        }

        return true;
    }
}
