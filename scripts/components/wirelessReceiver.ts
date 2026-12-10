import { BlockComponentPlayerInteractEvent, BlockComponentTickEvent } from "@minecraft/server";
import { RedstoneComponentUtils } from "../utils/redstoneComponentUtils";
import { WirelessLinkUtils } from "../utils/wirelessLinkUtils";

/**
 * Wireless Receiver: outputs from its front the strongest signal of the Wireless Transmitters on its channel
 * (two dye colours) in the same dimension within `WirelessLinkUtils.RANGE` blocks, one tick after the transmitter saw it.
 *
 * The per-tick `onTick` only reads the channel and writes the `output` state when it changes. A receiver in an
 * unloaded chunk catches up on its first tick after loading. Per-block data: block states (`output`, `color_a`, `color_b`).
 */
export class WirelessReceiver {
    public static readonly COMPONENT_ID = "byteforgelabs:wireless_receiver";

    public static onTick(event: BlockComponentTickEvent): void {
        const block = event.block;
        const { output } = RedstoneComponentUtils.readStates(block);

        const strength = WirelessLinkUtils.getChannelStrength(block.dimension, block.location, WirelessLinkUtils.getChannel(block.permutation));
        if (strength !== output) RedstoneComponentUtils.setStates(block, { [RedstoneComponentUtils.STATE_OUTPUT]: strength });
    }

    public static onPlayerInteract(event: BlockComponentPlayerInteractEvent): void {
        WirelessLinkUtils.onInteract(event);
    }
}
