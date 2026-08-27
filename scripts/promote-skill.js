#!/usr/bin/env node
// Promotes `../skill-v2` to the installed skill under `~/.claude/skills`, which is
// the copy that actually fires when a plan is asked for.
//
// **Why this needs a script.** v2 sat staged for over two weeks while v1 stayed
// live, and nothing said so — the two directories look the same from the outside
// and neither is in the repo, so no test, lint or CI step could notice. Every rule
// written into v2 in that time reached nobody. `--check` is the guard: it reports
// what differs and exits non-zero, without writing.
//
// **Do not put a backup inside `~/.claude/skills`.** Any directory there with a
// SKILL.md is registered as a skill, so an archived copy of the old ruleset becomes
// a second, competing workout skill the moment it is written — dotted name and all.
// Archives belong beside the source, which is what `../skill-v1-archive` is.
const fs = require('fs');
const path = require('path');
const os = require('os');

const SOURCE = path.join(__dirname, '..', '..', 'skill-v2');
const INSTALLED = path.join(os.homedir(), '.claude/skills/workout-plan-generator');

const FILES = [
  'SKILL.md',
  'references/schema.md',
  'references/user-profile.json',
  'references/movement-library.json',
  'references/gym-profile.json',
];

const check = process.argv.includes('--check');

if (!fs.existsSync(SOURCE)) {
  console.error(`no skill source at ${SOURCE}`);
  process.exit(1);
}

let drifted = 0;

for (const file of FILES) {
  const from = path.join(SOURCE, file);
  const to = path.join(INSTALLED, file);

  if (!fs.existsSync(from)) {
    console.error(`missing from source: ${file}`);
    process.exit(1);
  }

  const source = fs.readFileSync(from);
  const current = fs.existsSync(to) ? fs.readFileSync(to) : null;

  if (current && source.equals(current)) {
    if (check) console.log(`ok       ${file}`);
    continue;
  }

  drifted++;
  if (check) {
    console.error(`DRIFTED  ${file}${current ? '' : ' (not installed)'}`);
  } else {
    fs.mkdirSync(path.dirname(to), { recursive: true });
    fs.copyFileSync(from, to);
    console.log(`promoted ${file}`);
  }
}

if (check && drifted > 0) {
  console.error(`\n${drifted} file(s) differ from skill-v2. Run \`npm run promote-skill\`.`);
  process.exit(1);
}

if (!check && drifted === 0) console.log('already up to date.');
