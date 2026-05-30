'use strict';

const fs = require('fs');
const path = require('path');
const { serialize, deserialize, migrate } = require('./index.js');

class SnapshotStore {
  constructor(dir) {
    if (!dir) throw new Error('SnapshotStore requires a directory');
    this.dir = dir;
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  }

  save(snap, name) {
    const filename = (name || snap.fingerprint || Date.now().toString()) + '.json';
    const filePath = path.join(this.dir, filename);
    fs.writeFileSync(filePath, serialize(snap, 'json'));
    return filePath;
  }

  load(nameOrPath) {
    const filePath = path.isAbsolute(nameOrPath)
      ? nameOrPath
      : path.join(this.dir, nameOrPath.endsWith('.json') ? nameOrPath : nameOrPath + '.json');
    const text = fs.readFileSync(filePath, 'utf8');
    return migrate(deserialize(text, 'json'));
  }

  list() {
    if (!fs.existsSync(this.dir)) return [];
    return fs
      .readdirSync(this.dir)
      .filter(f => f.endsWith('.json'))
      .map(f => f.replace(/\.json$/, ''));
  }

  exists(name) {
    return fs.existsSync(path.join(this.dir, name + '.json'));
  }

  delete(name) {
    const filePath = path.join(this.dir, name + '.json');
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
      return true;
    }
    return false;
  }
}

module.exports = { SnapshotStore };
