import { spawnSync } from 'node:child_process';
import { globSync } from 'glob';

const testFiles = globSync([
  'resources/canvas/agendo-work-session/test/*.test.mjs',
  'resources/mcp/test/*.test.mjs',
]).sort((left, right) => left.localeCompare(right));

if (testFiles.length === 0) {
  throw new Error('No native canvas or MCP tests were found.');
}

const result = spawnSync(process.execPath, ['--test', ...testFiles], { stdio: 'inherit' });
if (result.error) throw result.error;
if (result.signal) throw new Error(`Native tests exited on signal ${result.signal}`);
process.exitCode = result.status ?? 1;
