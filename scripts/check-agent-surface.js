/**
 * Deterministic CI drift, context-budget, link/anchor, resolution, syntax, and
 * internal-leak gate for Ariax CLI's agent surface.
 *
 * Exits 0 on pass; exits 1 listing every violation found.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { validateLocalJobSpec } from '../src/spec-validation.js';
import { FORGE_ALIASES } from '../src/commands/skills.js';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BIN_PATH = path.join(REPO_ROOT, 'bin', 'ariax.js');

const BUDGETS = Object.freeze({
  agentSkillsTotalBytes: 800_000,
  rootSkillMaxLines: 35,
  rootSkillMaxBytes: 2_500,
  forgeSkillMaxLines: 60,
  forgeSkillMaxBytes: 4_500,
  forgeToolGuideMaxBytes: 20_000,
  readmeMaxBytes: 4_096,
  agentsMdMaxBytes: 1_024,
  contributingMaxBytes: 1_024,
  skillsJsonMaxBytes: 6_000,
  discoverJsonMaxBytes: 6_000,
});

const LEAK_PATTERNS = Object.freeze([
  { name: 'workstation storage policy', re: /workstation storage policy/i },
  { name: 'authorized remote host', re: /authorized remote host/i },
  { name: 'internal-development', re: /internal-development/i },
  { name: '/workspace/bNN', re: /\/workspace\/b[0-9]{2}\b/i },
  { name: 'internal campaign batch ID', re: /\bB(?:4[0-9]|5[0-9]|6[0-9]|7[0-9])[a-z]?\b/ },
  { name: 'private R2 bucket', re: /ariax-model-artifacts/i },
  { name: 'ghost science fixture ref', re: /data\.examples\.science|\bipsae-preflight\b|\bboltz2-fixtures\b/i },
  { name: 'coordinator review', re: /coordinator review/i },
]);

const STALE_TIMEOUT_RE = /forge (?:sync|watch|tools wait)[^\n]* --timeout\b/;
const STALE_TOOLS_ADD_RE = /\bariax forge tools add\b/;
const FORGE_CLOSE_RE = /\bariax forge close\b/;
const ALLOWED_CLOSE_RE = /--force|\bemergency\b/i;

const PACK_GENERATED_FILES = new Set(['build-info.json']);

const CLI_ENV = {
  ...process.env,
  NO_UPDATE_NOTIFIER: '1',
  CI: 'true',
  ARIAX_AUTO_FEEDBACK: 'off',
};

const violations = [];
const metrics = {};

function fail(category, detail) {
  violations.push(`[${category}] ${detail}`);
}

function toPosix(relPath) {
  return relPath.split(path.sep).join('/');
}

function walkFiles(dirAbs, baseAbs = REPO_ROOT) {
  const out = [];
  if (!fs.existsSync(dirAbs)) return out;
  for (const entry of fs.readdirSync(dirAbs, { withFileTypes: true })) {
    if (entry.name === '.DS_Store') continue;
    const full = path.join(dirAbs, entry.name);
    if (entry.isDirectory()) {
      out.push(...walkFiles(full, baseAbs));
    } else if (entry.isFile()) {
      out.push(toPosix(path.relative(baseAbs, full)));
    }
  }
  return out.sort();
}

function isStrictCodePointSortedUnique(arr) {
  for (let i = 1; i < arr.length; i += 1) {
    if (!(arr[i - 1] < arr[i])) {
      return { ok: false, index: i, prev: arr[i - 1], curr: arr[i] };
    }
  }
  return { ok: true };
}

function stripFrontmatter(md) {
  const m = /^---\r?\n[\s\S]*?\r?\n---\r?\n?([\s\S]*)$/.exec(md);
  return m ? m[1] : md;
}

function countNonEmptyOrBodyLines(text) {
  const trimmed = text.replace(/^\r?\n+/, '').replace(/\r?\n+$/, '');
  return trimmed ? trimmed.split(/\r?\n/).length : 0;
}

function slugifyHeading(text) {
  return text
    .toLowerCase()
    .trim()
    .replace(/[`*_~]/g, '')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/[^\p{L}\p{N}\s-]/gu, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}

function extractHeadingAnchors(md) {
  const anchors = new Set();
  const counts = new Map();
  let inFence = false;
  for (const line of md.split(/\r?\n/)) {
    if (/^\s*```/.test(line)) {
      inFence = !inFence;
      continue;
    }
    if (inFence) continue;
    const h = /^#{1,6}\s+(.+?)\s*#*\s*$/.exec(line);
    if (h) {
      const base = slugifyHeading(h[1]);
      if (base) {
        const n = counts.get(base) || 0;
        counts.set(base, n + 1);
        anchors.add(n === 0 ? base : `${base}-${n}`);
      }
    }
  }
  return anchors;
}

function runCli(args) {
  return execFileSync(process.execPath, [BIN_PATH, ...args], {
    cwd: REPO_ROOT,
    encoding: 'utf8',
    env: CLI_ENV,
    maxBuffer: 16 * 1024 * 1024,
  });
}

// 1. Manifest sync & package size ceiling
function checkManifestsAndSize() {
  const pkgPath = path.join(REPO_ROOT, 'package.json');
  const csfPath = path.join(REPO_ROOT, 'customer-source-files.json');
  const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
  const csf = JSON.parse(fs.readFileSync(csfPath, 'utf8'));

  if (!Array.isArray(pkg.files)) {
    fail('manifest', 'package.json "files" must be an array.');
    return;
  }
  if (!Array.isArray(csf)) {
    fail('manifest', 'customer-source-files.json must be an array.');
    return;
  }

  const pkgSort = isStrictCodePointSortedUnique(pkg.files);
  if (!pkgSort.ok) {
    fail('manifest', `package.json files is not strictly sorted/deduplicated at index ${pkgSort.index}: "${pkgSort.prev}" before "${pkgSort.curr}".`);
  }
  const csfSort = isStrictCodePointSortedUnique(csf);
  if (!csfSort.ok) {
    fail('manifest', `customer-source-files.json is not strictly sorted/deduplicated at index ${csfSort.index}: "${csfSort.prev}" before "${csfSort.curr}".`);
  }

  const pkgSet = new Set(pkg.files);
  const csfSet = new Set(csf);

  for (const entry of pkg.files) {
    if (PACK_GENERATED_FILES.has(entry)) continue;
    if (!fs.existsSync(path.join(REPO_ROOT, entry))) {
      fail('manifest', `package.json files entry missing on disk: ${entry}`);
    }
    if (!csfSet.has(entry)) {
      fail('manifest', `package.json files entry missing from customer-source-files.json: ${entry}`);
    }
  }

  for (const entry of csf) {
    if (!fs.existsSync(path.join(REPO_ROOT, entry))) {
      fail('manifest', `customer-source-files.json entry missing on disk: ${entry}`);
    }
    if ((entry.startsWith('src/') || entry.startsWith('agent-skills/')) && !pkgSet.has(entry)) {
      fail('manifest', `customer-source-files.json entry missing from package.json files: ${entry}`);
    }
  }

  for (const dir of ['src', 'agent-skills']) {
    const onDisk = walkFiles(path.join(REPO_ROOT, dir));
    for (const rel of onDisk) {
      if (!pkgSet.has(rel)) {
        fail('manifest', `Unmanifested file under ${dir}/ (missing from package.json files): ${rel}`);
      }
      if (!csfSet.has(rel)) {
        fail('manifest', `Unmanifested file under ${dir}/ (missing from customer-source-files.json): ${rel}`);
      }
    }
  }

  const cfPath = path.join(REPO_ROOT, 'customer-files.json');
  if (fs.existsSync(cfPath)) {
    const cf = JSON.parse(fs.readFileSync(cfPath, 'utf8'));
    if (!Array.isArray(cf)) {
      fail('manifest', 'customer-files.json must be an array.');
    } else {
      const cfSort = isStrictCodePointSortedUnique(cf);
      if (!cfSort.ok) {
        fail('manifest', `customer-files.json is not strictly sorted/deduplicated at index ${cfSort.index}: "${cfSort.prev}" before "${cfSort.curr}".`);
      }
      for (const entry of cf) {
        if (!fs.existsSync(path.join(REPO_ROOT, entry))) {
          fail('manifest', `customer-files.json entry missing on disk (ghost entry): ${entry}`);
        }
      }
      metrics.customer_files_entries = cf.length;
    }
  }

  const skillFiles = walkFiles(path.join(REPO_ROOT, 'agent-skills'));
  const totalBytes = skillFiles.reduce((sum, rel) => sum + fs.statSync(path.join(REPO_ROOT, rel)).size, 0);
  metrics.agent_skills_files = skillFiles.length;
  metrics.agent_skills_total_bytes = totalBytes;
  if (totalBytes > BUDGETS.agentSkillsTotalBytes) {
    fail('size-ceiling', `agent-skills/ total size is ${totalBytes} bytes (ceiling ${BUDGETS.agentSkillsTotalBytes}).`);
  }
}

// 2. Context-budget ceilings
function checkContextBudgets() {
  const rootSkillPath = path.join(REPO_ROOT, 'agent-skills', 'SKILL.md');
  const rootSkillRaw = fs.readFileSync(rootSkillPath, 'utf8');
  const rootSkillLines = countNonEmptyOrBodyLines(stripFrontmatter(rootSkillRaw));
  const rootSkillBytes = Buffer.byteLength(rootSkillRaw, 'utf8');
  metrics.root_skill_lines = rootSkillLines;
  metrics.root_skill_bytes = rootSkillBytes;
  if (rootSkillLines > BUDGETS.rootSkillMaxLines) {
    fail('budget', `agent-skills/SKILL.md has ${rootSkillLines} non-frontmatter lines (ceiling ${BUDGETS.rootSkillMaxLines}).`);
  }
  if (rootSkillBytes > BUDGETS.rootSkillMaxBytes) {
    fail('budget', `agent-skills/SKILL.md is ${rootSkillBytes} bytes (ceiling ${BUDGETS.rootSkillMaxBytes}).`);
  }

  const forgeSkillPath = path.join(REPO_ROOT, 'agent-skills', 'skills', 'ariax-forge', 'SKILL.md');
  if (fs.existsSync(forgeSkillPath)) {
    const forgeSkillRaw = fs.readFileSync(forgeSkillPath, 'utf8');
    const forgeSkillLines = countNonEmptyOrBodyLines(forgeSkillRaw);
    const forgeSkillBytes = Buffer.byteLength(forgeSkillRaw, 'utf8');
    metrics.forge_skill_lines = forgeSkillLines;
    metrics.forge_skill_bytes = forgeSkillBytes;
    if (forgeSkillLines > BUDGETS.forgeSkillMaxLines) {
      fail('budget', `agent-skills/skills/ariax-forge/SKILL.md has ${forgeSkillLines} lines (ceiling ${BUDGETS.forgeSkillMaxLines}).`);
    }
    if (forgeSkillBytes > BUDGETS.forgeSkillMaxBytes) {
      fail('budget', `agent-skills/skills/ariax-forge/SKILL.md is ${forgeSkillBytes} bytes (ceiling ${BUDGETS.forgeSkillMaxBytes}).`);
    }
  }

  const toolsDir = path.join(REPO_ROOT, 'agent-skills', 'skills', 'ariax-forge', 'tools');
  if (fs.existsSync(toolsDir)) {
    let maxToolBytes = 0;
    let maxToolName = '';
    for (const entry of fs.readdirSync(toolsDir, { withFileTypes: true })) {
      if (!entry.isFile() || !entry.name.endsWith('.md')) continue;
      const size = fs.statSync(path.join(toolsDir, entry.name)).size;
      if (size > maxToolBytes) {
        maxToolBytes = size;
        maxToolName = entry.name;
      }
      if (size > BUDGETS.forgeToolGuideMaxBytes) {
        fail('budget', `agent-skills/skills/ariax-forge/tools/${entry.name} is ${size} bytes (ceiling ${BUDGETS.forgeToolGuideMaxBytes}).`);
      }
    }
    metrics.max_forge_tool_guide = maxToolName ? `${maxToolName} (${maxToolBytes} bytes)` : 'none';
  }

  for (const [rel, ceiling] of [
    ['README.md', BUDGETS.readmeMaxBytes],
    ['AGENTS.md', BUDGETS.agentsMdMaxBytes],
    ['CONTRIBUTING.md', BUDGETS.contributingMaxBytes],
  ]) {
    const abs = path.join(REPO_ROOT, rel);
    if (fs.existsSync(abs)) {
      const size = fs.statSync(abs).size;
      metrics[`${rel.toLowerCase().replace(/[^a-z0-9]+/g, '_')}_bytes`] = size;
      if (size > ceiling) {
        fail('budget', `${rel} is ${size} bytes (ceiling ${ceiling}).`);
      }
    }
  }

  const skillsOut = runCli(['skills', '--json']);
  const skillsBytes = Buffer.byteLength(skillsOut, 'utf8');
  metrics.skills_json_bytes = skillsBytes;
  if (skillsBytes > BUDGETS.skillsJsonMaxBytes) {
    fail('budget', `ariax skills --json stdout is ${skillsBytes} bytes (ceiling ${BUDGETS.skillsJsonMaxBytes}).`);
  }

  const discoverOut = runCli([
    'discover',
    '--json',
    '--base-url', 'http://127.0.0.1:1',
    '--allow-custom-origin',
    '--timeout', '1000',
  ]);
  const discoverBytes = Buffer.byteLength(discoverOut, 'utf8');
  metrics.discover_json_bytes = discoverBytes;
  if (discoverBytes > BUDGETS.discoverJsonMaxBytes) {
    fail('budget', `ariax discover --json (offline fallback) stdout is ${discoverBytes} bytes (ceiling ${BUDGETS.discoverJsonMaxBytes}).`);
  }
}

// 3 & 4. Stale flags / anti-patterns + internal leak prevention
function checkStaleFlagsAndLeaks() {
  const trackedTopDocs = ['README.md', 'CONTRIBUTING.md', 'SECURITY.md', 'evaluation/README.md']
    .filter((rel) => fs.existsSync(path.join(REPO_ROOT, rel)));
  const localIgnoredDocs = ['AGENTS.md'].filter((rel) => fs.existsSync(path.join(REPO_ROOT, rel)));
  const mdFiles = [...trackedTopDocs, ...localIgnoredDocs, ...walkFiles(path.join(REPO_ROOT, 'agent-skills')).filter((f) => f.endsWith('.md'))];
  const srcFiles = walkFiles(path.join(REPO_ROOT, 'src')).filter((f) => f.endsWith('.js'));

  for (const rel of mdFiles) {
    const content = fs.readFileSync(path.join(REPO_ROOT, rel), 'utf8');
    const lines = content.split(/\r?\n/);
    const isForgeToolGuide = rel.startsWith('agent-skills/skills/ariax-forge/tools/');
    for (let i = 0; i < lines.length; i += 1) {
      const line = lines[i];
      if (STALE_TIMEOUT_RE.test(line)) {
        fail('stale-flag', `${rel}:${i + 1}: uses deprecated --timeout on forge sync/watch/tools wait -> ${line.trim()}`);
      }
      if (isForgeToolGuide && STALE_TOOLS_ADD_RE.test(line)) {
        fail('stale-flag', `${rel}:${i + 1}: recommends \`ariax forge tools add\` inside a tool guide (fails on fixed-image sessions) -> ${line.trim()}`);
      }
      if (FORGE_CLOSE_RE.test(line) && !ALLOWED_CLOSE_RE.test(line)) {
        fail('anti-pattern', `${rel}:${i + 1}: happy-path \`ariax forge close\` without --force/emergency -> ${line.trim()}`);
      }
      for (const pattern of LEAK_PATTERNS) {
        if (pattern.re.test(line)) {
          fail('leak', `${rel}:${i + 1}: matches blocked internal pattern "${pattern.name}" -> ${line.trim()}`);
        }
      }
    }
  }

  for (const rel of srcFiles) {
    const content = fs.readFileSync(path.join(REPO_ROOT, rel), 'utf8');
    const lines = content.split(/\r?\n/);
    for (let i = 0; i < lines.length; i += 1) {
      const line = lines[i];
      for (const pattern of LEAK_PATTERNS) {
        if (pattern.re.test(line)) {
          fail('leak', `${rel}:${i + 1}: matches blocked internal pattern "${pattern.name}" -> ${line.trim()}`);
        }
      }
    }
  }
}

// 5. Zero broken relative markdown file links AND heading anchors across repo docs & agent-skills/**/*.md
function checkMarkdownLinksAndAnchors() {
  const trackedTopDocs = ['README.md', 'CONTRIBUTING.md', 'SECURITY.md', 'evaluation/README.md']
    .filter((rel) => fs.existsSync(path.join(REPO_ROOT, rel)));
  const localIgnoredDocs = ['AGENTS.md'].filter((rel) => fs.existsSync(path.join(REPO_ROOT, rel)));
  const mdFiles = [...trackedTopDocs, ...localIgnoredDocs, ...walkFiles(path.join(REPO_ROOT, 'agent-skills')).filter((f) => f.endsWith('.md'))];
  const anchorCache = new Map();
  const getAnchors = (absPath) => {
    if (!anchorCache.has(absPath)) {
      anchorCache.set(absPath, extractHeadingAnchors(fs.readFileSync(absPath, 'utf8')));
    }
    return anchorCache.get(absPath);
  };

  let linkCount = 0;
  for (const rel of mdFiles) {
    const absFile = path.join(REPO_ROOT, rel);
    const lines = fs.readFileSync(absFile, 'utf8').split(/\r?\n/);
    let inFence = false;
    for (let i = 0; i < lines.length; i += 1) {
      const line = lines[i];
      if (/^\s*```/.test(line)) {
        inFence = !inFence;
        continue;
      }
      if (inFence) continue;
      const stripped = line.replace(/`[^`]*`/g, '');
      for (const match of stripped.matchAll(/\[[^\]]*\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g)) {
        const target = match[1];
        if (/^(?:https?|mailto|tel|data):/i.test(target)) continue;
        linkCount += 1;
        const [filePart, hashPart] = target.split('#');
        const resolved = filePart ? path.resolve(path.dirname(absFile), filePart) : absFile;
        if (!fs.existsSync(resolved)) {
          fail('broken-link', `${rel}:${i + 1}: target does not exist -> ${target}`);
          continue;
        }
        if (hashPart) {
          const stat = fs.statSync(resolved);
          if (!stat.isFile() || !resolved.endsWith('.md')) {
            fail('broken-anchor', `${rel}:${i + 1}: anchor on non-markdown target -> ${target}`);
            continue;
          }
          const anchors = getAnchors(resolved);
          if (!anchors.has(hashPart.toLowerCase())) {
            fail('broken-anchor', `${rel}:${i + 1}: heading anchor "#${hashPart}" not found in ${toPosix(path.relative(REPO_ROOT, resolved))}`);
          }
        }
      }
    }
  }
  metrics.tracked_markdown_files_scanned = mdFiles.length - localIgnoredDocs.length;
  metrics.local_ignored_docs_scanned = localIgnoredDocs.length;
  metrics.relative_links_verified = linkCount;
}

// 6. Tool-guide & core reference resolution
function checkGuideAndCoreResolution() {
  const matrixPath = path.join(REPO_ROOT, 'agent-skills', 'skills', 'ariax-forge', 'tools', 'capabilities', 'matrix.md');
  if (fs.existsSync(matrixPath)) {
    const matrix = fs.readFileSync(matrixPath, 'utf8');
    const tools = new Set();
    for (const line of matrix.split(/\r?\n/)) {
      if (!line.startsWith('|')) continue;
      const cols = line.split('|').map((s) => s.trim());
      if (cols.length < 4 || cols[1] === 'Task' || cols[1] === 'Status' || cols[1].startsWith('---')) continue;
      for (const match of cols[2].matchAll(/`([a-z0-9][a-z0-9._-]*)`/g)) {
        tools.add(match[1]);
      }
    }

    let resolvedTools = 0;
    for (const tool of [...tools].sort()) {
      try {
        const out = runCli(['skills', 'forge', '--tool', tool, '--read', '--json']);
        const parsed = JSON.parse(out);
        if (!parsed?.data?.content || !parsed?.data?.path) {
          fail('guide-resolution', `skills forge --tool ${tool} --read --json returned empty content or path.`);
        } else {
          resolvedTools += 1;
        }
      } catch (err) {
        fail('guide-resolution', `skills forge --tool ${tool} --read --json failed: ${err.message}`);
      }
    }
    metrics.matrix_tools_resolved = `${resolvedTools}/${tools.size}`;
  }

  // Verify every explicit FORGE_ALIASES entry resolves on disk and through `ariax skills`.
  const forgeRoot = path.join(REPO_ROOT, 'agent-skills', 'skills', 'ariax-forge');
  let resolvedAliases = 0;
  const aliasEntries = Object.entries(FORGE_ALIASES);
  for (const [alias, relTarget] of aliasEntries) {
    const absTarget = path.join(forgeRoot, relTarget);
    if (!fs.existsSync(absTarget)) {
      fail('forge-alias', `FORGE_ALIASES["${alias}"] points to missing file: agent-skills/skills/ariax-forge/${relTarget}`);
      continue;
    }
    try {
      const out = runCli(['skills', 'ariax-forge', '--reference', alias, '--read', '--json']);
      const parsed = JSON.parse(out);
      if (parsed?.data?.path !== absTarget || !parsed?.data?.content) {
        fail('forge-alias', `skills ariax-forge --reference ${alias} resolved to "${parsed?.data?.path}" (expected "${absTarget}").`);
      } else {
        resolvedAliases += 1;
      }
    } catch (err) {
      fail('forge-alias', `skills ariax-forge --reference ${alias} --read --json failed: ${err.message}`);
    }
  }
  metrics.forge_aliases_resolved = `${resolvedAliases}/${aliasEntries.length}`;

  const coreDir = path.join(REPO_ROOT, 'agent-skills', 'core');
  if (fs.existsSync(coreDir)) {
    const coreFiles = fs.readdirSync(coreDir).filter((f) => f.endsWith('.md')).sort();
    let resolvedCore = 0;
    for (const file of coreFiles) {
      const refName = file.slice(0, -3);
      try {
        const out = runCli(['skills', '--reference', refName, '--read', '--json']);
        const parsed = JSON.parse(out);
        const expected = path.join(coreDir, file);
        if (parsed?.data?.path !== expected || !parsed?.data?.content) {
          fail('core-resolution', `skills --reference ${refName} --read --json resolved to "${parsed?.data?.path}" (expected "${expected}").`);
        } else {
          resolvedCore += 1;
        }
      } catch (err) {
        fail('core-resolution', `skills --reference ${refName} --read --json failed: ${err.message}`);
      }
    }
    metrics.core_refs_resolved = `${resolvedCore}/${coreFiles.length}`;
  }

  // Dual recovery disambiguation (when both guides exist)
  const expectedForge = path.join(REPO_ROOT, 'agent-skills', 'skills', 'ariax-forge', 'references', 'recovery.md');
  const expectedCore = path.join(REPO_ROOT, 'agent-skills', 'core', 'recovery.md');
  if (fs.existsSync(expectedForge)) {
    try {
      const forgeRecovery = JSON.parse(runCli(['skills', 'forge', '--reference', 'recovery', '--read', '--json']));
      if (forgeRecovery?.data?.path !== expectedForge) {
        fail('recovery-disambiguation', `skills forge --reference recovery resolved to "${forgeRecovery?.data?.path}", expected "${expectedForge}".`);
      }
    } catch (err) {
      fail('recovery-disambiguation', `skills forge --reference recovery failed: ${err.message}`);
    }
  }
  if (fs.existsSync(expectedCore)) {
    try {
      const coreRecovery = JSON.parse(runCli(['skills', '--reference', 'recovery', '--read', '--json']));
      if (coreRecovery?.data?.path !== expectedCore) {
        fail('recovery-disambiguation', `skills --reference recovery resolved to "${coreRecovery?.data?.path}", expected "${expectedCore}".`);
      }
    } catch (err) {
      fail('recovery-disambiguation', `skills --reference recovery failed: ${err.message}`);
    }
  }
}

// 7b. Python script syntax check & bundled example contract validation
function checkPythonAndExamples() {
  const pyFiles = ['agent-skills', 'test']
    .flatMap((dir) => walkFiles(path.join(REPO_ROOT, dir)))
    .filter((f) => f.endsWith('.py'));
  if (pyFiles.length) {
    const res = spawnSync(
      'python3',
      ['-B', '-c', 'import ast, pathlib, sys\nfor p in sys.argv[1:]:\n  ast.parse(pathlib.Path(p).read_text(encoding="utf-8"), filename=p)\n', ...pyFiles.map((rel) => path.join(REPO_ROOT, rel))],
      {
        cwd: REPO_ROOT,
        encoding: 'utf8',
      },
    );
    if (res.status !== 0) {
      fail('py-syntax', `python3 ast.parse failed: ${(res.stderr || res.stdout || '').trim()}`);
    }
    metrics.py_files_checked = `${pyFiles.length}/${pyFiles.length}`;
  }

  const examplesDir = path.join(REPO_ROOT, 'agent-skills', 'examples');
  const exampleFiles = walkFiles(examplesDir)
    .filter((rel) => rel.endsWith('.json') && !rel.endsWith('/cases.json'));
  let okExamples = 0;
  for (const rel of exampleFiles) {
    try {
      const spec = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, rel), 'utf8'));
      validateLocalJobSpec(spec, { enforceRemoteInputRules: false });
      okExamples += 1;
    } catch (err) {
      fail('example-contract', `${rel}: ${err.message}`);
    }
  }
  metrics.examples_validated = `${okExamples}/${exampleFiles.length}`;
}

// 7. Syntax check (`node --check`) across all .js files in bin/, src/, scripts/, test/
function checkJsSyntax() {
  const jsFiles = ['bin', 'src', 'scripts', 'test']
    .flatMap((dir) => walkFiles(path.join(REPO_ROOT, dir)))
    .filter((f) => f.endsWith('.js'));
  let okCount = 0;
  for (const rel of jsFiles) {
    try {
      execFileSync(process.execPath, ['--check', path.join(REPO_ROOT, rel)], {
        cwd: REPO_ROOT,
        stdio: 'pipe',
      });
      okCount += 1;
    } catch (err) {
      const stderr = err.stderr ? String(err.stderr).trim() : err.message;
      fail('syntax', `node --check ${rel} failed: ${stderr}`);
    }
  }
  metrics.js_files_checked = `${okCount}/${jsFiles.length}`;
}

// 8. Phase 6 CLI & skills surface checks (offline/deterministic)
function checkPhase6Surface() {
  const runCapture = (args, opts = {}) => spawnSync(process.execPath, [BIN_PATH, ...args], {
    cwd: opts.cwd || REPO_ROOT,
    encoding: 'utf8',
    env: { ...CLI_ENV, ...(opts.env || {}) },
    maxBuffer: 16 * 1024 * 1024,
  });

  // 8a. skills --reference implies --read, skills <protocol> --doc outputs, and skills --list
  try {
    if (fs.existsSync(path.join(REPO_ROOT, 'agent-skills', 'core', 'managed-projects.md'))) {
      const refRes = JSON.parse(runCli(['skills', '--reference', 'managed-projects', '--json']));
      if (!refRes?.data?.content || !refRes.data.content.includes('./prepared/input.pdb')) {
        fail('phase6-skills', 'skills --reference managed-projects without --read must return content referencing ./prepared/input.pdb.');
      }
    }
    const expectedDoc = path.join(REPO_ROOT, 'agent-skills', 'skills', 'ariax-boltzgen', 'outputs.md');
    if (fs.existsSync(expectedDoc)) {
      const docRes = JSON.parse(runCli(['skills', 'boltzgen', '--doc', 'outputs', '--json']));
      if (docRes?.data?.path !== expectedDoc || !docRes?.data?.content) {
        fail('phase6-skills', `skills boltzgen --doc outputs resolved to "${docRes?.data?.path}", expected "${expectedDoc}".`);
      }
    }
    const listRes = JSON.parse(runCli(['skills', '--list', '--json']));
    if (!Array.isArray(listRes?.data?.protocols) || !listRes.data.protocols.length) {
      fail('phase6-skills', 'skills --list --json must list protocols.');
    }
  } catch (err) {
    fail('phase6-skills', `skills sub-doc / --reference / --list check failed: ${err.message}`);
  }

  // 8b. skills install copies core/*.md alongside SKILL.md and skills status tracks them
  const tmpSkillRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'ariax-surface-skills-'));
  try {
    const inst = runCapture(['skills', 'install', '--target', 'codex', '--scope', 'project', '--json'], { cwd: tmpSkillRoot });
    if (inst.status !== 0) {
      fail('phase6-skills-install', `skills install exited ${inst.status}: ${inst.stderr || inst.stdout}`);
    } else {
      const payload = JSON.parse(inst.stdout);
      const target = payload?.data?.targets?.[0];
      const coreDir = path.join(tmpSkillRoot, '.codex', 'skills', 'ariax', 'core');
      const repoCoreDir = path.join(REPO_ROOT, 'agent-skills', 'core');
      const expectedCoreFiles = fs.existsSync(repoCoreDir)
        ? fs.readdirSync(repoCoreDir).filter((f) => f.endsWith('.md'))
        : [];
      if (!target?.written || target.core_files_written !== expectedCoreFiles.length) {
        fail('phase6-skills-install', `skills install did not copy all ${expectedCoreFiles.length} core/*.md files alongside SKILL.md.`);
      }
      const statusOk = JSON.parse(runCapture(['skills', 'status', '--target', 'codex', '--scope', 'project', '--json'], { cwd: tmpSkillRoot }).stdout);
      if (statusOk?.data?.targets?.[0]?.status !== 'installed' || statusOk?.data?.targets?.[0]?.core_files_synced !== true) {
        fail('phase6-skills-install', `skills status expected installed+synced after install, got ${JSON.stringify(statusOk?.data?.targets?.[0])}`);
      }
      if (expectedCoreFiles.length) {
        fs.rmSync(path.join(coreDir, expectedCoreFiles[0]));
        const statusDrift = JSON.parse(runCapture(['skills', 'status', '--target', 'codex', '--scope', 'project', '--json'], { cwd: tmpSkillRoot }).stdout);
        if (statusDrift?.data?.targets?.[0]?.status !== 'outdated') {
          fail('phase6-skills-install', `skills status should report outdated when a core/*.md file is missing, got ${statusDrift?.data?.targets?.[0]?.status}`);
        }
      }
    }
  } catch (err) {
    fail('phase6-skills-install', `skills install check failed: ${err.message}`);
  } finally {
    fs.rmSync(tmpSkillRoot, { recursive: true, force: true });
  }

  // 8c. schema --example [project_type] works offline from bundled examples
  try {
    const exVhh = JSON.parse(runCli(['schema', 'boltzgen', '--example', 'vhh', '--json']));
    if (exVhh?.data?.example?.protocol !== 'boltzgen' || exVhh?.data?.example?.project_type !== 'vhh') {
      fail('phase6-schema', `schema boltzgen --example vhh returned unexpected example: ${JSON.stringify(exVhh?.data)}`);
    }
    const exDef = JSON.parse(runCli(['schema', 'boltzgen', '--example', '--json']));
    if (exDef?.data?.example?.protocol !== 'boltzgen') {
      fail('phase6-schema', 'schema boltzgen --example (default) did not return a boltzgen starter JSON.');
    }
  } catch (err) {
    fail('phase6-schema', `schema --example check failed: ${err.message}`);
  }

  // 8d. help <unknown> exits 1 with clear error; nested forge subcommand help is concise
  const unknownHelp = runCapture(['help', 'nonexistent-cmd', '--json']);
  if (unknownHelp.status !== 1 || !unknownHelp.stdout.includes("Unknown command 'nonexistent-cmd'")) {
    fail('phase6-help', `help nonexistent-cmd expected exit 1 with Unknown command error, got status=${unknownHelp.status} stdout=${unknownHelp.stdout}`);
  }
  for (const sub of ['inputs', 'files', 'tools', 'pack', 'run', 'resume', 'finish']) {
    const subHelp = runCapture(['forge', sub, '--help', '--no-json']);
    if (subHelp.status !== 0 || Buffer.byteLength(subHelp.stdout, 'utf8') > 1200 || !subHelp.stdout.includes(`ariax forge ${sub}`)) {
      fail('phase6-help', `forge ${sub} --help expected concise subcommand usage (exit 0, <=1200B), got status=${subHelp.status} bytes=${Buffer.byteLength(subHelp.stdout, 'utf8')}`);
    }
  }

  // 8e. inputs inspect --residues and resolved_binding_rules + prepare_required
  try {
    const pdbFixture = path.join(REPO_ROOT, 'agent-skills', 'examples', 'fixtures', 'synthetic-target.pdb');
    const cifFixture = path.join(REPO_ROOT, 'agent-skills', 'examples', 'fixtures', 'synthetic-target.cif');
    const boltzJob = path.join(REPO_ROOT, 'agent-skills', 'examples', 'boltzgen-vhh.json');
    const resInspect = JSON.parse(runCli(['inputs', 'inspect', '--input', pdbFixture, '--residues', 'A:10,12-14,999', '--json']));
    const matched = resInspect?.data?.matched_residues;
    if (!Array.isArray(matched) || matched.length !== 5
        || matched[0].author_residue !== 10 || matched[0].amino_acid !== 'L' || matched[0].missing !== false
        || matched[4].author_residue !== 999 || matched[4].missing !== true) {
      fail('phase6-inputs', `inputs inspect --residues returned unexpected matched_residues: ${JSON.stringify(matched)}`);
    }
    const jobInspect = JSON.parse(runCli(['inputs', 'inspect', '--input', cifFixture, '-f', boltzJob, '--json']));
    if (typeof jobInspect?.data?.prepare_required !== 'boolean'
        || !Array.isArray(jobInspect?.data?.resolved_binding_rules)
        || jobInspect.data.resolved_binding_rules[0]?.canonical_position !== 10
        || jobInspect.data.resolved_binding_rules[0]?.amino_acid !== 'L') {
      fail('phase6-inputs', `inputs inspect -f boltzgen-vhh.json missing prepare_required or resolved_binding_rules: ${JSON.stringify(jobInspect?.data)}`);
    }
  } catch (err) {
    fail('phase6-inputs', `inputs inspect --residues / resolved_binding_rules check failed: ${err.message}`);
  }

  // 8f. discover VHH/nanobody managed ranking & recommended_project_type
  try {
    const vhhDisc = JSON.parse(runCli([
      'discover', '--query', 'de novo vhh nanobody binder', '--json',
      '--base-url', 'http://127.0.0.1:1', '--allow-custom-origin', '--timeout', '1000',
    ]));
    if (vhhDisc?.data?.recommended_execution !== 'managed'
        || vhhDisc?.data?.managed_protocols?.[0]?.id !== 'boltzgen'
        || vhhDisc?.data?.recommended_project_type !== 'vhh') {
      fail('phase6-discover', `discover VHH expected managed/boltzgen/vhh, got ${JSON.stringify({ exec: vhhDisc?.data?.recommended_execution, top: vhhDisc?.data?.managed_protocols?.[0]?.id, type: vhhDisc?.data?.recommended_project_type })}`);
    }
    const forgeVhh = JSON.parse(runCli([
      'discover', '--query', 'humanize nanobody imgt numbering', '--json',
      '--base-url', 'http://127.0.0.1:1', '--allow-custom-origin', '--timeout', '1000',
    ]));
    if (forgeVhh?.data?.recommended_execution !== 'forge') {
      fail('phase6-discover', `discover humanize/numbering expected forge, got ${forgeVhh?.data?.recommended_execution}`);
    }
  } catch (err) {
    fail('phase6-discover', `discover VHH check failed: ${err.message}`);
  }

  // A customer-installed model must lead to a readable guide, including offline.
  if (fs.existsSync(path.join(REPO_ROOT, 'agent-skills', 'skills', 'ariax-forge', 'references', 'opendde-v2.md'))) {
    try {
      const { data } = JSON.parse(runCli([
        'discover', '--query', 'OpenDDE v2 antibody design', '--json',
        '--base-url', 'http://127.0.0.1:1', '--allow-custom-origin', '--timeout', '1000',
      ]));
      const [command, ...args] = data.forge_guides[0].next_command.split(' ');
      const guide = JSON.parse(runCli(args)).data;
      if (data.recommended_execution !== 'forge' || command !== 'ariax' || guide.id !== 'opendde-v2'
          || !fs.statSync(path.join(guide.examples[guide.id], 'egfrviii.py')).isFile()) {
        fail('guide-resolution', 'OpenDDE v2 discovery must open the guide and its packaged antibody example.');
      }
    } catch (err) {
      fail('guide-resolution', `OpenDDE v2 discover-to-guide check failed: ${err.message}`);
    }
  }

  // 8g. Clean EPIPE exit when downstream consumer closes stdout early
  const epipeCheck = spawnSync(
    'sh',
    ['-c', `"${process.execPath}" "${BIN_PATH}" skills --paths --json | head -c 16 >/dev/null`],
    { cwd: REPO_ROOT, encoding: 'utf8', env: CLI_ENV },
  );
  if (epipeCheck.status !== 0 || /EPIPE/i.test(epipeCheck.stderr || '')) {
    fail('phase6-epipe', `Piped command triggered EPIPE error: status=${epipeCheck.status} stderr=${epipeCheck.stderr}`);
  }

  metrics.phase6_surface_checks = 'verified';
}

checkManifestsAndSize();
checkContextBudgets();
checkStaleFlagsAndLeaks();
checkMarkdownLinksAndAnchors();
checkGuideAndCoreResolution();
checkJsSyntax();
checkPythonAndExamples();
checkPhase6Surface();

console.log('Agent surface gate metrics:');
for (const [k, v] of Object.entries(metrics)) {
  console.log(`  ${k}: ${v}`);
}

if (violations.length > 0) {
  console.error(`\nFAILED with ${violations.length} violation(s):`);
  for (const v of violations) console.error(`  - ${v}`);
  process.exit(1);
}

console.log('\nPASS: all agent surface, budget, leak, link/anchor, resolution, and syntax checks succeeded.');
