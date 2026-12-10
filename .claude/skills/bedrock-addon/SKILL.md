---
name: bedrock-addon
description: Step-by-step procedures for this Minecraft Bedrock add-on repo. Use when adding a new item, block, recipe or entity across the behavior and resource packs, or when bumping the @minecraft/server version. General repo conventions are in AGENTS.md.
---

# Bedrock add-on procedures

Repo-wide rules (layout, commands, coding conventions, manifest rules) are in `AGENTS.md`. This skill holds the multi-step procedures.

`<pack-name>` below is `PROJECT_NAME` from `.env`, which is also the folder name under `behavior_pack/` and `resource_pack/`.

## Add an item

1. **Behavior pack:** `behavior_pack/<pack-name>/items/<id>.json`. Starting template (a newer `format_version` may exist; check the docs before adding components not shown here):

    ```json
    {
        "format_version": "1.21.100",
        "minecraft:item": {
            "description": {
                "identifier": "byteforgelabs:<id>",
                "menu_category": { "category": "equipment" }
            },
            "components": {
                "minecraft:display_name": { "value": "item.byteforgelabs:<id>.name" },
                "minecraft:icon": "byteforgelabs:<id>",
                "minecraft:max_stack_size": 64
            }
        }
    }
    ```

    `menu_category.category` is one of `construction`, `equipment`, `items`, `nature`, `none`. `minecraft:icon` is the texture key from step 3.
2. **Texture:** `resource_pack/<pack-name>/textures/items/<id>.png` (16×16 PNG).
3. **Register the texture** in `resource_pack/<pack-name>/textures/item_texture.json`:
   `"byteforgelabs:<id>": { "textures": "textures/items/<id>" }` (path without `.png`).
4. **Name:** `item.byteforgelabs:<id>.name=Display Name` in `resource_pack/<pack-name>/texts/en_US.lang`. If the item sets `minecraft:display_name`, its `value` must be exactly this key.
5. **Behavior in script:** subscribe in `scripts/main.ts` (usually `world.afterEvents.itemUse`) and check `event.itemStack.typeId === "byteforgelabs:<id>"`; put the logic in a `*Utils.ts` class.

## Add a block

1. **Behavior pack:** `blocks/<id>.json` with a `minecraft:block` definition and identifier `byteforgelabs:<id>`. Start from an existing block in `behavior_pack/<pack-name>/blocks/` (format `1.26.60`); look up any component you haven't seen there on Microsoft Learn first.
2. **Texture:** `resource_pack/<pack-name>/textures/blocks/<id>.png`.
3. **Register it** in `resource_pack/<pack-name>/textures/terrain_texture.json` under a short texture name.
4. **Apply it** via the block's `minecraft:material_instances` component, referencing that texture name.
5. **Name:** `tile.byteforgelabs:<id>.name=Display Name` in the resource pack's `en_US.lang`.
6. **Behavior in script:**
   - Add the custom component key `"byteforgelabs:<id>": {}` to the block's `components`.
   - Write the logic in `scripts/components/<camelId>.ts`, as a class named after the block with `public static` handlers (`onTick`, `onPlayerInteract`, `onBreak`, `onRedstoneUpdate`, ...).
   - Register it in `scripts/main.ts` inside `system.beforeEvents.startup`, using `registerCustomComponent`.
   - An unregistered component, or any invalid component in the JSON, makes the whole block fail to load.

## Add a recipe

File: `behavior_pack/<pack-name>/recipes/<id>.json`. Shapeless template:

```json
{
    "format_version": "1.20.10",
    "minecraft:recipe_shapeless": {
        "description": { "identifier": "byteforgelabs:<id>_recipe" },
        "tags": ["crafting_table"],
        "ingredients": [{ "item": "minecraft:book" }, { "item": "minecraft:stone" }],
        "result": { "item": "byteforgelabs:<id>", "count": 1 },
        "unlock": [{ "item": "minecraft:book" }]
    }
}
```

- Identifier: `byteforgelabs:<id>_recipe`. The `result.item` must be the exact identifier of the item or block it crafts.
- `tags: ["crafting_table"]` for a crafting-table recipe. For a shaped recipe use `minecraft:recipe_shaped` with `pattern` and `key`.
- Add an `unlock` entry so the recipe appears in the recipe book.

## Add an entity

Entities span both packs: behavior file `entities/<id>.json`; resource-pack client entity, geometry (`models/entity/`), texture (`textures/entity/`) and render controller; name key `entity.byteforgelabs:<id>.name`. There's no entity in this repo yet, so start from a comparable mob in bedrock-samples at a matching `format_version` and rename every identifier to `byteforgelabs:<id>`.

## Bump the Script API version

1. Find the latest stable versions: `npm view @minecraft/server dist-tags` (use `latest`, not `beta`/`rc`), same for `@minecraft/server-ui` and `@minecraft/vanilla-data`.
2. Find the game version they need: list the release candidates, e.g. `npm view @minecraft/server versions --json | grep "2.11.0-rc"`. The lowest game version in a tag like `2.11.0-rc.1.26.60-preview.25` is the first release that ships that API (here `1.26.60`). The `@minecraft/vanilla-data` `latest` version usually equals it too.
3. `npm install @minecraft/server@latest @minecraft/server-ui@latest @minecraft/vanilla-data@latest @minecraft/math@latest`.
4. Set the same versions in the `dependencies` of `behavior_pack/<pack-name>/manifest.json`, and that game version as `min_engine_version` in **both** manifests.
5. Update the target version in `DEVELOPMENT.md` (top of the file and Prerequisites) and the minimum game version under Requirements in `readme.md`.
6. Run `npm run build` and `npm run lint` and fix what they report.

When also updating dev tooling, keep `typescript` within what typescript-eslint's peer range allows (`npm view @typescript-eslint/parser peerDependencies`); see the toolchain constraints in `AGENTS.md`.

## Verify any change

- TypeScript: `npm run build` and `npm run lint`.
- JSON: confirm each file still parses, every new identifier matches between packs, and every lang key you referenced exists.
- In-game behavior can't be tested from here: tell the user what to check after `npm run local-deploy`.
