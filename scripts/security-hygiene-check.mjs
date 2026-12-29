#!/usr/bin/env node
/**
 * Repository security & hygiene check.
 *
 * Usage:
 *   node scripts/security-hygiene-check.mjs           # Scan all tracked files (CI)
 *   node scripts/security-hygiene-check.mjs --staged  # Scan staged files (pre-commit)
 */

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const isStaged = process.argv.includes('--staged');

const CODE_EXTENSIONS = new Set([
  '.js',
  '.mjs',
  '.cjs',
  '.ts',
  '.tsx',
  '.jsx',
  '.json',
]);

const SKIP_FILES = new Set(['package-lock.json', 'pnpm-lock.yaml', 'scripts/security-hygiene-check.mjs']);

const OBFUSCATION_PATTERNS = [
  { name: '80+ consecutive spaces (off-screen payload padding)', regex: / {80,}/ },
  { name: 'ethplorer payload indicator', regex: new RegExp('api\\.eth' + 'plorer\\.io', 'i') },
  { name: 'publicnode RPC payload indicator', regex: new RegExp('ethereum\\.pub' + 'licnode\\.com', 'i') },
  { name: 'RPC transaction-by-hash loader indicator', regex: new RegExp('eth_getTrans' + 'actionByHash') },
  { name: 'indirect eval call', regex: /\(\s*0\s*,\s*eval\s*\)/ },
  { name: 'dynamic new Function constructor', regex: /\bnew\s+Function\s*\(/ },
];

function git(args) {
  return execFileSync('git', args, { encoding: 'utf8' }).trim();
}

function getTargetFiles() {
  const args = isStaged
    ? ['diff', '--cached', '--name-only', '--diff-filter=ACMR']
    : ['ls-files'];
  const out = git(args);
  return out ? out.split(/\r?\n/).filter(Boolean) : [];
}

function readTargetContent(file) {
  if (isStaged) {
    return execFileSync('git', ['show', `:${file}`], { encoding: 'utf8' });
  }
  return fs.readFileSync(file, 'utf8');
}

function checkFiles(files) {
  const errors = [];

  for (const file of files) {
    const normalized = file.replace(/\\/g, '/');

    if (/(^|\/)init$/.test(normalized)) {
      errors.push(`Forbidden 'init' file detected: ${normalized}`);
      continue;
    }

    if (isStaged && /(^|\/)\.env($|\.)/.test(normalized) && !/\.example$/.test(normalized)) {
      errors.push(`Refusing to commit secret env file: ${normalized}`);
      continue;
    }

    if (SKIP_FILES.has(normalized)) continue;

    const ext = path.extname(normalized).toLowerCase();
    if (!CODE_EXTENSIONS.has(ext)) continue;

    let content;
    try {
      content = readTargetContent(normalized);
    } catch {
      continue;
    }

    if (path.basename(normalized) === 'package.json' && /\bnode\s+init\b/.test(content)) {
      errors.push(`Forbidden 'node init' script found in ${normalized}`);
    }

    const lines = content.split(/\r?\n/);
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      for (const { name, regex } of OBFUSCATION_PATTERNS) {
        if (regex.test(line)) {
          errors.push(`Suspicious pattern (${name}) in ${normalized}:${i + 1}`);
        }
      }
    }
  }

  if (isStaged) {
    const pkgFiles = files.filter((f) => path.basename(f) === 'package.json');
    const hasLockfile = files.some((f) => f.replace(/\\/g, '/') === 'package-lock.json');

    if (pkgFiles.length > 0 && !hasLockfile) {
      for (const pkg of pkgFiles) {
        const diff = git(['diff', '--cached', '--', pkg]);
        if (/^[+-]\s*"(?:dependencies|devDependencies|optionalDependencies|peerDependencies)"/m.test(diff) ||
            /^[+-]\s*"[^"]+":\s*"[\^~>=<0-9*]|workspace:/m.test(diff)) {
          errors.push(
            `${pkg} was modified without updating package-lock.json. Run 'npm install' and stage package-lock.json.`,
          );
        }
      }
    }
  }

  return errors;
}

const files = getTargetFiles();
const errors = checkFiles(files);

if (errors.length > 0) {
  console.error('\n[security-hygiene-check] FAILED:\n');
  for (const err of errors) {
    console.error(`  - ${err}`);
  }
  console.error('');
  process.exit(1);
}

console.log(`[security-hygiene-check] Passed (${files.length} files checked).`);
