import { BlockComponentBlockBreakEvent, BlockComponentPlayerInteractEvent, BlockComponentTickEvent, Dimension, Player, Vector3 } from "@minecraft/server";
import { CustomForm, ObservableUIRawMessage } from "@minecraft/server-ui";
import { FormUtils } from "../utils/formUtils";
import { PlayerUtils } from "../utils/playerUtils";
import { RedstoneComponentUtils } from "../utils/redstoneComponentUtils";
import { TextUtils } from "../utils/textUtils";

/**
 * Signal Regulator: a repeater-like block. While its back receives any redstone signal, its front outputs
 * the configured strength (1–15), whatever the input strength; without input it outputs nothing.
 *
 * The per-tick `onTick` only watches the input (read-only unless something changed). Per-block data:
 * block states (`powered` = input is on, `output`) and the `strength` world dynamic property.
 */
export class SignalRegulator {
    public static readonly COMPONENT_ID = "byteforgelabs:signal_regulator";

    public static readonly DEFAULT_STRENGTH = 15;
    public static readonly MIN_STRENGTH = 1;
    public static readonly MAX_STRENGTH = 15;

    public static onTick(event: BlockComponentTickEvent): void {
        const block = event.block;
        const { facing, powered, output } = RedstoneComponentUtils.readStates(block);

        const input = RedstoneComponentUtils.getInputPower(block, facing);
        // Back neighbour not readable (e.g. in an unloaded chunk): keep everything as it is.
        if (input === undefined) return;

        const on = input > 0;
        const desired = on ? SignalRegulator.getStrength(block.dimension, block.location) : 0;

        if (powered !== on || output !== desired) {
            RedstoneComponentUtils.setStates(block, { [RedstoneComponentUtils.STATE_POWERED]: on, [RedstoneComponentUtils.STATE_OUTPUT]: desired });
        }
    }

    public static onPlayerInteract(event: BlockComponentPlayerInteractEvent): void {
        if (!event.player) return;
        void SignalRegulator.openSettings(event.player, event.dimension, event.block.location);
    }

    public static onBreak(event: BlockComponentBlockBreakEvent): void {
        RedstoneComponentUtils.clearData(SignalRegulator.COMPONENT_ID, event.dimension, event.block.location, ["strength"]);
    }

    public static getStrength(dimension: Dimension, location: Vector3): number {
        const value = RedstoneComponentUtils.getNumber(SignalRegulator.getKey(dimension, location));

        return value !== undefined ? SignalRegulator.clampStrength(value) : SignalRegulator.DEFAULT_STRENGTH;
    }

    private static clampStrength(value: number): number {
        return Math.min(SignalRegulator.MAX_STRENGTH, Math.max(SignalRegulator.MIN_STRENGTH, Math.round(value)));
    }

    private static getKey(dimension: Dimension, location: Vector3): string {
        return RedstoneComponentUtils.getKey(SignalRegulator.COMPONENT_ID, dimension, location, "strength");
    }

    private static async openSettings(player: Player, dimension: Dimension, location: Vector3): Promise<void> {
        const blockTypeId = dimension.getBlock(location)?.typeId;

        // Slider over the strength, with a live "Output strength: n" label above it.
        const selected = FormUtils.writableNumber(SignalRegulator.getStrength(dimension, location));
        const currentText = () => TextUtils.translate("byteforgelabs.signal_regulator.current", [String(SignalRegulator.clampStrength(selected.getData()))]);
        const current = new ObservableUIRawMessage(currentText());
        selected.subscribe(() => current.setData(currentText()));

        let confirmed = false;
        const form = new CustomForm(player, TextUtils.translate("byteforgelabs.signal_regulator.title"));
        form.label(current)
            .slider(TextUtils.translate("byteforgelabs.signal_regulator.strength"), selected, SignalRegulator.MIN_STRENGTH, SignalRegulator.MAX_STRENGTH)
            .button(TextUtils.translate("byteforgelabs.timing.save"), () => {
                confirmed = true;
                FormUtils.close(form);
            })
            .closeButton();

        await FormUtils.show(form);
        if (!confirmed) return;

        // The block may have been broken while the form was open.
        if (blockTypeId === undefined || dimension.getBlock(location)?.typeId !== blockTypeId) return;

        // A powered regulator switches to the new strength on its next tick.
        const strength = SignalRegulator.clampStrength(selected.getData());
        RedstoneComponentUtils.setNumber(SignalRegulator.getKey(dimension, location), strength);

        PlayerUtils.setActionBar(player, TextUtils.translate("byteforgelabs.signal_regulator.set", [String(strength)]));
    }
}
