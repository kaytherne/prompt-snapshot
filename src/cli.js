#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');
const { buildSnapshot, diffSnapshots, serialize, deserialize, migrate } = require('./index.js');
const { SnapshotStore } = require('./store.js');
const adapters = require('./adapters.js');

function usage() {
  console.log(`prompt-snapshot - capture and replay LLM conversation context

Usage:
  prompt-snapshot capture <input.json> [-o snap.json] [--provider openai|mistral|google|ollama|generic]
  prompt-snapshot diff <a.json> <b.json>
  prompt-snapshot show <snap.json> [--format json|yaml]
  prompt-snapshot list [--dir ./snapshots]

Options:
  -o, --output FILE     Output path
      --dir DIR         Snapshot directory (default ./snapshots)
      --provider P      Provider for capture (default: generic)
      --format FMT      json (default), yaml
  -h, --help            Show this help
`);
}

const args = process.argv.slice(2);
if (args.length === 0 || args.includes('-h') || args.includes('--help')) {
  usage();
  process.exit(0);
}

const cmd = args.shift();
const positional = [];
const flags = {};

for (let i = 0; i < args.length; i++) {
  const a = args[i];
  if (a === '-o' || a === '--output') flags.output = args[++i];
  else if (a === '--dir') flags.dir = args[++i];
  else if (a === '--provider') flags.provider = args[++i];
  else if (a === '--format') flags.format = args[++i];
  else positional.push(a);
}

function loadJson(p) {
  return JSON.parse(fs.readFileSync(p, 'utf8'));
}

if (cmd === 'capture') {
  const inputPath = positional[0];
  if (!inputPath) {
    console.error('error: capture requires input file');
    process.exit(2);
  }
  const data = loadJson(inputPath);
  const provider = flags.provider || 'generic';
  let snap;
  switch (provider) {
    case 'openai': snap = adapters.fromOpenAI(data.request, data.response); break;
    case 'mistral': snap = adapters.fromMistral(data.request, data.response); break;
    case 'google': snap = adapters.fromGoogle(data.request, data.response); break;
    case 'ollama': snap = adapters.fromOllama(data.request, data.response); break;
    case 'generic': snap = buildSnapshot(data); break;
    default:
      console.error('unknown provider: ' + provider);
      process.exit(2);
  }
  const out = serialize(snap, 'json');
  if (flags.output) {
    fs.writeFileSync(flags.output, out);
    console.error('wrote ' + flags.output + ' (fingerprint: ' + snap.fingerprint + ')');
  } else {
    process.stdout.write(out + '\n');
  }
} else if (cmd === 'diff') {
  const [aPath, bPath] = positional;
  if (!aPath || !bPath) {
    console.error('error: diff requires two snapshot files');
    process.exit(2);
  }
  const a = migrate(loadJson(aPath));
  const b = migrate(loadJson(bPath));
  const result = diffSnapshots(a, b);
  if (result.equal) {
    console.log('snapshots are equivalent');
    process.exit(0);
  }
  console.log('snapshots differ in ' + result.changes.length + ' field(s):');
  for (const c of result.changes) {
    console.log('  - ' + c.field);
  }
  process.exit(1);
} else if (cmd === 'show') {
  const inputPath = positional[0];
  if (!inputPath) {
    console.error('error: show requires snapshot file');
    process.exit(2);
  }
  const snap = migrate(loadJson(inputPath));
  process.stdout.write(serialize(snap, flags.format || 'json') + '\n');
} else if (cmd === 'list') {
  const dir = flags.dir || './snapshots';
  if (!fs.existsSync(dir)) {
    console.error('directory not found: ' + dir);
    process.exit(1);
  }
  const store = new SnapshotStore(dir);
  for (const name of store.list()) console.log(name);
} else {
  console.error('unknown command: ' + cmd);
  usage();
  process.exit(2);
}
