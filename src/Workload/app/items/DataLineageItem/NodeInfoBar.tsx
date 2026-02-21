/**
 * NodeInfoBar - Footer bar showing node details with in/out degree counts
 * 2-section layout: left=in/out + full name | right=type icon+abbrev+category
 * Displayed when user right-clicks a node and selects "View details"
 */

import React, { useMemo } from 'react';
import {
  Text,
  Popover,
  PopoverTrigger,
  PopoverSurface,
  Button,
} from '@fluentui/react-components';
import {
  Dismiss16Regular,
  TableSimple16Regular,
  Eye16Regular,
  Code16Regular,
  MathFormula16Regular,
  Link16Regular,
} from '@fluentui/react-icons';
import Graph from 'graphology';
import { DataNode } from './types';

/** Object type abbreviations shown in the right section */
const TYPE_ABBREV: Record<string, string> = {
  'Table': 'TBL',
  'View': 'VW',
  'Stored Procedure': 'SP',
  'Function': 'FN',
  'External': 'EXT',
};

/** Mapping to FluentUI icon components (same icons as LineageNode) */
const TYPE_ICONS: Record<string, React.ComponentType<{ style?: React.CSSProperties }>> = {
  'Table': TableSimple16Regular,
  'View': Eye16Regular,
  'Stored Procedure': Code16Regular,
  'Function': MathFormula16Regular,
  'External': Link16Regular,
};

interface NodeInfoBarProps {
  nodeId: string;
  nodeName: string;
  schemaName: string;
  objectType: string;
  dataModelType?: string;
  lineageGraph: Graph;
  allNodes: DataNode[];
  onClose: () => void;
}

function NeighborPopover({ label, neighbors }: { label: string; neighbors: string[] }) {
  if (neighbors.length === 0) {
    return (
      <span className="node-info-bar__degree-item">
        <Text size={200} className="node-info-bar__degree-label">{label}</Text>
        <Text size={200} className="node-info-bar__degree-count">0</Text>
      </span>
    );
  }

  return (
    <Popover withArrow>
      <PopoverTrigger disableButtonEnhancement>
        <Button appearance="subtle" size="small" className="node-info-bar__degree-btn">
          <span className="node-info-bar__degree-item">
            <Text size={200} className="node-info-bar__degree-label">{label}</Text>
            <Text size={200} className="node-info-bar__degree-count">{neighbors.length}</Text>
          </span>
        </Button>
      </PopoverTrigger>
      <PopoverSurface>
        <div className="node-info-bar__list">
          {neighbors.map(name => (
            <Text key={name} size={200} block style={{ fontFamily: 'var(--fontFamilyMonospace)' }}>
              {name}
            </Text>
          ))}
        </div>
      </PopoverSurface>
    </Popover>
  );
}

export function NodeInfoBar({
  nodeId,
  nodeName,
  schemaName,
  objectType,
  dataModelType,
  lineageGraph,
  allNodes,
  onClose,
}: NodeInfoBarProps) {
  const nodeMap = useMemo(() => new Map(allNodes.map(n => [n.id, n])), [allNodes]);

  const inNeighbors = useMemo(() => {
    if (!lineageGraph.hasNode(nodeId)) return [];
    return lineageGraph.inNeighbors(nodeId).map(id => {
      const n = nodeMap.get(id);
      return n ? `${n.schema}.${n.name}` : id;
    }).sort();
  }, [nodeId, lineageGraph, nodeMap]);

  const outNeighbors = useMemo(() => {
    if (!lineageGraph.hasNode(nodeId)) return [];
    return lineageGraph.outNeighbors(nodeId).map(id => {
      const n = nodeMap.get(id);
      return n ? `${n.schema}.${n.name}` : id;
    }).sort();
  }, [nodeId, lineageGraph, nodeMap]);

  const TypeIconComponent = TYPE_ICONS[objectType] ?? null;
  const typeAbbrev = TYPE_ABBREV[objectType] ?? objectType;
  const fullName = schemaName ? `${schemaName}.${nodeName}` : nodeName;

  return (
    <div className="node-info-bar">
      {/* LEFT: in/out degree counts + full schema.name */}
      <div className="node-info-bar__left">
        <NeighborPopover label="In" neighbors={inNeighbors} />
        <span className="node-info-bar__separator" />
        <NeighborPopover label="Out" neighbors={outNeighbors} />
        <span className="node-info-bar__separator" />
        <Text
          size={200}
          weight="semibold"
          className="node-info-bar__name"
          title={fullName}
        >
          {fullName}
        </Text>
      </div>

      <span className="node-info-bar__separator" />

      {/* RIGHT: type icon + abbrev + category + close */}
      <div className="node-info-bar__right">
        {TypeIconComponent && (
          <TypeIconComponent style={{ color: 'var(--colorNeutralForeground3)', flexShrink: 0 }} />
        )}
        <Text size={200} className="node-info-bar__type-abbrev">{typeAbbrev}</Text>
        {dataModelType && (
          <>
            <span className="node-info-bar__separator" />
            <Text size={200} className="node-info-bar__category">{dataModelType}</Text>
          </>
        )}
        <Button
          appearance="subtle"
          size="small"
          icon={<Dismiss16Regular />}
          onClick={onClose}
          aria-label="Close info bar"
        />
      </div>
    </div>
  );
}
