#!/usr/bin/env node

import { writeFileSync, mkdirSync } from 'fs';
import { execSync } from 'child_process';
import { resolve, dirname, basename, extname } from 'path';

import { readInput } from './input.js';
import { buildGraph, springLayout } from './graph.js';
import { generateDrawio } from './drawio.js';
import { generateSvg } from './svg.js';

export { readInput } from './input.js';
export { parseCsvContent } from './csv.js';
export type { ConnectionRecord } from './csv.js';
export { buildGraph, springLayout, Graph, nodeColor } from './graph.js';
export type { Position, LayoutOptions } from './graph.js';
export { generateDrawio } from './drawio.js';
export { generateSvg } from './svg.js';
export { detectType, EMOJI } from './detect.js';
export type { EntityType } from './detect.js';

export interface ChartOutput {
  drawio: string;
  svg: string;
  graph: ReturnType<typeof buildGraph>;
}

export function generateChart(inputPath: string): ChartOutput {
  const records = readInput(inputPath);
  console.log(`Loaded ${records.length} connections.`);

  const graph = buildGraph(records);
  console.log(`Graph: ${graph.nodeCount()} nodes, ${graph.edgeCount()} unique connections.`);

  const positions = springLayout(graph);
  const drawio = generateDrawio(graph, positions);
  const svg = generateSvg(graph, positions);

  return { drawio, svg, graph };
}

function main(): void {
  const args = process.argv.slice(2);

  if (args.length < 1) {
    console.log('Usage: network-chart <input.json|csv> [--drawio] [--svg] [--open]');
    console.log('  Default: generates both .drawio and .svg');
    console.log('  --drawio: generate only .drawio');
    console.log('  --svg:    generate only .svg');
    console.log('  --open:   open .drawio file in draw.io after generating');
    process.exit(1);
  }

  const inputPath = resolve(args[0]);
  const flags = args.slice(1);

  let genDrawio = true;
  let genSvg = true;
  if (flags.includes('--drawio') && !flags.includes('--svg')) genSvg = false;
  if (flags.includes('--svg') && !flags.includes('--drawio')) genDrawio = false;

  const outputDir = resolve('output');
  mkdirSync(outputDir, { recursive: true });

  const baseName = basename(inputPath, extname(inputPath));
  const { drawio, svg, graph: g } = generateChart(inputPath);

  let drawioPath = '';

  if (genDrawio) {
    drawioPath = resolve(outputDir, `${baseName}.drawio`);
    writeFileSync(drawioPath, drawio, 'utf-8');
    console.log(`draw.io file written: ${drawioPath}`);
  }

  if (genSvg) {
    const outPath = resolve(outputDir, `${baseName}.svg`);
    writeFileSync(outPath, svg, 'utf-8');
    console.log(`SVG written: ${outPath}`);
  }

  // Print node types summary
  console.log('');
  for (const name of g.nodes()) {
    const nodeType = g.getNodeType(name);
    console.log(`  ${nodeType.padEnd(8)} | ${name}`);
  }

  // Open in default app
  if (flags.includes('--open') && drawioPath) {
    const platform = process.platform;
    try {
      if (platform === 'darwin') {
        execSync(`open "${drawioPath}"`);
      } else if (platform === 'win32') {
        execSync(`start "" "${drawioPath}"`);
      } else {
        execSync(`xdg-open "${drawioPath}"`);
      }
      console.log(`\nOpened ${drawioPath} in default app`);
    } catch {
      console.log(`\nCould not open file. Open manually: ${drawioPath}`);
    }
  }
}

main();
