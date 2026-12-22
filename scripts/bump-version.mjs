#!/usr/bin/env node
// Bumps package.json by one semver level and prints the new version.
// The Release workflow picks the level from the conventional commits since the last tag.
import { readFileSync, writeFileSync } from "node:fs";

const LEVELS = ["patch", "minor", "major"];
const level = process.argv[2];
if (!LEVELS.includes(level)) {
    console.error(`usage: bump-version.mjs ${LEVELS.join("|")}`);
    process.exit(2);
}

const path = new URL("../package.json", import.meta.url);
const pkg = JSON.parse(readFileSync(path, "utf8"));
const match = /^(\d+)\.(\d+)\.(\d+)/.exec(pkg.version);
if (!match) {
    console.error(`not a semver version: ${pkg.version}`);
    process.exit(1);
}

let [major, minor, patch] = match.slice(1).map(Number);
if (level === "major") {
    major += 1;
    minor = 0;
    patch = 0;
} else if (level === "minor") {
    minor += 1;
    patch = 0;
} else {
    patch += 1;
}

pkg.version = `${major}.${minor}.${patch}`;
// package.json is tab-indented; keep the file's shape.
writeFileSync(path, `${JSON.stringify(pkg, null, "\t")}\n`);
console.log(pkg.version);
