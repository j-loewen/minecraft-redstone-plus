import { RawMessage } from "@minecraft/server";

/**
 * Bedrock color codes: §0-§9 and §a-§f as in Java, plus the Bedrock-only §g-§w.
 * Source: https://minecraft.wiki/w/Formatting_codes#Bedrock_Edition
 */
export enum Color {
    Reset = "§r",
    Black = "§0",
    DarkBlue = "§1",
    DarkGreen = "§2",
    DarkAqua = "§3",
    DarkRed = "§4",
    DarkPurple = "§5",
    Gold = "§6",
    Gray = "§7",
    DarkGray = "§8",
    Blue = "§9",
    Green = "§a",
    Aqua = "§b",
    Red = "§c",
    LightPurple = "§d",
    Yellow = "§e",
    White = "§f",
    MinecoinGold = "§g",
    MaterialQuartz = "§h",
    MaterialIron = "§i",
    MaterialNetherite = "§j",
    MaterialRedstone = "§m",
    MaterialCopper = "§n",
    MaterialGold = "§p",
    MaterialEmerald = "§q",
    MaterialDiamond = "§s",
    MaterialLapis = "§t",
    MaterialAmethyst = "§u",
    MaterialResin = "§v",
    /** Added in 26.30 (used for party members' nicknames). */
    PartyBlue = "§w"
}

/**
 * Bedrock formatting codes. Bedrock has no underline or strikethrough:
 * §n and §m are material colors there (see Color.MaterialCopper / Color.MaterialRedstone).
 */
export enum Format {
    Bold = "§l",
    Italic = "§o",
    Obfuscated = "§k",
    Reset = "§r"
}

export class TextUtils {
    /** Translated text from the resource pack's .lang files; `%s` placeholders are filled from `params`. */
    public static translate(id: string, params?: string[]): RawMessage {
        return { translate: id, with: params };
    }
}
