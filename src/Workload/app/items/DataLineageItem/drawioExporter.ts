/**
 * Draw.io Export
 *
 * Exports the lineage graph to Draw.io (.drawio) XML format.
 * Pure string-based XML generation - no external XML library needed.
 *
 * Ported from vscode_data_lineage v0.8.0 (drawioExporter.ts).
 * Adapted for Fabric's @xyflow/react v12 nodes and DataNode types.
 */

import { type Node as FlowNode, type Edge as FlowEdge } from '@xyflow/react';
import { getSchemaColor } from './LineageLegend';

// ─── Constants ───────────────────────────────────────────────────────────────

const GRAPH_OFFSET_X = 300;
const NODE_W = 180;
const NODE_H = 70;
const COLOR_BAND_W = 6;

// ─── Helpers ─────────────────────────────────────────────────────────────────

/** Escape text for safe XML attribute embedding */
function escAttr(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

/** Escape text for safe HTML content inside Draw.io labels */
function escHtml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

// ─── Node HTML label ────────────────────────────────────────────────────────

function buildLabel(data: Record<string, unknown>): string {
  const name = String(data.name || '');
  const schema = String(data.schema || '');
  const objectType = String(data.object_type || '');
  const isExternal = Boolean(data.is_external) || objectType === 'External';

  // External nodes: link icon + ref type label
  if (isExternal) {
    const refType = String(data.external_ref_type || 'EXT');
    const typeLabel = refType === 'FILE' ? 'FILE' : refType === 'OTHER_DB' ? 'DB' : refType === 'LINK' ? 'LINK' : 'EXT';
    return (
      `<span style="color:#888888;font-size:14px;">🔗</span>` +
      `<br><b style="font-size:11px;color:#333333;">${escHtml(name)}</b>` +
      `<br><span style="font-size:9px;color:#999999;">${escHtml(typeLabel)}</span>`
    );
  }

  const icon = objectType === 'Table' ? '▪' : objectType === 'View' ? '◇' : objectType === 'Stored Procedure' ? '▸' : '■';

  return (
    `<span style="color:#888888;font-size:14px;">${icon}</span>` +
    `<br><b style="font-size:11px;color:#333333;">${escHtml(name)}</b>` +
    `<br><span style="font-size:9px;color:#999999;">${escHtml(schema.toUpperCase())}</span>`
  );
}

// ─── Legend builder ──────────────────────────────────────────────────────────

function buildLegendXml(schemas: string[], startId: number): { xml: string; nextId: number } {
  if (schemas.length === 0) return { xml: '', nextId: startId };

  let id = startId;
  let xml = '';

  const rowH = 24;
  const padX = 12;
  const padY = 10;
  const headerH = 28;
  const maxSchemaLen = Math.max(...schemas.map(s => s.length));
  const boxW = Math.max(180, Math.round(maxSchemaLen * 6.5) + padX + 50);
  const boxH = headerH + schemas.length * rowH + padY;

  // Background rectangle
  xml += `<mxCell id="${id++}" value="" style="rounded=1;whiteSpace=wrap;html=1;fillColor=#F8F8F8;strokeColor=#CCCCCC;strokeWidth=1;" vertex="1" parent="1"><mxGeometry x="10" y="10" width="${boxW}" height="${boxH}" as="geometry"/></mxCell>\n`;

  // Title
  xml += `<mxCell id="${id++}" value="&lt;b style=&quot;font-size:10px;color:#666666;letter-spacing:1px;&quot;&gt;SCHEMAS&lt;/b&gt;" style="text;html=1;align=left;verticalAlign=middle;resizable=0;points=[];autosize=0;strokeColor=none;fillColor=none;" vertex="1" parent="1"><mxGeometry x="${padX + 10}" y="${padY + 10}" width="${boxW - 2 * padX}" height="${headerH}" as="geometry"/></mxCell>\n`;

  // Schema rows
  for (let i = 0; i < schemas.length; i++) {
    const y = padY + headerH + i * rowH + 10;
    const color = getSchemaColor(schemas[i]);

    // Colored square
    xml += `<mxCell id="${id++}" value="" style="rounded=1;whiteSpace=wrap;html=1;fillColor=${color};strokeColor=none;arcSize=20;" vertex="1" parent="1"><mxGeometry x="${padX + 10}" y="${y}" width="16" height="16" as="geometry"/></mxCell>\n`;

    // Schema name
    xml += `<mxCell id="${id++}" value="${escAttr(schemas[i])}" style="text;html=1;align=left;verticalAlign=middle;resizable=0;points=[];autosize=0;strokeColor=none;fillColor=none;fontSize=11;fontColor=#333333;" vertex="1" parent="1"><mxGeometry x="${padX + 32}" y="${y}" width="${boxW - padX - 50}" height="16" as="geometry"/></mxCell>\n`;
  }

  return { xml, nextId: id };
}

// ─── Edge builder ────────────────────────────────────────────────────────────

function buildEdgeXml(edgeId: string, sourceId: string, targetId: string, isBidi: boolean): string {
  let style =
    'edgeStyle=orthogonalEdgeStyle;curved=1;rounded=1;orthogonalLoop=1;jettySize=auto;html=1;' +
    'strokeColor=#999999;strokeWidth=0.8;endArrow=classic;endFill=1;';

  if (isBidi) {
    style += 'startArrow=classic;startFill=1;labelBackgroundColor=#ffffff;fontSize=14;fontStyle=1;fontColor=#999999;';
  }

  const value = isBidi ? '⇄' : '';
  return `<mxCell id="${edgeId}" value="${value}" style="${style}" edge="1" source="${sourceId}" target="${targetId}" parent="1"><mxGeometry relative="1" as="geometry"/></mxCell>\n`;
}

// ─── Main export ─────────────────────────────────────────────────────────────

/**
 * Export ReactFlow nodes and edges to Draw.io XML format.
 *
 * @param nodes ReactFlow nodes with position data
 * @param edges ReactFlow edges
 * @param schemas List of unique schema names for legend
 * @returns Draw.io XML string, or empty string if no nodes
 */
export function exportToDrawio(
  nodes: FlowNode[],
  edges: FlowEdge[],
  schemas: string[],
): string {
  if (nodes.length === 0) return '';

  const idMap = new Map<string, string>();
  let nextId = 2; // 0 and 1 are reserved base cells

  // Normalize positions so all coordinates are positive
  const minX = Math.min(...nodes.map(n => n.position.x));
  const minY = Math.min(...nodes.map(n => n.position.y));
  const offsetX = GRAPH_OFFSET_X - Math.min(0, minX);
  const offsetY = 20 - Math.min(0, minY);

  // 1. Legend
  const legend = buildLegendXml(schemas, nextId);
  nextId = legend.nextId;

  // 2. Nodes (as <object> elements for metadata) + color band child cells
  let nodesXml = '';
  let colorBandXml = '';
  for (const node of nodes) {
    const data = (node.data || {}) as Record<string, unknown>;
    const nodeId = String(nextId++);
    idMap.set(node.id, nodeId);

    const schema = String(data.schema || '');
    const name = String(data.name || '');
    const objectType = String(data.object_type || '');
    const isExternal = Boolean(data.is_external) || objectType === 'External';
    const fullName = isExternal ? String(data.ref_name || name) : `[${schema}].[${name}]`;
    const schemaColor = getSchemaColor(schema);

    const x = Math.round(node.position.x + offsetX);
    const y = Math.round(node.position.y + offsetY);
    const label = buildLabel(data);

    // External nodes: dashed border, no fill; Local nodes: white fill, subtle border
    const nodeStyle = isExternal
      ? 'rounded=1;whiteSpace=wrap;html=1;overflow=hidden;container=1;' +
        'fillColor=none;strokeColor=#BBBBBB;strokeWidth=1;dashed=1;dashPattern=4 4;' +
        'align=left;verticalAlign=top;' +
        `spacing=0;spacingLeft=${COLOR_BAND_W + 6};spacingRight=4;spacingTop=4;spacingBottom=0;`
      : 'rounded=1;whiteSpace=wrap;html=1;overflow=hidden;container=1;' +
        'fillColor=#FFFFFF;strokeColor=#E0E0E0;strokeWidth=1;' +
        'align=left;verticalAlign=top;' +
        `spacing=0;spacingLeft=${COLOR_BAND_W + 6};spacingRight=4;spacingTop=4;spacingBottom=0;`;

    nodesXml += `<object id="${nodeId}" label="${escAttr(label)}" tooltip="${escAttr(`${fullName}\nType: ${objectType}`)}" fullName="${escAttr(fullName)}"><mxCell style="${nodeStyle}" vertex="1" parent="1"><mxGeometry x="${x}" y="${y}" width="${NODE_W}" height="${NODE_H}" as="geometry"/></mxCell></object>\n`;

    // Color band child cell - schema color for local, gray for external
    const bandColor = isExternal ? '#BBBBBB' : schemaColor;
    const bandId = String(nextId++);
    colorBandXml += `<mxCell id="${bandId}" value="" style="fillColor=${bandColor};strokeColor=none;rounded=0;resizable=0;movable=0;deletable=0;editable=0;connectable=0;" vertex="1" parent="${nodeId}"><mxGeometry x="0" y="0" width="${COLOR_BAND_W}" height="${NODE_H}" as="geometry"/></mxCell>\n`;
  }

  // 3. Edges
  let edgesXml = '';
  for (const edge of edges) {
    const src = idMap.get(edge.source);
    const tgt = idMap.get(edge.target);
    if (!src || !tgt) continue;
    const isBidi = edge.id.includes('↔') || edge.id.includes('bidi');
    edgesXml += buildEdgeXml(String(nextId++), src, tgt, isBidi);
  }

  // 4. Assemble XML
  const now = new Date().toISOString();
  return `<?xml version="1.0" encoding="UTF-8"?>
<mxfile host="fabric-data-lineage" modified="${now}" type="device">
  <diagram name="Data Lineage" id="lineage">
    <mxGraphModel dx="0" dy="0" grid="1" gridSize="10" guides="1" tooltips="1" connect="0" arrows="1" fold="1" page="1" pageScale="1" pageWidth="1169" pageHeight="827" background="#ffffff">
      <root>
        <mxCell id="0"/>
        <mxCell id="1" parent="0"/>
${legend.xml}${nodesXml}${colorBandXml}${edgesXml}      </root>
    </mxGraphModel>
  </diagram>
</mxfile>`;
}

/**
 * Export graph to Draw.io and trigger download.
 */
export function downloadDrawio(
  nodes: FlowNode[],
  edges: FlowEdge[],
  schemas: string[],
  title: string = 'data-lineage',
): void {
  const xml = exportToDrawio(nodes, edges, schemas);
  if (!xml) {
    console.warn('No nodes to export');
    return;
  }

  const dateStr = new Date().toISOString().slice(0, 10);
  const filename = `${title}-${dateStr}.drawio`;
  const blob = new Blob([xml], { type: 'application/xml' });
  const url = URL.createObjectURL(blob);

  const link = document.createElement('a');
  link.download = filename;
  link.href = url;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
