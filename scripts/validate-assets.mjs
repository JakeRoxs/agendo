import { execFileSync } from 'node:child_process';
import { readFileSync, statSync } from 'node:fs';

const skill = 'resources/skill';
const canvas = 'resources/canvas/agendo-work-session';
const required = [
  ...['.skill-meta.json', 'SKILL.md', 'reconcile.md', 'subagent-workflow.md', 'assets/todo-template.md']
    .map(file => `${skill}/${file}`),
  ...[
    '.canvas-meta.json', 'copilot-extension.json', 'extension.mjs', 'server.mjs',
    'agent-requests.mjs', 'approval.mjs', 'board.html', 'board.mjs', 'digest.mjs',
    'errors.mjs', 'markdown.mjs', 'page.mjs', 'proposals.mjs', 'settings.mjs',
    'statusLifecycle.js', 'todos.mjs', 'assets/page.css', 'assets/page.js', 'assets/settings.js',
  ].map(file => `${canvas}/${file}`),
];

const versionPattern = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?$/;
const read = file => readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');

function readMetadata(file, name) {
  let metadata;
  try {
    metadata = JSON.parse(read(file));
  } catch (error) {
    throw new Error(`${file}: ${error.message}`);
  }
  if (metadata?.name !== name) throw new Error(`${file}: expected name "${name}"`);
  return metadata;
}

function validateSources() {
  for (const file of required) {
    if (!statSync(new URL(`../${file}`, import.meta.url), { throwIfNoEntry: false })?.isFile()) {
      throw new Error(`Missing required asset: ${file}`);
    }
  }

  const skillMeta = readMetadata(`${skill}/.skill-meta.json`, 'agendo');
  const canvasMeta = readMetadata(`${canvas}/.canvas-meta.json`, 'agendo-work-session');
  const canvasManifest = readMetadata(`${canvas}/copilot-extension.json`, canvasMeta.name);
  for (const [file, metadata] of [[`${skill}/.skill-meta.json`, skillMeta], [`${canvas}/.canvas-meta.json`, canvasMeta]]) {
    if (typeof metadata.version !== 'string' || !versionPattern.test(metadata.version)) {
      throw new Error(`${file}: invalid component version "${metadata.version}"`);
    }
  }
  // The manifest version describes the Copilot format, independently of the component version.
  if (!Number.isInteger(canvasManifest.version) || canvasManifest.version < 1) {
    throw new Error(`${canvas}/copilot-extension.json: expected a positive integer manifest version`);
  }

  const frontmatter = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec(read(`${skill}/SKILL.md`))?.[1];
  if (!frontmatter) throw new Error(`${skill}/SKILL.md: missing frontmatter`);
  for (const field of ['name', 'version']) {
    const entries = frontmatter.split(/\r?\n/).filter(line => line.startsWith(`${field}:`));
    const value = entries[0]?.slice(field.length + 1).trim();
    if (entries.length !== 1 || value !== skillMeta[field]) {
      throw new Error(`${skill}/SKILL.md: expected one ${field} matching .skill-meta.json ("${skillMeta[field]}"), found "${value}"`);
    }
  }
}

function validateArchive(archive) {
  const entries = new Set(execFileSync('/usr/bin/unzip', ['-Z1', archive], { encoding: 'utf8' }).split(/\r?\n/));
  const missing = required.filter(file => !entries.has(`extension/${file}`));
  if (missing.length) throw new Error(`${archive}: missing packaged assets:\n${missing.join('\n')}`);
}

try {
  validateSources();
  if (process.argv[2]) validateArchive(process.argv[2]);
  console.log('Agendo skill and canvas assets validated.');
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
