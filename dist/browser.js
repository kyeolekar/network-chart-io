"use strict";
var NetworkChart = (() => {
  var __defProp = Object.defineProperty;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __export = (target, all) => {
    for (var name in all)
      __defProp(target, name, { get: all[name], enumerable: true });
  };
  var __copyProps = (to, from, except, desc) => {
    if (from && typeof from === "object" || typeof from === "function") {
      for (let key of __getOwnPropNames(from))
        if (!__hasOwnProp.call(to, key) && key !== except)
          __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
    }
    return to;
  };
  var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

  // src/browser.ts
  var browser_exports = {};
  __export(browser_exports, {
    generateFromCsv: () => generateFromCsv
  });

  // src/csv.ts
  function splitCsvLine(line) {
    const result = [];
    let current = "";
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        if (inQuotes && i + 1 < line.length && line[i + 1] === '"') {
          current += '"';
          i++;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (ch === "," && !inQuotes) {
        result.push(current);
        current = "";
      } else {
        current += ch;
      }
    }
    result.push(current);
    return result;
  }
  function parseCsvContent(text) {
    const lines = text.trim().split(/\r?\n/);
    if (lines.length < 2) return [];
    const headers = splitCsvLine(lines[0]);
    const records = [];
    for (let i = 1; i < lines.length; i++) {
      const values = splitCsvLine(lines[i]);
      if (values.length === 0) continue;
      const row = {};
      for (let j = 0; j < headers.length; j++) {
        row[headers[j].trim()] = (values[j] || "").trim();
      }
      records.push({
        name: row["name"] || "",
        connection_to: row["connection_to"] || "",
        why: row["why"] || "",
        type: row["type"] || void 0
      });
    }
    return records;
  }

  // src/detect.ts
  var COMPANY_PATTERNS = [
    /\b(Corp|Inc|LLC|Ltd|Co|GmbH|SA|PLC|Group|Partners|Holdings|Enterprises|Technologies|Solutions|Labs|Ventures)\b/i,
    /&/
  ];
  var ADDRESS_PATTERNS = [
    /\d+\s+\w+\s+(St|Street|Ave|Avenue|Rd|Road|Dr|Drive|Ln|Lane|Blvd|Way|Pl|Place|Ct|Court|Parkway|Pkwy|Hwy|Highway|Sq|Square)\b/i,
    /^\d+\s+\w+/
  ];
  function detectType(name) {
    for (const pattern of COMPANY_PATTERNS) {
      if (pattern.test(name)) return "company";
    }
    for (const pattern of ADDRESS_PATTERNS) {
      if (pattern.test(name)) return "address";
    }
    return "person";
  }
  var EMOJI = {
    person: "\u{1F464}",
    company: "\u{1F3E2}",
    address: "\u{1F4CD}"
  };

  // src/graph.ts
  var Graph = class {
    nodeData = /* @__PURE__ */ new Map();
    edgeData = /* @__PURE__ */ new Map();
    _nodeList = [];
    addNode(name, nodeType) {
      if (!this.nodeData.has(name)) {
        this.nodeData.set(name, { type: nodeType || detectType(name), label: name });
        this._nodeList.push(name);
      }
    }
    addEdge(from, to, why) {
      this.addNode(from);
      this.addNode(to);
      if (!this.edgeData.has(from)) {
        this.edgeData.set(from, /* @__PURE__ */ new Map());
      }
      const outEdges = this.edgeData.get(from);
      if (outEdges.has(to)) {
        const existing = outEdges.get(to).why;
        const reasons = new Set(existing.split(", ").filter(Boolean));
        if (why) reasons.add(why);
        outEdges.get(to).why = [...reasons].sort().join(", ");
      } else {
        outEdges.set(to, { why });
      }
    }
    hasEdge(from, to) {
      return this.edgeData.get(from)?.has(to) ?? false;
    }
    nodes() {
      return this._nodeList;
    }
    nodeCount() {
      return this._nodeList.length;
    }
    edgeCount() {
      let count = 0;
      for (const out of this.edgeData.values()) {
        count += out.size;
      }
      return count;
    }
    getNode(name) {
      return this.nodeData.get(name);
    }
    getNodeType(name) {
      return this.nodeData.get(name)?.type || "person";
    }
    edges() {
      const result = [];
      for (const [from, outMap] of this.edgeData) {
        for (const [to, data] of outMap) {
          result.push({ from, to, why: data.why });
        }
      }
      return result;
    }
    degree(name) {
      let deg = this.edgeData.get(name)?.size ?? 0;
      for (const outMap of this.edgeData.values()) {
        if (outMap.has(name)) deg++;
      }
      return deg;
    }
    maxDegree() {
      let max = 0;
      for (const name of this._nodeList) {
        max = Math.max(max, this.degree(name));
      }
      return max;
    }
  };
  function buildGraph(records) {
    const g = new Graph();
    for (const rec of records) {
      if (rec.name === rec.connection_to) continue;
      const srcType = rec.type ? rec.type : void 0;
      g.addNode(rec.name, srcType);
      g.addNode(rec.connection_to);
      if (g.hasEdge(rec.name, rec.connection_to)) {
        g.addEdge(rec.name, rec.connection_to, rec.why);
      } else {
        g.addEdge(rec.name, rec.connection_to, rec.why);
      }
    }
    return g;
  }
  function nodeColor(degree, maxDegree) {
    if (maxDegree <= 1) return "#dae8fc";
    const ratio = (degree - 1) / (maxDegree - 1);
    const r = Math.round(218 + ratio * (248 - 218));
    const g = Math.round(232 + ratio * (206 - 232));
    const b = Math.round(252 + ratio * (204 - 252));
    return `#${r.toString(16).padStart(2, "0")}${g.toString(16).padStart(2, "0")}${b.toString(16).padStart(2, "0")}`;
  }
  function seededRandom(seed) {
    return () => {
      seed |= 0;
      seed = seed + 1831565813 | 0;
      let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  function springLayout(g, options = {}) {
    const nodes = g.nodes();
    const n = nodes.length;
    const positions = /* @__PURE__ */ new Map();
    if (n === 0) return positions;
    const iterations = options.iterations ?? 100;
    const seed = options.seed ?? 42;
    const width = options.width ?? 1e3;
    const height = options.height ?? 750;
    const area = width * height;
    const k = options.k ?? Math.sqrt(area / n);
    const rand = seededRandom(seed);
    for (const node of nodes) {
      positions.set(node, {
        x: rand() * width,
        y: rand() * height
      });
    }
    let temperature = width / 10;
    for (let iter = 0; iter < iterations; iter++) {
      const displacements = /* @__PURE__ */ new Map();
      for (const node of nodes) {
        displacements.set(node, { x: 0, y: 0 });
      }
      for (let i = 0; i < nodes.length; i++) {
        for (let j = i + 1; j < nodes.length; j++) {
          const u = nodes[i];
          const v = nodes[j];
          const pu = positions.get(u);
          const pv = positions.get(v);
          let dx = pu.x - pv.x;
          let dy = pu.y - pv.y;
          const dist = Math.max(Math.sqrt(dx * dx + dy * dy), 0.01);
          const force = k * k / dist;
          const fx = dx / dist * force;
          const fy = dy / dist * force;
          displacements.get(u).x += fx;
          displacements.get(u).y += fy;
          displacements.get(v).x -= fx;
          displacements.get(v).y -= fy;
        }
      }
      for (const { from, to } of g.edges()) {
        const pu = positions.get(from);
        const pv = positions.get(to);
        let dx = pu.x - pv.x;
        let dy = pu.y - pv.y;
        const dist = Math.max(Math.sqrt(dx * dx + dy * dy), 0.01);
        const force = dist * dist / k;
        const fx = dx / dist * force;
        const fy = dy / dist * force;
        displacements.get(from).x -= fx;
        displacements.get(from).y -= fy;
        displacements.get(to).x += fx;
        displacements.get(to).y += fy;
      }
      for (const node of nodes) {
        const p = positions.get(node);
        const d = displacements.get(node);
        const dist = Math.sqrt(d.x * d.x + d.y * d.y);
        if (dist > 0) {
          const limited = Math.min(dist, temperature);
          p.x += d.x / dist * limited;
          p.y += d.y / dist * limited;
        }
        p.x = Math.max(0, Math.min(width, p.x));
        p.y = Math.max(0, Math.min(height, p.y));
      }
      temperature *= 0.97;
    }
    return positions;
  }

  // src/drawio.ts
  function xmlEscape(text) {
    return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }
  var NODE_W = 140;
  var NODE_H = 70;
  var MARGIN = 40;
  var CANVAS_W = 1200;
  var CANVAS_H = 900;
  function toCanvas(x, y, minX, minY, width, height) {
    const nx = (x - minX) / width;
    const ny = (y - minY) / height;
    const px = MARGIN + nx * (CANVAS_W - 2 * MARGIN - NODE_W);
    const py = MARGIN + ny * (CANVAS_H - 2 * MARGIN - NODE_H);
    return [Math.round(px), Math.round(py)];
  }
  function generateDrawio(g, positions) {
    const nodes = g.nodes();
    if (nodes.length === 0) return "";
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
    const nodeIds = /* @__PURE__ */ new Map();
    nodes.forEach((name, i) => nodeIds.set(name, `n_${i}`));
    const lines = [];
    lines.push('<?xml version="1.0" encoding="UTF-8"?>');
    lines.push('<mxfile host="app.diagrams.net" modified="2024-01-01T00:00:00.000Z" agent="network-chart" version="21.0.0">');
    lines.push('  <diagram name="Network Chart" id="network-chart">');
    lines.push('    <mxGraphModel dx="1422" dy="794" grid="1" gridSize="10" guides="1" tooltips="1" connect="1" arrows="1" fold="1" page="1" pageScale="1" pageWidth="1169" pageHeight="827" math="0" shadow="0">');
    lines.push("      <root>");
    lines.push('        <mxCell id="0"/>');
    lines.push('        <mxCell id="1" parent="0"/>');
    for (const [name, nodeId] of nodeIds) {
      const pos = positions.get(name);
      const [x, y] = toCanvas(pos.x, pos.y, minX, minY, w, h);
      const deg = g.degree(name);
      const color = nodeColor(deg, maxDeg);
      const nodeType = g.getNodeType(name);
      const emoji = EMOJI[nodeType] || "";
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
      const srcId = nodeIds.get(from);
      const dstId = nodeIds.get(to);
      const label = xmlEscape(why);
      lines.push(
        `        <mxCell id="${edgeId}" value="${label}" style="edgeStyle=orthogonalEdgeStyle;rounded=1;orthogonalLoop=1;jettySize=auto;html=1;labelBackgroundColor=#ffffff;strokeColor=#666666;fontSize=13;" edge="1" parent="1" source="${srcId}" target="${dstId}">`
      );
      lines.push(`          <mxGeometry relative="1" as="geometry"/>`);
      lines.push(`        </mxCell>`);
    }
    lines.push("      </root>");
    lines.push("    </mxGraphModel>");
    lines.push("  </diagram>");
    lines.push("</mxfile>");
    return lines.join("\n");
  }

  // src/svg.ts
  var NODE_W2 = 140;
  var NODE_H2 = 70;
  var NODE_RX = 10;
  var PADDING = 60;
  var LEGEND_W = 200;
  var SVG_W = 1200;
  var SVG_H = 900;
  function xmlEscape2(text) {
    return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }
  function edgeEndpoints(sx, sy, tx, ty) {
    let dx = tx - sx;
    let dy = ty - sy;
    const dist = Math.sqrt(dx * dx + dy * dy);
    if (dist < 0.01) return { x1: sx, y1: sy, x2: tx, y2: ty };
    const ux = dx / dist;
    const uy = dy / dist;
    const hw = NODE_W2 / 2;
    const hh = NODE_H2 / 2;
    const scaleX = Math.abs(ux) > 1e-3 ? hw / Math.abs(ux) : Infinity;
    const scaleY = Math.abs(uy) > 1e-3 ? hh / Math.abs(uy) : Infinity;
    const scale = Math.min(scaleX, scaleY);
    const x1 = sx + ux * scale;
    const y1 = sy + uy * scale;
    const x2 = tx - ux * scale;
    const y2 = ty - uy * scale;
    return { x1, y1, x2, y2 };
  }
  function generateSvg(g, positions) {
    const nodes = g.nodes();
    if (nodes.length === 0) return "";
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const pos of positions.values()) {
      minX = Math.min(minX, pos.x - NODE_W2 / 2);
      maxX = Math.max(maxX, pos.x + NODE_W2 / 2);
      minY = Math.min(minY, pos.y - NODE_H2 / 2);
      maxY = Math.max(maxY, pos.y + NODE_H2 / 2);
    }
    const layoutW = maxX - minX || 1;
    const layoutH = maxY - minY || 1;
    const drawW = SVG_W - 2 * PADDING;
    const drawH = SVG_H - 2 * PADDING;
    function toSvg(lx, ly) {
      const nx = (lx - minX) / layoutW;
      const ny = (ly - minY) / layoutH;
      return [PADDING + nx * drawW, PADDING + ny * drawH];
    }
    const maxDeg = g.maxDegree();
    const typeCounts = /* @__PURE__ */ new Map();
    for (const n of nodes) typeCounts.set(g.getNodeType(n), true);
    const defs = `
  <defs>
    <marker id="arrowhead" viewBox="0 0 10 10" refX="9" refY="5"
            markerWidth="7" markerHeight="7" orient="auto-start-reverse">
      <path d="M 0 0 L 10 5 L 0 10 z" fill="#888888"/>
    </marker>
  </defs>`;
    let legendY = 15;
    let legendRows = "";
    const typeColors = { person: "#4a90d9", company: "#e8843a", address: "#5cb85c" };
    const typeLabels = { person: "Person", company: "Company", address: "Address" };
    for (const t of ["person", "company", "address"]) {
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
    let edgeSvg = "";
    let edgeLabelSvg = "";
    for (const { from, to, why } of g.edges()) {
      const sp = positions.get(from);
      const tp = positions.get(to);
      const [sx, sy] = toSvg(sp.x, sp.y);
      const [tx, ty] = toSvg(tp.x, tp.y);
      const { x1, y1, x2, y2 } = edgeEndpoints(sx, sy, tx, ty);
      edgeSvg += `
    <line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#888888" stroke-width="1.8" marker-end="url(#arrowhead)" opacity="0.7"/>`;
      if (why) {
        const mx = (sx + tx) / 2;
        const my = (sy + ty) / 2;
        edgeLabelSvg += `
    <text x="${mx}" y="${my}" text-anchor="middle" dominant-baseline="central" font-size="11" fill="#555" font-family="sans-serif">${xmlEscape2(why)}</text>`;
      }
    }
    let nodeSvg = "";
    let nodeLabelSvg = "";
    for (const name of nodes) {
      const pos = positions.get(name);
      const [cx, cy] = toSvg(pos.x, pos.y);
      const x = cx - NODE_W2 / 2;
      const y = cy - NODE_H2 / 2;
      const deg = g.degree(name);
      const color = nodeColor(deg, maxDeg);
      const nodeType = g.getNodeType(name);
      const emoji = EMOJI[nodeType] || "";
      nodeSvg += `
    <rect x="${x}" y="${y}" width="${NODE_W2}" height="${NODE_H2}" rx="${NODE_RX}" fill="${color}" stroke="#333333" stroke-width="2"/>`;
      const label = `${emoji} ${name}`;
      nodeLabelSvg += `
    <text x="${cx}" y="${cy}" text-anchor="middle" dominant-baseline="central" font-size="14" font-weight="bold" fill="#222" font-family="sans-serif">${xmlEscape2(label)}</text>`;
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

  // src/browser.ts
  function generateFromCsv(csvText) {
    const records = parseCsvContent(csvText);
    const graph = buildGraph(records);
    const positions = springLayout(graph);
    const drawio = generateDrawio(graph, positions);
    const svg = generateSvg(graph, positions);
    return {
      drawio,
      svg,
      nodeCount: graph.nodeCount(),
      edgeCount: graph.edgeCount()
    };
  }
  return __toCommonJS(browser_exports);
})();
