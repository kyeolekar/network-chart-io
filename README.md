# network-chart

Generate network diagrams from CSV connection data. Outputs draw.io XML + SVG. Zero runtime dependencies.

## Quick start

**Live:** [kyeolekar.github.io/network-chart-io](https://kyeolekar.github.io/network-chart-io/)

Or open `index.html` locally — drop a CSV or click "Try with sample data." Works offline.

## CSV format

| Column | Required | Description |
|--------|----------|-------------|
| `name` | yes | Source node (person, company, or address) |
| `connection_to` | yes | Target node |
| `why` | yes | Connection reason |
| `type` | optional | `person`, `company`, or `address` |

Entity types are auto-detected: Corp/Inc/LLC → company, street names → address, everything else → person.

## CLI

```bash
npm install
npx tsx src/index.ts data/connections.csv --open
```

Flags: `--drawio` (only .drawio), `--svg` (only .svg), `--open` (auto-open in draw.io).

## API

```typescript
import { generateFromCsv } from './src/browser.js';

const { drawio, svg, nodeCount, edgeCount } = generateFromCsv(csvString);
```
