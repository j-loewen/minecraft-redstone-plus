# AGENTS.md

Minecraft Bedrock Edition add-on: a behavior pack and a resource pack, with gameplay logic written in TypeScript against the `@minecraft/server` Script API.

The add-on is "Redstone Plus" (`<pack-name>` = `redstone-plus`): custom redstone component blocks (Pulse Timer, Pulse Extender, Signal Delayer, Signal Regulator, Signal Inverter, Wireless Transmitter, Wireless Receiver, Chunk Loader). Step-by-step procedures for adding content are in the `bedrock-addon` skill in `.claude/skills/`.

## Layout

```text
scripts/                       TypeScript source (the only place to write code)
    main.ts                    entry point: event subscriptions and custom component registration only
    components/<name>.ts       one class per custom block's logic (e.g. PulseTimer, ChunkLoader)
    utils/*Utils.ts            one static helper class per domain (shared helpers, no block logic)
behavior_pack/<pack-name>/     manifest.json, items/, recipes/, blocks/, entities/, texts/
resource_pack/<pack-name>/     manifest.json, textures/, models/, texts/
dist/                          build output (gitignored)
.env                           PROJECT_NAME (= <pack-name>), MINECRAFT_PRODUCT, CUSTOM_DEPLOYMENT_PATH
just.config.ts                 build, deploy and package tasks
```

`<pack-name>` is the value of `PROJECT_NAME` in `.env`; `just.config.ts` uses it to find both pack folders, so the folder names and `.env` must always agree.

The compiled script `main.js` exists only in `dist/` and in the deployed pack. Never create or edit a `.js` file under `behavior_pack/`.

## Commands

| Command | What it does |
|---|---|
| `npm run build` | `tsc` type check, then esbuild bundles `scripts/main.ts` into `dist/scripts/main.js` (with source maps) |
| `npm run lint` | ESLint over `scripts/**/*.ts`, including `minecraft-linting/avoid-unnecessary-command` |
| `npm run local-deploy` | Clean, build, copy both packs into Minecraft's development pack folders (target set by `MINECRAFT_PRODUCT` / `CUSTOM_DEPLOYMENT_PATH` in `.env`), then exit. Add `-- --watch` (`npm run local-deploy -- --watch`) to keep watching scripts and pack files and redeploy on each change; that mode is long-running, so start it in the background. |
| `npm run mcaddon` | Clean, build, and zip both packs into `dist/packages/<pack-name>.mcaddon` |
| `npm run clean` | Remove build output and deployed copies |

After changing TypeScript, run `npm run build` and `npm run lint` to verify. There is no test suite; behavior can only be checked in-game.

Toolchain constraints (don't undo these without rechecking the build and lint):

- `typescript` is held at 6.0.x. TypeScript 7 has no JavaScript API, which `ts-node` (loads `just.config.ts`) and typescript-eslint (supports `<6.1.0`) require.
- The npm scripts pass `--esm` to `just-scripts`; without it `ts-node` uses `moduleResolution: node10`, which TypeScript 6 rejects. When running a just task directly, use `npx just-scripts <task> --esm`.
- `@typescript-eslint/parser` and `@typescript-eslint/eslint-plugin` are direct devDependencies because `eslint.config.mjs` imports them.

## Scripting conventions

- Keep `scripts/main.ts` small: it only subscribes to events inside the single `world.afterEvents.worldLoad.subscribe(() => { ... })` block. The one exception is `system.beforeEvents.startup`, where custom block components must be registered before the world loads.
- The logic of each custom block (a redstone component etc.) goes in `scripts/components/<name>.ts`, exporting one class named after the block (`pulseTimer.ts` exports `PulseTimer`). It exposes the custom component handlers (`onTick`, `onPlayerInteract`, ...) as `public static` methods, and `main.ts` registers them.
- Generic helpers go in `scripts/utils/`: one exported class per file, named `<Domain>Utils` after the file (`itemUtils.ts` exports `ItemUtils`). Logic shared by several components goes here too (`redstoneComponentUtils.ts`). Add a new `*Utils.ts` file for a new domain rather than growing an unrelated one.
- Methods are `public static`, and classes in both folders hold no state: per-block data lives in block states or world dynamic properties.
- For timed block behaviour, schedule named ticks (`RedstoneComponentUtils.schedule` / `unschedule` / `getRemaining`, handled in the component's `onNamedTick`). Don't count ticks in dynamic properties. A looping `minecraft:tick` should only watch inputs, and write nothing unless something changed.
- Prefer `afterEvents`; use `beforeEvents` only when the handler must cancel the action. Code in a `beforeEvents` handler runs in read-only mode, so defer world changes with `system.run(...)`.
- Import concrete types from `@minecraft/server` and `@minecraft/server-ui`; don't use `any`.
- Use `@minecraft/vanilla-data` (e.g. `MinecraftItemTypes`, `MinecraftBlockTypes`) instead of hardcoded vanilla ids, and `@minecraft/math` for vector math. Exception: its `VECTOR3_NORTH`/`VECTOR3_SOUTH` constants use north = +Z, but in Minecraft north is -Z, so use `BlockUtils.getCardinalOffset` / `getDirectionOffset` for block directions.
- Don't use `runCommand` when a Script API equivalent exists (the linter enforces this).
- Formatting: Prettier (`.prettierrc.json`), 4-space indentation.

## Pack content

- Bedrock JSON schemas change between versions. Before writing a field you haven't seen in this repo, check an existing sibling file for the `format_version` in use, then the [Microsoft Learn creator docs](https://learn.microsoft.com/en-us/minecraft/creator/), [Bedrock Wiki](https://wiki.bedrock.dev/) or [Mojang bedrock-samples](https://github.com/Mojang/bedrock-samples). Don't rely on memorized syntax.
- Current formats: manifests `format_version: 2` with `min_engine_version [1, 26, 70]`; blocks `format_version: "1.26.60"` (see `behavior_pack/<pack-name>/blocks/` for working examples of redstone producers/consumers, rotation and custom components); recipes `1.20.10`.
- Identifiers use the namespace `byteforgelabs:` (`byteforgelabs:<id>`), identical in the behavior pack and the resource pack.
- In-game names go in `resource_pack/<pack-name>/texts/en_US.lang` as `item.byteforgelabs:<id>.name`, `tile.byteforgelabs:<id>.name` (blocks) or `entity.byteforgelabs:<id>.name`. The behavior pack's `en_US.lang` only holds `pack.name`, `pack.description` and `pack.author`.
- Item textures: `resource_pack/<pack-name>/textures/items/<id>.png`, registered in `textures/item_texture.json`. Block textures: `textures/blocks/<id>.png`, registered in `textures/terrain_texture.json` (create it on the first block).

## Manifests

- `behavior_pack/<pack-name>/manifest.json` depends on the resource pack's `header.uuid` and on the `@minecraft/server` and `@minecraft/server-ui` modules.
- Every `header.uuid` and every `modules[].uuid` is a distinct UUID. Never reuse one, and generate new ones with `node -e "console.log(crypto.randomUUID())"`.
- The script module's `entry` is `scripts/main.js` (the compiled output), never `main.ts`.
- The module versions in the manifest's `dependencies` must match the `@minecraft/server*` versions installed from `package.json`, and `min_engine_version` must be new enough for them. When bumping one, bump the others.
