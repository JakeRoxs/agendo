import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { encode } from '@toon-format/toon';

export async function resolveResultFormat(serverDirectory, override) {
  if (override !== undefined) return override;
  try {
    const format = await readFile(join(serverDirectory, 'result-format'), 'utf8');
    return format.trim() === 'json' ? 'json' : 'toon';
  } catch (error) {
    if (error.code !== 'ENOENT') {
      console.error(`Could not read the Agendo MCP result format: ${error.message}`);
    }
    return 'toon';
  }
}

/** Format MCP text without changing the machine-readable result shape. */
export function createResultFormatter(format = 'toon') {
  if (format !== 'toon' && format !== 'json') {
    throw new Error('--result-format must be "toon" or "json"');
  }

  return (result, arrayKey = 'result') => {
    const json = JSON.stringify(result, null, format === 'json' ? 2 : undefined);
    // Match the wire value: TOON alone encodes undefined fields as null,
    // whereas MCP's JSON serialization omits those fields from objects.
    const text = format === 'toon' ? encode(JSON.parse(json)) : json;
    return {
      content: [{ type: 'text', text }],
      structuredContent: Array.isArray(result) ? { [arrayKey]: result } : result,
    };
  };
}
