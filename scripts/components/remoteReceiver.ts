import { BlockComponentPlayerInteractEvent, BlockComponentTickEvent } from "@minecraft/server";
import { RedstoneComponentUtils } from "../utils/redstoneComponentUtils";
import { RemoteLinkUtils } from "../utils/remoteLinkUtils";

/**
 * Remote Receiver: outputs from its front the strongest signal of the Remote Senders on its channel
 * (two dye colours) in the same dimension within `RemoteLinkUtils.RANGE` blocks, one tick after the sender saw it.
 *
 * The per-tick `onTick` only reads the channel and writes the `output` state when it changes. A receiver in an
 * unloaded chunk catches up on its first tick after loading. Per-block data: block states (`output`, `color_a`, `color_b`).
 */
export class RemoteReceiver {
    public static readonly COMPONENT_ID = "byteforgelabs:remote_receiver";

    public static onTick(event: BlockComponentTickEvent): void {
        const block = event.block;
        const { output } = RedstoneComponentUtils.readStates(block);

        const strength = RemoteLinkUtils.getChannelStrength(block.dimension, block.location, RemoteLinkUtils.getChannel(block.permutation));
        if (strength !== output) RedstoneComponentUtils.setStates(block, { [RedstoneComponentUtils.STATE_OUTPUT]: strength });
    }

    public static onPlayerInteract(event: BlockComponentPlayerInteractEvent): void {
        RemoteLinkUtils.onInteract(event);
    }
}
