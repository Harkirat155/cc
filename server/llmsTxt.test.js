/** @jest-environment node */
// public/llms.txt is the agents' front door. Its game list must not drift from the manifest (loop-8hy: it once left out Five in a Row).
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const root = process.cwd(); // jest runs from the repo root
const llms = readFileSync(join(root, 'public/llms.txt'), 'utf8');
const manifest = JSON.parse(readFileSync(join(root, 'public/agent-manifest.json'), 'utf8'));

describe('public/llms.txt', () => {
  test('line 3 names every game in the manifest', () => {
    const intro = llms.split('\n')[2];
    expect(manifest.supportedGames.length).toBeGreaterThan(0);
    for (const g of manifest.supportedGames) expect(intro).toContain(g.displayName);
  });
});
