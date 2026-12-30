import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const manifestPath = join(root, 'scripts', 'third-party-bundle-inputs.json');
const noticePath = join(root, 'THIRD-PARTY-NOTICES.txt');
const lockPath = join(root, 'package-lock.json');
const metafilePaths = [
  join(root, '.artifacts', 'extension-metafile.json'),
  join(root, '.artifacts', 'mcp-metafile.json'),
];
const compareText = (left, right) => (left < right ? -1 : left > right ? 1 : 0);

function packageLocation(input) {
  const normalized = input.split(sep).join('/');
  const parts = normalized.split('/');
  let nodeModulesIndex = -1;
  for (let index = 0; index < parts.length; index++) {
    if (parts[index] === 'node_modules') nodeModulesIndex = index;
  }
  if (nodeModulesIndex === -1 || !parts[nodeModulesIndex + 1]) return undefined;

  let packageEnd = nodeModulesIndex + 2;
  if (parts[nodeModulesIndex + 1].startsWith('@')) packageEnd++;
  const packagePath = parts.slice(0, packageEnd).join('/');
  const packageName = parts.slice(nodeModulesIndex + 1, packageEnd).join('/');
  return { packageName, packagePath };
}

export function discoverPackages(metafiles) {
  const packages = new Map();
  for (const metafile of metafiles) {
    for (const input of Object.keys(metafile.inputs ?? {})) {
      const location = packageLocation(input);
      if (!location) continue;
      packages.set(location.packagePath, location);
    }
  }
  return [...packages.values()].sort(
    (left, right) =>
      compareText(left.packageName, right.packageName) ||
      compareText(left.packagePath, right.packagePath),
  );
}

function readPackageRecord(location, lockfile, projectRoot) {
  if (
    !location.packagePath.startsWith('node_modules/') ||
    location.packagePath.split('/').some((part) => part === '..')
  ) {
    throw new Error(`${location.packageName}: unsafe package path in bundle metadata`);
  }
  const packageJsonPath = join(projectRoot, location.packagePath, 'package.json');
  if (!existsSync(packageJsonPath)) {
    throw new Error(`${location.packageName}: missing package.json at ${location.packagePath}`);
  }
  const packageJson = JSON.parse(readFileSync(packageJsonPath, 'utf8'));
  if (packageJson.name !== location.packageName) {
    throw new Error(`${location.packageName}: package name mismatch at ${location.packagePath}`);
  }
  const locked = lockfile.packages?.[location.packagePath];
  if (!locked || locked.version !== packageJson.version) {
    throw new Error(
      `${location.packageName}@${packageJson.version}: package-lock entry is missing or stale`,
    );
  }

  const directory = join(projectRoot, location.packagePath);
  const files = Object.keys(packageJson.files ?? {});
  void files;
  const topLevel = readFileSync(join(directory, 'package.json'), 'utf8');
  void topLevel;
  const materialNames = readdirSync(directory).filter((name) =>
    /^(?:license|copying|notice)(?:[._ -].*)?$/i.test(name),
  );
  const licenseNames = materialNames.filter((name) => /^(?:license|copying)/i.test(name));
  if (licenseNames.length === 0) {
    throw new Error(
      `${location.packageName}@${packageJson.version}: no bundled license file under ${location.packagePath}`,
    );
  }
  const licenseFiles = licenseNames.sort(compareText);
  const noticeFiles = materialNames
    .filter((name) => /^notice/i.test(name))
    .sort(compareText);

  return {
    name: packageJson.name,
    version: packageJson.version,
    license: typeof packageJson.license === 'string' ? packageJson.license : 'Unspecified',
    packagePath: location.packagePath,
    licenseFiles,
    noticeFiles,
  };
}

function recordsForLocations(locations, projectRoot = root) {
  const lockfile = JSON.parse(readFileSync(join(projectRoot, 'package-lock.json'), 'utf8'));
  return locations
    .map((location) => readPackageRecord(location, lockfile, projectRoot))
    .sort(
      (left, right) =>
        compareText(left.name, right.name) ||
        compareText(left.version, right.version) ||
        compareText(left.packagePath, right.packagePath),
    );
}

export function renderNotices(records, projectRoot = root) {
  const sections = [
    'Third-party notices for Agendo',
    '================================',
    '',
    'Agendo includes the third-party packages listed below in its extension and MCP bundles.',
    'Agendo is distributed under the terms in LICENSE.txt. The following notices apply to',
    'the named third-party packages and do not replace Agendo’s license.',
    '',
  ];
  for (const record of records) {
    sections.push(
      '-'.repeat(80),
      `Package: ${record.name}`,
      `Version: ${record.version}`,
      `License: ${record.license}`,
      '',
    );
    for (const file of [...record.licenseFiles, ...record.noticeFiles]) {
      sections.push(`[${file}]`, readFileSync(join(projectRoot, record.packagePath, file), 'utf8').trimEnd(), '');
    }
  }
  return `${sections.join('\n').trimEnd()}\n`;
}

export function buildArtifacts(metafiles, projectRoot = root) {
  const records = recordsForLocations(discoverPackages(metafiles), projectRoot);
  if (records.length === 0) throw new Error('No third-party bundle inputs were discovered.');
  return {
    manifest: `${JSON.stringify({ packages: records }, null, 2)}\n`,
    notices: renderNotices(records, projectRoot),
  };
}

export function validateArtifacts(manifestText, noticesText, projectRoot = root) {
  let manifest;
  try {
    manifest = JSON.parse(manifestText);
  } catch (error) {
    throw new Error(`third-party-bundle-inputs.json: ${error.message}`);
  }
  if (!Array.isArray(manifest?.packages) || manifest.packages.length === 0) {
    throw new Error('third-party-bundle-inputs.json: packages must be a non-empty array');
  }
  const locations = manifest.packages.map(({ name, packagePath }) => {
    if (typeof name !== 'string' || typeof packagePath !== 'string') {
      throw new Error('third-party-bundle-inputs.json: package entries require name and packagePath');
    }
    return { packageName: name, packagePath };
  });
  const current = recordsForLocations(locations, projectRoot);
  const expectedManifest = `${JSON.stringify({ packages: current }, null, 2)}\n`;
  if (manifestText !== expectedManifest) {
    throw new Error('third-party-bundle-inputs.json: package metadata is stale; regenerate notices');
  }
  const expectedNotices = renderNotices(current, projectRoot);
  if (noticesText !== expectedNotices) {
    throw new Error('THIRD-PARTY-NOTICES.txt is stale or incomplete; regenerate notices');
  }
  return current;
}

export function generate(projectRoot = root) {
  const files = metafilePaths.map((file) => {
    if (!existsSync(file)) {
      throw new Error(`Missing esbuild metafile ${relative(projectRoot, file)}; run npm run bundle first`);
    }
    return JSON.parse(readFileSync(file, 'utf8'));
  });
  const artifacts = buildArtifacts(files, projectRoot);
  writeFileSync(join(projectRoot, 'scripts', 'third-party-bundle-inputs.json'), artifacts.manifest);
  writeFileSync(join(projectRoot, 'THIRD-PARTY-NOTICES.txt'), artifacts.notices);
  return artifacts;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  try {
    const artifacts = generate();
    const manifest = JSON.parse(artifacts.manifest);
    console.log(`Generated third-party notices for ${manifest.packages.length} bundled packages.`);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
