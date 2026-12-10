import { BlockComponentBlockBreakEvent, BlockComponentPlayerInteractEvent, BlockComponentTickEvent } from "@minecraft/server";
import { RedstoneComponentUtils } from "../utils/redstoneComponentUtils";
import { WirelessLinkUtils } from "../utils/wirelessLinkUtils";

/**
 * Wireless Transmitter: reads the redstone signal at its back and broadcasts it on its channel (two dye colours).
 * Every Wireless Receiver on the same channel within range outputs the strongest signal of those transmitters.
 *
 * The per-tick `onTick` only watches the input; the registry and the `powered` state (texture) are written only
 * when the input changes. Per-block data: block states (`powered`, `color_a`, `color_b`); the signal itself lives in
 * the channel registry of `WirelessLinkUtils`.
 */
export class WirelessTransmitter {
    public static readonly COMPONENT_ID = "byteforgelabs:wireless_transmitter";

    public static onTick(event: BlockComponentTickEvent): void {
        const block = event.block;
        const { facing, powered } = RedstoneComponentUtils.readStates(block);

        const input = RedstoneComponentUtils.getInputPower(block, facing);
        // Back neighbour not readable (e.g. in an unloaded chunk): keep everything as it is.
        if (input === undefined) return;

        WirelessLinkUtils.setTransmitterStrength(block.dimension, block.location, WirelessLinkUtils.getChannel(block.permutation), input);
        if (powered !== input > 0) RedstoneComponentUtils.setStates(block, { [RedstoneComponentUtils.STATE_POWERED]: input > 0 });
    }

    public static onPlayerInteract(event: BlockComponentPlayerInteractEvent): void {
        const before = WirelessLinkUtils.onInteract(event);
        // Channel changed: switch off on the old one; the next tick registers the signal on the new one.
        if (before !== undefined) WirelessLinkUtils.setTransmitterStrength(event.dimension, event.block.location, before, 0);
    }

    public static onBreak(event: BlockComponentBlockBreakEvent): void {
        WirelessLinkUtils.setTransmitterStrength(event.dimension, event.block.location, WirelessLinkUtils.getChannel(event.brokenBlockPermutation), 0);
    }
}
