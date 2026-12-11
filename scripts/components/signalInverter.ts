import { BlockComponentTickEvent } from "@minecraft/server";
import { RedstoneComponentUtils } from "../utils/redstoneComponentUtils";

/**
 * Signal Inverter: a repeater-like block whose front outputs full strength (15) while its back receives
 * no redstone signal, and nothing while it does.
 *
 * The per-tick `onTick` only watches the input (read-only unless something changed). Per-block data:
 * block states only (`powered` = input is on, `output` = 0 or 15).
 */
export class SignalInverter {
    public static readonly COMPONENT_ID = "byteforgelabs:signal_inverter";

    public static readonly OUTPUT_STRENGTH = 15;

    public static onTick(event: BlockComponentTickEvent): void {
        const block = event.block;
        const { facing, powered, output } = RedstoneComponentUtils.readStates(block);

        const input = RedstoneComponentUtils.getInputPower(block, facing);
        // Back neighbour not readable (e.g. in an unloaded chunk): keep everything as it is.
        if (input === undefined) return;

        const on = input > 0;
        const desired = on ? 0 : SignalInverter.OUTPUT_STRENGTH;

        if (powered !== on || output !== desired) {
            RedstoneComponentUtils.setStates(block, { [RedstoneComponentUtils.STATE_POWERED]: on, [RedstoneComponentUtils.STATE_OUTPUT]: desired });
        }
    }
}
