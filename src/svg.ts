import type { Graph, Position } from './graph.js';
import { nodeColor } from './graph.js';
import { EMOJI } from './detect.js';

const NODE_W = 140;
const NODE_H = 70;
const NODE_RX = 10;
const PADDING = 60;
const LEGEND_W = 200;
const LEGEND_H = 140;
const SVG_W = 1050;
const SVG_H = 750;

function xmlEscape(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function edgeEndpoints(
  sx: number, sy: number,
  tx: number, ty: number
): { x1: number; y1: number; x2: number; y2: number } {
  let dx = tx - sx;
  let dy = ty - sy;
  const dist = Math.sqrt(dx * dx + dy * dy);
  if (dist < 0.01) return { x1: sx, y1: sy, x2: tx, y2: ty };

  // Unit vector
  const ux = dx / dist;
  const uy = dy / dist;

  // Intersect with source rect boundary
  const hw = NODE_W / 2;
  const hh = NODE_H / 2;
  const scaleX = Math.abs(ux) > 0.001 ? hw / Math.abs(ux) : Infinity;
  const scaleY = Math.abs(uy) > 0.001 ? hh / Math.abs(uy) : Infinity;
  const scale = Math.min(scaleX, scaleY);

  const x1 = sx + ux * scale;
  const y1 = sy + uy * scale;
  const x2 = tx - ux * scale;
  const y2 = ty - uy * scale;

  return { x1, y1, x2, y2 };
}

export function generateSvg(g: Graph, positions: Map<string, Position>): string {
  const nodes = g.nodes();
  if (nodes.length === 0) return '';

  // Compute layout bounding box
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const pos of positions.values()) {
    minX = Math.min(minX, pos.x - NODE_W / 2);
    maxX = Math.max(maxX, pos.x + NODE_W / 2);
    minY = Math.min(minY, pos.y - NODE_H / 2);
    maxY = Math.max(maxY, pos.y + NODE_H / 2);
  }

  // Scale to fit SVG viewBox
  const layoutW = maxX - minX || 1;
  const layoutH = maxY - minY || 1;
  const drawW = SVG_W - 2 * PADDING;
  const drawH = SVG_H - 2 * PADDING;

  function toSvg(lx: number, ly: number): [number, number] {
    const nx = (lx - minX) / layoutW;
    const ny = (ly - minY) / layoutH;
    return [PADDING + nx * drawW, PADDING + ny * drawH];
  }

  const maxDeg = g.maxDegree();
  const typeCounts = new Map<string, boolean>();
  for (const n of nodes) typeCounts.set(g.getNodeType(n), true);

  // Collect SVG elements
  const defs = `
  <defs>
    <marker id="arrowhead" viewBox="0 0 10 10" refX="9" refY="5"
            markerWidth="7" markerHeight="7" orient="auto-start-reverse">
      <path d="M 0 0 L 10 5 L 0 10 z" fill="#888888"/>
    </marker>
  </defs>`;

  // Legend
  let legendY = 15;
  let legendRows = '';
  const typeColors: Record<string, string> = { person: '#4a90d9', company: '#e8843a', address: '#5cb85c' };
  const typeLabels: Record<string, string> = { person: 'Person', company: 'Company', address: 'Address' };

  for (const t of ['person', 'company', 'address']) {
    if (typeCounts.has(t)) {
      legendRows += `
    <rect x="15" y="${legendY}" width="14" height="14" rx="3" fill="${typeColors[t]}" stroke="#333" stroke-width="0.5"/>
    <text x="36" y="${legendY + 12}" font-size="12" fill="#333">${typeLabels[t]}</text>`;
      legendY += 22;
    }
  }
  if (maxDeg > 1) {
    legendRows += `
    <rect x="15" y="${legendY}" width="14" height="14" rx="3" fill="#dae8fc" stroke="#333" stroke-width="0.5"/>
    <text x="36" y="${legendY + 12}" font-size="12" fill="#333">Fewer links</text>`;
    legendY += 22;
    legendRows += `
    <rect x="15" y="${legendY}" width="14" height="14" rx="3" fill="#f8cecc" stroke="#333" stroke-width="0.5"/>
    <text x="36" y="${legendY + 12}" font-size="12" fill="#333">More links</text>`;
    legendY += 22;
  }
  const legendBox = `
  <rect x="8" y="8" width="${LEGEND_W}" height="${legendY + 8}" rx="8" fill="white" fill-opacity="0.92" stroke="#ccc" stroke-width="1"/>
  <text x="20" y="22" font-size="10" font-weight="bold" fill="#888">LEGEND</text>
  ${legendRows}`;

  // Edges
  let edgeSvg = '';
  let edgeLabelSvg = '';
  for (const { from, to, why } of g.edges()) {
    const sp = positions.get(from)!;
    const tp = positions.get(to)!;
    const [sx, sy] = toSvg(sp.x, sp.y);
    const [tx, ty] = toSvg(tp.x, tp.y);
    const { x1, y1, x2, y2 } = edgeEndpoints(sx, sy, tx, ty);

    edgeSvg += `
    <line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#888888" stroke-width="1.8" marker-end="url(#arrowhead)" opacity="0.7"/>`;

    if (why) {
      const mx = (sx + tx) / 2;
      const my = (sy + ty) / 2;
      edgeLabelSvg += `
    <text x="${mx}" y="${my}" text-anchor="middle" dominant-baseline="central" font-size="11" fill="#555" font-family="sans-serif">${xmlEscape(why)}</text>`;
    }
  }

  // Nodes
  let nodeSvg = '';
  let nodeLabelSvg = '';
  for (const name of nodes) {
    const pos = positions.get(name)!;
    const [cx, cy] = toSvg(pos.x, pos.y);
    const x = cx - NODE_W / 2;
    const y = cy - NODE_H / 2;
    const deg = g.degree(name);
    const color = nodeColor(deg, maxDeg);
    const nodeType = g.getNodeType(name);
    const emoji = EMOJI[nodeType] || '';

    nodeSvg += `
    <rect x="${x}" y="${y}" width="${NODE_W}" height="${NODE_H}" rx="${NODE_RX}" fill="${color}" stroke="#333333" stroke-width="2"/>`;

    const label = `${emoji} ${name}`;
    nodeLabelSvg += `
    <text x="${cx}" y="${cy}" text-anchor="middle" dominant-baseline="central" font-size="14" font-weight="bold" fill="#222" font-family="sans-serif">${xmlEscape(label)}</text>`;
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${SVG_W} ${SVG_H}" width="${SVG_W}" height="${SVG_H}">
  <rect width="100%" height="100%" fill="#fafafa"/>
  ${defs}
  ${legendBox}
  <g id="edges">
  ${edgeSvg}
  ${edgeLabelSvg}
  </g>
  <g id="nodes">
  ${nodeSvg}
  ${nodeLabelSvg}
  </g>
</svg>`;
}
