import type { Graph, Position } from './graph.js';
import { nodeColor } from './graph.js';
import { EMOJI } from './detect.js';

function xmlEscape(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

const NODE_W = 140;
const NODE_H = 70;
const MARGIN = 40;
const CANVAS_W = 1200;
const CANVAS_H = 900;

function toCanvas(
  x: number,
  y: number,
  minX: number,
  minY: number,
  width: number,
  height: number
): [number, number] {
  const nx = (x - minX) / width;
  const ny = (y - minY) / height;
  const px = MARGIN + nx * (CANVAS_W - 2 * MARGIN - NODE_W);
  const py = MARGIN + ny * (CANVAS_H - 2 * MARGIN - NODE_H);
  return [Math.round(px), Math.round(py)];
}

export function generateDrawio(g: Graph, positions: Map<string, Position>): string {
  const nodes = g.nodes();
  if (nodes.length === 0) return '';

  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const pos of positions.values()) {
    minX = Math.min(minX, pos.x);
    maxX = Math.max(maxX, pos.x);
    minY = Math.min(minY, pos.y);
    maxY = Math.max(maxY, pos.y);
  }
  const w = maxX - minX || 1;
  const h = maxY - minY || 1;

  const maxDeg = g.maxDegree();
  const nodeIds = new Map<string, string>();
  nodes.forEach((name, i) => nodeIds.set(name, `n_${i}`));

  const lines: string[] = [];
  lines.push('<?xml version="1.0" encoding="UTF-8"?>');
  lines.push('<mxfile host="app.diagrams.net" modified="2024-01-01T00:00:00.000Z" agent="network-chart" version="21.0.0">');
  lines.push('  <diagram name="Network Chart" id="network-chart">');
  lines.push('    <mxGraphModel dx="1422" dy="794" grid="1" gridSize="10" guides="1" tooltips="1" connect="1" arrows="1" fold="1" page="1" pageScale="1" pageWidth="1169" pageHeight="827" math="0" shadow="0">');
  lines.push('      <root>');
  lines.push('        <mxCell id="0"/>');
  lines.push('        <mxCell id="1" parent="0"/>');

  for (const [name, nodeId] of nodeIds) {
    const pos = positions.get(name)!;
    const [x, y] = toCanvas(pos.x, pos.y, minX, minY, w, h);
    const deg = g.degree(name);
    const color = nodeColor(deg, maxDeg);
    const nodeType = g.getNodeType(name);
    const emoji = EMOJI[nodeType] || '';
    const label = xmlEscape(`${emoji} ${name}`);
    lines.push(
      `        <mxCell id="${nodeId}" value="${label}" style="rounded=1;whiteSpace=wrap;html=1;fillColor=${color};strokeColor=#333333;fontStyle=1;fontSize=16;" vertex="1" parent="1">`
    );
    lines.push(`          <mxGeometry x="${x}" y="${y}" width="${NODE_W}" height="${NODE_H}" as="geometry"/>`);
    lines.push(`        </mxCell>`);
  }

  let edgeIdx = 0;
  for (const { from, to, why } of g.edges()) {
    const edgeId = `e_${edgeIdx++}`;
    const srcId = nodeIds.get(from)!;
    const dstId = nodeIds.get(to)!;
    const label = xmlEscape(why);
    lines.push(
      `        <mxCell id="${edgeId}" value="${label}" style="edgeStyle=orthogonalEdgeStyle;rounded=1;orthogonalLoop=1;jettySize=auto;html=1;labelBackgroundColor=#ffffff;strokeColor=#666666;fontSize=13;" edge="1" parent="1" source="${srcId}" target="${dstId}">`
    );
    lines.push(`          <mxGeometry relative="1" as="geometry"/>`);
    lines.push(`        </mxCell>`);
  }

  lines.push('      </root>');
  lines.push('    </mxGraphModel>');
  lines.push('  </diagram>');
  lines.push('</mxfile>');

  return lines.join('\n');
}
