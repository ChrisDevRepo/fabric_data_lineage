/**
 * NodeInfoBar - Footer bar showing node details with in/out degree counts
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
import { Dismiss16Regular } from '@fluentui/react-icons';
import Graph from 'graphology';
import { DataNode } from './types';

interface NodeInfoBarProps {
  nodeId: string;
  nodeName: string;
  schemaName: string;
  objectType: string;
  lineageGraph: Graph;
  allNodes: DataNode[];
  onClose: () => void;
}

function NeighborPopover({ label, neighbors }: { label: string; neighbors: string[] }) {
  if (neighbors.length === 0) {
    return (
      <Text size={200} style={{ color: 'var(--colorNeutralForeground3)' }}>
        {label}: 0
      </Text>
    );
  }

  return (
    <Popover withArrow>
      <PopoverTrigger disableButtonEnhancement>
        <Button appearance="subtle" size="small">
          {label}: {neighbors.length}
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

  return (
    <div className="node-info-bar">
      <Text
        size={200}
        weight="semibold"
        className="node-info-bar__name"
        title={`${schemaName}.${nodeName}`}
      >
        {schemaName}.{nodeName}
      </Text>
      <Text size={200} className="node-info-bar__type">{objectType}</Text>
      <span className="node-info-bar__separator" />
      <NeighborPopover label="In" neighbors={inNeighbors} />
      <NeighborPopover label="Out" neighbors={outNeighbors} />
      <span style={{ flex: 1 }} />
      <Button
        appearance="subtle"
        size="small"
        icon={<Dismiss16Regular />}
        onClick={onClose}
        aria-label="Close info bar"
      />
    </div>
  );
}
