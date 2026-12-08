import { createInterface } from "readline";
import { readFileSync, writeFileSync, renameSync, existsSync } from "fs";
import { randomUUID } from "crypto";
import { resolve, dirname } from "path";
import { fileURLToPath } from "url";

const __dirname = dirname(fileURLToPath(import.meta.url));

const FILES_TO_PROCESS = [
    "package.json",
    ".env",
    "behavior_pack/addon/manifest.json",
    "behavior_pack/addon/texts/en_US.lang",
    "resource_pack/addon/manifest.json",
    "resource_pack/addon/texts/en_US.lang"
];

function ask(rl, question) {
    return new Promise((resolve) => rl.question(question, resolve));
}

async function prompt(rl, label, required = true) {
    let value = "";
    while (!value.trim()) {
        value = await ask(rl, `${label}: `);
        if (!value.trim() && required) {
            console.log("  This field is required.");
        }
    }
    return value.trim();
}

function cleanName(name) {
    // Lowercase, replace spaces with dashes, remove non-alphanum/dash/underscore
    return name
        .toLowerCase()
        .replace(/\s+/g, "-")
        .replace(/[^a-z0-9-_]/g, "");
}

async function main() {
    console.log("\n=== Minecraft Add-on Setup ===\n");

    // Non-interactive use: node setup.mjs "<name>" "<description>" "<author>"
    const args = process.argv.slice(2).map((arg) => arg.trim());
    let name, description, author;
    if (args.length > 0) {
        [name, description, author] = args;
        if (!name || !description || !author) {
            console.error('Usage: node setup.mjs "<name>" "<description>" "<author>" (or no arguments to be prompted)');
            process.exit(1);
        }
    } else {
        const rl = createInterface({ input: process.stdin, output: process.stdout });
        name = await prompt(rl, "Add-on Name        [ADDON-NAME]");
        description = await prompt(rl, "Add-on Description [ADDON-DESCRIPTION]");
        author = await prompt(rl, "Add-on Author      [ADDON-AUTHOR]");
        rl.close();
    }

    const cleanedName = cleanName(name);

    const behaviorUUID = randomUUID();
    const resourceUUID = randomUUID();

    console.log("\nGenerated UUIDs:");
    console.log(`  [ADDON-BEHAVIOR-UUID] → ${behaviorUUID}`);
    console.log(`  [ADDON-RESOURCE-UUID] → ${resourceUUID}`);
    console.log(`  [ADDON-RANDOM-UUID]   → unique per occurrence\n`);
    console.log(`Cleaned folder name: ${cleanedName}\n`);

    let totalReplacements = 0;

    for (const relPath of FILES_TO_PROCESS) {
        const filePath = resolve(__dirname, relPath);
        let content;
        try {
            content = readFileSync(filePath, "utf8");
        } catch {
            console.warn(`  Skipped (not found): ${relPath}`);
            continue;
        }
        const original = content;
        content = content.replaceAll("[ADDON-NAME]", name);
        content = content.replaceAll("[ADDON-NAME-CLEAN]", cleanedName);
        content = content.replaceAll("[ADDON-DESCRIPTION]", description);
        content = content.replaceAll("[ADDON-AUTHOR]", author);
        content = content.replaceAll("[ADDON-BEHAVIOR-UUID]", behaviorUUID);
        content = content.replaceAll("[ADDON-RESOURCE-UUID]", resourceUUID);
        // Each occurrence of [ADDON-RANDOM-UUID] gets its own unique UUID
        while (content.includes("[ADDON-RANDOM-UUID]")) {
            content = content.replace("[ADDON-RANDOM-UUID]", randomUUID());
            totalReplacements++;
        }
        if (content !== original) {
            writeFileSync(filePath, content, "utf8");
            console.log(`  Updated: ${relPath}`);
        } else {
            console.log(`  No changes: ${relPath}`);
        }
    }

    // Rename addon folders
    const bpOld = resolve(__dirname, "behavior_pack", "addon");
    const bpNew = resolve(__dirname, "behavior_pack", cleanedName);
    if (existsSync(bpOld) && !existsSync(bpNew)) {
        try {
            renameSync(bpOld, bpNew);
            console.log(`Renamed: behavior_pack/addon → behavior_pack/${cleanedName}`);
        } catch (e) {
            console.warn(`Failed to rename behavior_pack/addon: ${e.message}`);
        }
    } else if (existsSync(bpNew)) {
        console.warn(`behavior_pack/${cleanedName} already exists, not renamed.`);
    }

    const rpOld = resolve(__dirname, "resource_pack", "addon");
    const rpNew = resolve(__dirname, "resource_pack", cleanedName);
    if (existsSync(rpOld) && !existsSync(rpNew)) {
        try {
            renameSync(rpOld, rpNew);
            console.log(`Renamed: resource_pack/addon → resource_pack/${cleanedName}`);
        } catch (e) {
            console.warn(`Failed to rename resource_pack/addon: ${e.message}`);
        }
    } else if (existsSync(rpNew)) {
        console.warn(`resource_pack/${cleanedName} already exists, not renamed.`);
    }

    console.log("\nSetup complete.");
}

main().catch((err) => {
    console.error("Error:", err.message);
    process.exit(1);
});
