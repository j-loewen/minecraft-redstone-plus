import {
    BlockComponentBlockBreakEvent,
    BlockComponentNamedTickEvent,
    BlockComponentPlayerInteractEvent,
    BlockComponentTickEvent,
    Dimension,
    Player,
    Vector3
} from "@minecraft/server";
import { RedstoneComponentUtils, TimingConfig } from "../utils/redstoneComponentUtils";

/**
 * Pulse Extender: a repeater-like block. Its front outputs the input strength while the back is powered,
 * and keeps outputting that strength for the configured time after the input turns off.
 * Every new incoming pulse restarts the extension.
 *
 * The per-tick `onTick` only watches the input (read-only unless it changes). When the input turns off it
 * schedules the named tick `off`, which ends the extension. Per-block data: block states (`powered` = input
 * is on, `output`) and the `interval` (extension time) world dynamic property.
 */
export class PulseExtender {
    public static readonly COMPONENT_ID = "byteforgelabs:pulse_extender";

    public static readonly TICK_OFF = "off";

    public static readonly TIMING: TimingConfig = {
        componentId: PulseExtender.COMPONENT_ID,
        langPrefix: "byteforgelabs.pulse_extender",
        defaultTicks: 20,
        minTicks: 2
    };

    public static onTick(event: BlockComponentTickEvent): void {
        const block = event.block;
        const { facing, powered, output } = RedstoneComponentUtils.readStates(block);

        const input = RedstoneComponentUtils.getInputPower(block, facing);
        // Back neighbour not readable (e.g. in an unloaded chunk): keep everything as it is.
        if (input === undefined) return;

        // Input on: pass it through and cancel any running extension (a new pulse resets the timer).
        if (input > 0) {
            if (!powered || output !== input) {
                RedstoneComponentUtils.setStates(block, { [RedstoneComponentUtils.STATE_POWERED]: true, [RedstoneComponentUtils.STATE_OUTPUT]: input });
            }
            if (!powered) RedstoneComponentUtils.unschedule(block, PulseExtender.TICK_OFF);
            return;
        }

        // Input just turned off: keep the output and start the extension.
        if (powered) {
            RedstoneComponentUtils.setStates(block, { [RedstoneComponentUtils.STATE_POWERED]: false });
            RedstoneComponentUtils.schedule(block, PulseExtender.TICK_OFF, RedstoneComponentUtils.getTiming(PulseExtender.TIMING, block.dimension, block.location));
            return;
        }

        // Extending: repair a lost `off` tick (e.g. an older world), checked only now and then.
        if (output !== 0 && RedstoneComponentUtils.isMaintenanceTick(block) && !block.hasScheduledNamedTick(PulseExtender.TICK_OFF)) {
            RedstoneComponentUtils.schedule(block, PulseExtender.TICK_OFF, 1);
        }
    }

    public static onNamedTick(event: BlockComponentNamedTickEvent): void {
        if (!event.isMine() || event.name !== PulseExtender.TICK_OFF) return;

        const { powered, output } = RedstoneComponentUtils.readStates(event.block);
        // Input came back meanwhile: the output follows the input again.
        if (powered || output === 0) return;

        RedstoneComponentUtils.setStates(event.block, { [RedstoneComponentUtils.STATE_OUTPUT]: 0 });
    }

    public static onPlayerInteract(event: BlockComponentPlayerInteractEvent): void {
        if (!event.player) return;
        void PulseExtender.openSettings(event.player, event.dimension, event.block.location);
    }

    public static onBreak(event: BlockComponentBlockBreakEvent): void {
        // "remaining" is only cleaned up for worlds from before the scheduled-tick version.
        RedstoneComponentUtils.clearData(PulseExtender.COMPONENT_ID, event.dimension, event.block.location, ["interval", "remaining"]);
    }

    private static async openSettings(player: Player, dimension: Dimension, location: Vector3): Promise<void> {
        const saved = await RedstoneComponentUtils.openTimingForm(PulseExtender.TIMING, player, dimension, location);
        if (saved === undefined) return;

        // A running extension never lasts longer than the new setting.
        const block = dimension.getBlock(location);
        if (!block) return;
        const remaining = RedstoneComponentUtils.getRemaining(block, PulseExtender.TICK_OFF);
        if (remaining !== undefined && remaining > saved) {
            RedstoneComponentUtils.unschedule(block, PulseExtender.TICK_OFF);
            RedstoneComponentUtils.schedule(block, PulseExtender.TICK_OFF, saved);
        }
    }
}
