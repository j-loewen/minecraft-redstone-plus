import { CustomForm, DataDrivenScreenClosedReason, ObservableNumber } from "@minecraft/server-ui";

//https://jaylydev.github.io/scriptapi-docs/latest/classes/_minecraft_server-ui.CustomForm.html
export class FormUtils {
    /** A number the player can change through a form control (slider, dropdown). */
    public static writableNumber(value: number): ObservableNumber {
        return new ObservableNumber(value, { clientWritable: true });
    }

    /**
     * Shows a CustomForm and resolves when it closes.
     * Returns undefined if it could not be shown (e.g. the player was busy or left).
     */
    public static async show(form: CustomForm): Promise<DataDrivenScreenClosedReason | undefined> {
        try {
            return await form.show();
        } catch {
            return undefined;
        }
    }

    /** Closes the form if it is still open (ignores the error when it already closed). */
    public static close(form: CustomForm): void {
        try {
            if (form.isShowing()) form.close();
        } catch {
            // already closed
        }
    }
}
