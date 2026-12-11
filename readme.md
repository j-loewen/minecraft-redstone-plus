# Redstone Plus

**New redstone components for Minecraft Bedrock Edition: adjustable timers, pulse extenders and delays, a signal regulator and inverter, a wireless redstone link, and a chunk loader.**

Every block is crafted in survival from vanilla items and is set up in an in-game menu. You don't need commands or experimental toggles.

## Blocks

### Pulse Timer

A clock you can set. While it is powered from the back, it sends a short pulse (0.1 s) out of the front right away, then again after each interval. The pulse has the same strength as the input signal.

### Pulse Extender

Passes its input straight through, then keeps the output on for the time you set after the input stops. Each new pulse starts the extension over, so a quick button press becomes a long signal.

### Signal Delayer

Plays the input signal back after a set delay, at the same strength and for the same length. Unlike a chain of repeaters, a single block can delay a signal by up to almost 10 minutes.

### Signal Regulator

Outputs a signal strength you choose, from 1 to 15, out of its front while it gets a signal from the back. The strength of the input doesn't matter: a weak signal at the end of a long line of dust and a full-strength lever both give the set strength. With no input, it outputs nothing.

### Signal Inverter

Turns a signal around: it outputs full strength (15) out of its front while there is no signal at its back, and nothing while there is. Unlike a redstone torch it is a thin, directional slab, so it only reads its back and only powers what is in front of it.

### Wireless Transmitter and Wireless Receiver

Wireless redstone. A Wireless Transmitter passes the signal at its back to every Wireless Receiver on the same channel within 256 blocks in the same dimension. A receiver outputs from its front the strongest signal among the transmitters on its channel.

- The two colour slots on top set the channel, giving 256 channels (16 × 16).
- To change a slot, use a dye on the left or right slot as seen from behind the block. The dye is not used up.
- Use the block with an empty hand to see its channel.

### Chunk Loader

A full block that keeps a square of chunks around it loaded while it gets a redstone signal from any side. Your farms and machines keep running when no player is nearby. Choose the area in its menu, from 1 × 1 up to 15 × 15 chunks.

The menu shows how many chunks are already loaded and the world's maximum. A Chunk Loader that is powered but has no room left waits and turns on as soon as there is room again.

## Settings

Use a block (right-click on PC) to open its menu.

- The **Pulse Timer**, **Pulse Extender** and **Signal Delayer** take a time in minutes, seconds and redstone ticks (0.1 s), up to 9 min 59.9 s.
- The **Signal Regulator** takes the output strength, from 1 to 15 (15 when placed).
- The **Signal Inverter** has no settings.
- The **Chunk Loader** takes the size of the area to keep loaded.

The blocks remember their settings and state when you leave and reload the world.

## Crafting

All recipes use a crafting table. The pulse, signal and wireless blocks share a frame: a copper nugget in each corner, plus one item on top and one in the centre.

| Block | Top | Centre |
|---|---|---|
| Pulse Timer | Clock | Redstone Repeater |
| Pulse Extender | Redstone Torch | Redstone Repeater |
| Signal Delayer | Redstone Repeater | Redstone Repeater |
| Signal Regulator | Redstone Comparator | Redstone Repeater |
| Signal Inverter | Redstone Torch | Redstone Torch |
| Wireless Transmitter | Amethyst Shard | Redstone Torch |
| Wireless Receiver | Amethyst Shard | Redstone Dust |

**Chunk Loader:** Eye of Ender in the centre, a Diamond on each side (top, bottom, left and right), and Deepslate or Cobbled Deepslate in each corner (all four corners the same kind).

The recipes appear in the recipe book once you have a Redstone Repeater (pulse blocks, Signal Delayer and Signal Regulator), a Redstone Torch (Signal Inverter), an Amethyst Shard (wireless blocks) or an Eye of Ender (Chunk Loader).

## Installation

1. Download the `.mcaddon` file.
2. Open it. On Windows, double-click the file. On mobile, open it with Minecraft. Minecraft imports both packs.
3. In your world's settings, open **Behavior Packs** and activate **Redstone Plus**. Its resource pack is added automatically.

It works on new and existing worlds.

## Requirements

- Minecraft Bedrock Edition **1.26.70** or newer
- No experimental features

## Good to know

- The Pulse Timer, Pulse Extender and Signal Delayer pause while their chunk is unloaded and continue where they stopped.
- A Wireless Transmitter in an unloaded chunk keeps sending its last signal.
- Wireless links work only within the same dimension.
- The Chunk Loader uses the game's ticking areas, so the world's ticking-area limit applies.

## Support and source code

Report bugs and suggest features on [GitHub](https://github.com/j-loewen/minecraft-redstone-plus/issues). Developer documentation is in `DEVELOPMENT.md` in the repository.

## License

Copyright © 2026 Johann Loewen

Redstone Plus is licensed under the [GNU Affero General Public License v3.0](https://github.com/j-loewen/minecraft-redstone-plus/blob/main/LICENSE). You may share and modify it, but if you share a modified version, or run one on a server that players join, you must make its source code available under the same license.

Not an official Minecraft product. Not approved by or associated with Mojang or Microsoft.
