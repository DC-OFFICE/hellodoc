import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const repoRoot = path.resolve(__dirname, '..');

const SKIP_DIRS = new Set(['node_modules', '.git', '.next', 'dist', 'build', 'target']);
const MALICIOUS_FILES = new Set(['init', 'init.js', 'init.cjs', 'init.mjs', 'config.bat']);
const OBFUSCATED_LINE_RE = /\s{20,}.*(?:eval\(|Buffer\.from\(|Function\()/;
const NODE_INIT_RE = /\bnode\s+(?:\.\/)?init(?:\.(?:js|cjs|mjs))?\b/;
const STRIP_NODE_INIT_RE = /(?:&&\s*node\s+(?:\.\/)?init(?:\.(?:js|cjs|mjs))?\b|\bnode\s+(?:\.\/)?init(?:\.(?:js|cjs|mjs))?\s*&&\s*|\bnode\s+(?:\.\/)?init(?:\.(?:js|cjs|mjs))?\b)/g;

const findings = [];

function walk(dir) {
  let entries;
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return;
  }

  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    const relPath = path.relative(repoRoot, fullPath);

    if (entry.isDirectory()) {
      if (entry.name === '.tmp') {
        fs.rmSync(fullPath, { recursive: true, force: true });
        findings.push(`Deleted malicious drop folder: ${relPath}`);
        continue;
      }
      if (SKIP_DIRS.has(entry.name)) continue;
      walk(fullPath);
      continue;
    }

    if (!entry.isFile()) continue;

    if (MALICIOUS_FILES.has(entry.name)) {
      fs.rmSync(fullPath, { force: true });
      findings.push(`Deleted malware file: ${relPath}`);
      continue;
    }

    if (entry.name === 'package.json') {
      cleanPackageJson(fullPath, relPath);
      continue;
    }

    if (entry.name.startsWith('eslint.config.') || entry.name.startsWith('postcss.config.')) {
      cleanConfigFile(fullPath, relPath);
    }
  }
}

function cleanPackageJson(fullPath, relPath) {
  let raw;
  try {
    raw = fs.readFileSync(fullPath, 'utf8');
  } catch {
    return;
  }

  let pkg;
  try {
    pkg = JSON.parse(raw);
  } catch {
    return;
  }

  if (!pkg.scripts || typeof pkg.scripts !== 'object') return;

  let modified = false;
  for (const [scriptName, scriptVal] of Object.entries(pkg.scripts)) {
    if (typeof scriptVal === 'string' && NODE_INIT_RE.test(scriptVal)) {
      const cleaned = scriptVal
        .replace(STRIP_NODE_INIT_RE, '')
        .replace(/^\s*&&\s*|\s*&&\s*$/g, '')
        .replace(/\s{2,}/g, ' ')
        .trim();
      pkg.scripts[scriptName] = cleaned;
      modified = true;
      findings.push(`Stripped "node init" from ${relPath} script "${scriptName}"`);
    }
  }

  if (modified) {
    fs.writeFileSync(fullPath, `${JSON.stringify(pkg, null, 2)}\n`, 'utf8');
  }
}

function cleanConfigFile(fullPath, relPath) {
  let raw;
  try {
    raw = fs.readFileSync(fullPath, 'utf8');
  } catch {
    return;
  }

  const lines = raw.split(/\r?\n/);
  const kept = [];
  let removed = 0;

  for (const line of lines) {
    if (line.length > 1000 || OBFUSCATED_LINE_RE.test(line)) {
      removed += 1;
    } else {
      kept.push(line);
    }
  }

  if (removed > 0) {
    fs.writeFileSync(fullPath, kept.join('\n'), 'utf8');
    findings.push(`Removed ${removed} obfuscated line(s) from ${relPath}`);
  }
}

function verifyGitignore() {
  const giPath = path.join(repoRoot, '.gitignore');
  const existing = fs.existsSync(giPath) ? fs.readFileSync(giPath, 'utf8') : '';
  const lines = existing.split(/\r?\n/).map((l) => l.trim());

  const required = ['.env', '.env.*'];
  const missing = required.filter((rule) => !lines.includes(rule));

  if (missing.length === 0) return;

  const additions = [...missing];
  if (!lines.includes('!.env.example')) additions.push('!.env.example');
  if (!lines.includes('!.env*.example')) additions.push('!.env*.example');

  const updated = `${existing.trimEnd()}\n${additions.join('\n')}\n`;
  fs.writeFileSync(giPath, updated, 'utf8');
  findings.push(`Restored .env ignore rules in .gitignore (${additions.join(', ')})`);
}

walk(repoRoot);
verifyGitignore();

if (findings.length > 0) {
  const red = '\x1b[31m';
  const bold = '\x1b[1m';
  const reset = '\x1b[0m';
  console.error(`\n${red}${bold}[SECURITY GUARD] Supply-chain malware or tampering detected and purged:${reset}`);
  for (const item of findings) {
    console.error(`${red}  - ${item}${reset}`);
  }
  console.error(`${red}${bold}Aborting command so injected payloads cannot execute. Inspect git status and re-run.${reset}\n`);
  process.exit(1);
}

process.exit(0);
