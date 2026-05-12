import { detectType, type EntityType } from './detect.js';
import type { ConnectionRecord } from './input.js';

export interface NodeData {
  type: EntityType;
  label: string;
}

export interface EdgeData {
  why: string;
}

export interface Position {
  x: number;
  y: number;
}

export class Graph {
  private nodeData = new Map<string, NodeData>();
  private edgeData = new Map<string, Map<string, EdgeData>>();
  private _nodeList: string[] = [];

  addNode(name: string, nodeType?: EntityType): void {
    if (!this.nodeData.has(name)) {
      this.nodeData.set(name, { type: nodeType || detectType(name), label: name });
      this._nodeList.push(name);
    }
  }

  addEdge(from: string, to: string, why: string): void {
    this.addNode(from);
    this.addNode(to);
    if (!this.edgeData.has(from)) {
      this.edgeData.set(from, new Map());
    }
    const outEdges = this.edgeData.get(from)!;
    if (outEdges.has(to)) {
      const existing = outEdges.get(to)!.why;
      const reasons = new Set(existing.split(', ').filter(Boolean));
      if (why) reasons.add(why);
      outEdges.get(to)!.why = [...reasons].sort().join(', ');
    } else {
      outEdges.set(to, { why });
    }
  }

  hasEdge(from: string, to: string): boolean {
    return this.edgeData.get(from)?.has(to) ?? false;
  }

  nodes(): string[] {
    return this._nodeList;
  }

  nodeCount(): number {
    return this._nodeList.length;
  }

  edgeCount(): number {
    let count = 0;
    for (const out of this.edgeData.values()) {
      count += out.size;
    }
    return count;
  }

  getNode(name: string): NodeData | undefined {
    return this.nodeData.get(name);
  }

  getNodeType(name: string): EntityType {
    return this.nodeData.get(name)?.type || 'person';
  }

  edges(): Array<{ from: string; to: string; why: string }> {
    const result: Array<{ from: string; to: string; why: string }> = [];
    for (const [from, outMap] of this.edgeData) {
      for (const [to, data] of outMap) {
        result.push({ from, to, why: data.why });
      }
    }
    return result;
  }

  degree(name: string): number {
    let deg = this.edgeData.get(name)?.size ?? 0;
    for (const outMap of this.edgeData.values()) {
      if (outMap.has(name)) deg++;
    }
    return deg;
  }

  maxDegree(): number {
    let max = 0;
    for (const name of this._nodeList) {
      max = Math.max(max, this.degree(name));
    }
    return max;
  }
}

export function buildGraph(records: ConnectionRecord[]): Graph {
  const g = new Graph();
  for (const rec of records) {
    if (rec.name === rec.connection_to) continue;
    const srcType = rec.type ? (rec.type as EntityType) : undefined;
    g.addNode(rec.name, srcType);
    g.addNode(rec.connection_to);
    if (g.hasEdge(rec.name, rec.connection_to)) {
      // merge reasons handled inside addEdge
      g.addEdge(rec.name, rec.connection_to, rec.why);
    } else {
      g.addEdge(rec.name, rec.connection_to, rec.why);
    }
  }
  return g;
}

export function nodeColor(degree: number, maxDegree: number): string {
  if (maxDegree <= 1) return '#dae8fc';
  const ratio = (degree - 1) / (maxDegree - 1);
  const r = Math.round(0xda + ratio * (0xf8 - 0xda));
  const g = Math.round(0xe8 + ratio * (0xce - 0xe8));
  const b = Math.round(0xfc + ratio * (0xcc - 0xfc));
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
}

// Seeded PRNG (mulberry32)
function seededRandom(seed: number): () => number {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface LayoutOptions {
  iterations?: number;
  k?: number;
  seed?: number;
  width?: number;
  height?: number;
}

export function springLayout(g: Graph, options: LayoutOptions = {}): Map<string, Position> {
  const nodes = g.nodes();
  const n = nodes.length;
  const positions = new Map<string, Position>();

  if (n === 0) return positions;

  const iterations = options.iterations ?? 50;
  const seed = options.seed ?? 42;
  const width = options.width ?? 800;
  const height = options.height ?? 600;
  const area = width * height;
  const k = options.k ?? Math.sqrt(area / n) / 2;
  const rand = seededRandom(seed);

  // Initialize positions
  for (const node of nodes) {
    positions.set(node, {
      x: rand() * width,
      y: rand() * height,
    });
  }

  let temperature = width / 10;

  for (let iter = 0; iter < iterations; iter++) {
    const displacements = new Map<string, Position>();
    for (const node of nodes) {
      displacements.set(node, { x: 0, y: 0 });
    }

    // Repulsive forces (all pairs)
    for (let i = 0; i < nodes.length; i++) {
      for (let j = i + 1; j < nodes.length; j++) {
        const u = nodes[i];
        const v = nodes[j];
        const pu = positions.get(u)!;
        const pv = positions.get(v)!;
        let dx = pu.x - pv.x;
        let dy = pu.y - pv.y;
        const dist = Math.max(Math.sqrt(dx * dx + dy * dy), 0.01);
        const force = (k * k) / dist;
        const fx = (dx / dist) * force;
        const fy = (dy / dist) * force;
        displacements.get(u)!.x += fx;
        displacements.get(u)!.y += fy;
        displacements.get(v)!.x -= fx;
        displacements.get(v)!.y -= fy;
      }
    }

    // Attractive forces (edges)
    for (const { from, to } of g.edges()) {
      const pu = positions.get(from)!;
      const pv = positions.get(to)!;
      let dx = pu.x - pv.x;
      let dy = pu.y - pv.y;
      const dist = Math.max(Math.sqrt(dx * dx + dy * dy), 0.01);
      const force = (dist * dist) / k;
      const fx = (dx / dist) * force;
      const fy = (dy / dist) * force;
      displacements.get(from)!.x -= fx;
      displacements.get(from)!.y -= fy;
      displacements.get(to)!.x += fx;
      displacements.get(to)!.y += fy;
    }

    // Apply displacements
    for (const node of nodes) {
      const p = positions.get(node)!;
      const d = displacements.get(node)!;
      const dist = Math.sqrt(d.x * d.x + d.y * d.y);
      if (dist > 0) {
        const limited = Math.min(dist, temperature);
        p.x += (d.x / dist) * limited;
        p.y += (d.y / dist) * limited;
      }
      p.x = Math.max(0, Math.min(width, p.x));
      p.y = Math.max(0, Math.min(height, p.y));
    }

    temperature *= 0.95;
  }

  return positions;
}
