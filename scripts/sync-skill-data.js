#!/usr/bin/env node
// The app (src/data/*.json) is the single source of truth for movement-library
// and gym-profile. The Claude skill runs on surfaces with no access to this repo,
// so it needs its own copy — this script is that copy step. Run it after editing
// either file.
//
// **Two destinations, because there are two skills.** The installed skill under
// `~/.claude/skills` is the one that actually fires when a plan is asked for on any
// surface; `../skill-v2` is the trimmed rewrite, staged and deliberately not
// promoted (`review_doc.md`, 2026-08-11). Syncing only the first is how v2's
// references silently fell a version behind — they were byte-identical copies of
// the full files while the writeup described them as projected.
//
// A destination that does not exist is skipped with a warning rather than failing:
// which skills are installed is a fact about the machine, not about the repo.
//
// `--check` reports drift and exits non-zero without writing anything. It is a
// local pre-flight, not a CI gate — CI can see neither destination, since both live
// outside the repo. That is the same reason drift was invisible in the first place.
const fs = require('fs');
const path = require('path');
const os = require('os');

const REPO = path.join(__dirname, '..');

const DESTINATIONS = [
  {
    name: 'installed skill (live)',
    dir: path.join(os.homedir(), '.claude/skills/workout-plan-generator/references'),
  },
  {
    name: 'skill-v2 (staged)',
    dir: path.join(REPO, '..', 'skill-v2', 'references'),
  },
];

const FILES = ['movement-library.json', 'gym-profile.json'];

const check = process.argv.includes('--check');
let drifted = 0;
let skipped = 0;

for (const { name, dir } of DESTINATIONS) {
  if (!fs.existsSync(dir)) {
    console.warn(`skipped ${name} — ${dir} does not exist`);
    skipped++;
    continue;
  }

  for (const file of FILES) {
    const from = path.join(REPO, 'src', 'data', file);
    const to = path.join(dir, file);

    const source = fs.readFileSync(from);
    const current = fs.existsSync(to) ? fs.readFileSync(to) : null;

    if (current && source.equals(current)) {
      if (check) console.log(`ok       ${name}: ${file}`);
      continue;
    }

    drifted++;
    if (check) {
      console.error(`DRIFTED  ${name}: ${file}`);
    } else {
      fs.copyFileSync(from, to);
      console.log(`synced   ${name}: ${file}`);
    }
  }
}

if (check && drifted > 0) {
  console.error(`\n${drifted} file(s) out of date. Run \`npm run sync-skill-data\`.`);
  process.exit(1);
}

if (skipped > 0 && drifted === 0 && !check) {
  console.log(`\n${skipped} destination(s) skipped.`);
}
