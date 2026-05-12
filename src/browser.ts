import { parseCsvContent } from './csv.js';
import { buildGraph, springLayout } from './graph.js';
import { generateDrawio } from './drawio.js';
import { generateSvg } from './svg.js';

export interface ChartResult {
  drawio: string;
  svg: string;
  nodeCount: number;
  edgeCount: number;
}

export function generateFromCsv(csvText: string): ChartResult {
  const records = parseCsvContent(csvText);
  const graph = buildGraph(records);
  const positions = springLayout(graph);
  const drawio = generateDrawio(graph, positions);
  const svg = generateSvg(graph, positions);
  return {
    drawio,
    svg,
    nodeCount: graph.nodeCount(),
    edgeCount: graph.edgeCount(),
  };
}
