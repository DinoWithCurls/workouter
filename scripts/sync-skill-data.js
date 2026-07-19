#!/usr/bin/env node
// The app (src/data/*.json) is the single source of truth for movement-library
// and gym-profile. The Claude skill (~/.claude/skills/workout-plan-generator)
// runs on surfaces with no access to this repo, so it needs its own copy — this
// script is that copy step. Run it after editing either file; CI/tests don't
// catch drift because the skill directory isn't part of the repo.
const fs = require("fs");
const path = require("path");
const os = require("os");

const SKILL_DIR = path.join(os.homedir(), ".claude/skills/workout-plan-generator/references");

const FILES = [
  ["src/data/movement-library.json", "movement-library.json"],
  ["src/data/gym-profile.json", "gym-profile.json"],
];

for (const [src, destName] of FILES) {
  const srcPath = path.join(__dirname, "..", src);
  const destPath = path.join(SKILL_DIR, destName);
  fs.copyFileSync(srcPath, destPath);
  console.log(`synced ${src} -> ${destPath}`);
}
