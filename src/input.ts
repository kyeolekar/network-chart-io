import { readFileSync } from 'fs';
import { resolve } from 'path';
import { parseCsvContent, type ConnectionRecord } from './csv.js';

export type { ConnectionRecord } from './csv.js';
export { parseCsvContent } from './csv.js';

export function readInput(filepath: string): ConnectionRecord[] {
  const absPath = resolve(filepath);
  let text: string;
  try {
    text = readFileSync(absPath, 'utf-8');
  } catch {
    console.error(`Error: file not found: ${filepath}`);
    process.exit(1);
    throw new Error('unreachable');
  }

  const ext = filepath.split('.').pop()?.toLowerCase();
  if (ext === 'json') {
    const data = JSON.parse(text) as Record<string, unknown>[];
    return data.map((item) => ({
      name: String(item['name'] || ''),
      connection_to: String(item['connection_to'] || ''),
      why: String(item['why'] || ''),
      type: item['type'] ? String(item['type']) : undefined,
    }));
  } else if (ext === 'csv') {
    return parseCsvContent(text);
  } else {
    console.error(`Error: unsupported file type: .${ext}. Use .json or .csv`);
    process.exit(1);
  }
}
