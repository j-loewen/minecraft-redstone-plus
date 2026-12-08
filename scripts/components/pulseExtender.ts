import { BlockComponentBlockBreakEvent, BlockComponentPlayerInteractEvent, BlockComponentTickEvent, Dimension, Player, Vector3 } from "@minecraft/server";
import { RedstoneComponentUtils, TimingConfig } from "../utils/redstoneComponentUtils";

/**
 * Pulse Extender: a repeater-like block. Its front outputs the input strength while the back is powered,
 * and keeps outputting that strength for the configured time after the input turns off.
 * Every new incoming pulse restarts the extension.
 *
 * Per-block data lives in block states (`powered` = input is on, `output`) and world dynamic properties
 * keyed by position (`interval` = extension time, `remaining`), so the countdown pauses while the
 * chunk is unloaded and survives world reloads.
 */
export class PulseExtender {
    public static readonly COMPONENT_ID = "byteforgelabs:pulse_extender";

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

        const remainingKey = RedstoneComponentUtils.getKey(PulseExtender.COMPONENT_ID, block.dimension, block.location, "remaining");

        // Input on: pass it through and cancel any running extension (a new pulse resets the timer).
        if (input > 0) {
            if (!powered || output !== input) {
                RedstoneComponentUtils.setStates(block, { [RedstoneComponentUtils.STATE_POWERED]: true, [RedstoneComponentUtils.STATE_OUTPUT]: input });
            }
            if (!powered) RedstoneComponentUtils.setNumber(remainingKey, undefined);
            return;
        }

        // Input just turned off: keep the output and start the extension countdown.
        if (powered) {
            RedstoneComponentUtils.setStates(block, { [RedstoneComponentUtils.STATE_POWERED]: false });
            RedstoneComponentUtils.setNumber(remainingKey, RedstoneComponentUtils.getTiming(PulseExtender.TIMING, block.dimension, block.location));
            return;
        }

        if (output === 0) return;

        // Extending: count down, then switch off.
        const remaining = (RedstoneComponentUtils.getNumber(remainingKey) ?? 1) - 1;
        if (remaining <= 0) {
            RedstoneComponentUtils.setStates(block, { [RedstoneComponentUtils.STATE_OUTPUT]: 0 });
            RedstoneComponentUtils.setNumber(remainingKey, undefined);
        } else {
            RedstoneComponentUtils.setNumber(remainingKey, remaining);
        }
    }

    public static onPlayerInteract(event: BlockComponentPlayerInteractEvent): void {
        if (!event.player) return;
        void PulseExtender.openSettings(event.player, event.dimension, event.block.location);
    }

    public static onBreak(event: BlockComponentBlockBreakEvent): void {
        RedstoneComponentUtils.clearData(PulseExtender.COMPONENT_ID, event.dimension, event.block.location, ["interval", "remaining"]);
    }

    private static async openSettings(player: Player, dimension: Dimension, location: Vector3): Promise<void> {
        const saved = await RedstoneComponentUtils.openTimingForm(PulseExtender.TIMING, player, dimension, location);
        if (saved === undefined) return;

        // A running extension never lasts longer than the new setting.
        const remainingKey = RedstoneComponentUtils.getKey(PulseExtender.COMPONENT_ID, dimension, location, "remaining");
        const remaining = RedstoneComponentUtils.getNumber(remainingKey);
        if (remaining !== undefined && remaining > saved) {
            RedstoneComponentUtils.setNumber(remainingKey, saved);
        }
    }
}
