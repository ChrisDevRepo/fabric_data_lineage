/**
 * PathFinderBar - Bar for finding shortest path between two nodes
 * Displayed when user right-clicks a node and selects "Find path to..."
 */

import React, { useState, useCallback, useMemo } from 'react';
import {
  Button,
  Text,
  Combobox,
  Option,
  tokens,
} from '@fluentui/react-components';
import {
  Dismiss24Regular,
  ArrowRight16Regular,
} from '@fluentui/react-icons';
import { DataNode } from './types';

interface PathFinderBarProps {
  sourceNodeName: string;
  allNodes: DataNode[];
  onFindPath: (targetNodeId: string) => boolean;
  onClose: () => void;
}

export function PathFinderBar({
  sourceNodeName,
  allNodes,
  onFindPath,
  onClose,
}: PathFinderBarProps) {
  const [searchValue, setSearchValue] = useState('');
  const [selectedTargetId, setSelectedTargetId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Filter nodes for autocomplete (exclude external nodes, min 2 chars)
  const filteredOptions = useMemo(() => {
    if (searchValue.length < 2) return [];
    const lower = searchValue.toLowerCase();
    return allNodes
      .filter(n => !n.is_external && `${n.schema}.${n.name}`.toLowerCase().includes(lower))
      .slice(0, 20);
  }, [allNodes, searchValue]);

  const handleFind = useCallback(() => {
    if (!selectedTargetId) return;

    const found = onFindPath(selectedTargetId);
    if (!found) {
      setError('No path found between these nodes');
    }
  }, [selectedTargetId, onFindPath]);

  return (
    <div
      className="path-finder-bar"
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: tokens.spacingHorizontalM,
        flexWrap: 'wrap',
      }}
    >
      <Text size={200} weight="medium">From:</Text>
      <Text size={200} weight="semibold" style={{ fontFamily: 'var(--fontFamilyMonospace)' }}>
        {sourceNodeName}
      </Text>
      <ArrowRight16Regular />
      <Text size={200} weight="medium">To:</Text>
      <Combobox
        placeholder="Search target node..."
        value={searchValue}
        onInput={(e) => {
          setSearchValue((e.target as HTMLInputElement).value);
          setSelectedTargetId(null);
          setError(null);
        }}
        onOptionSelect={(_, data) => {
          setSelectedTargetId(data.optionValue ?? null);
          setSearchValue(data.optionText ?? '');
          setError(null);
        }}
        size="small"
        style={{ minWidth: '220px' }}
      >
        {filteredOptions.map(n => (
          <Option key={n.id} value={n.id} text={`${n.schema}.${n.name}`}>
            {n.schema}.{n.name}
          </Option>
        ))}
      </Combobox>
      <Button
        appearance="primary"
        onClick={handleFind}
        disabled={!selectedTargetId}
        size="small"
      >
        Find Path
      </Button>
      {error && (
        <Text size={200} style={{ color: 'var(--colorPaletteRedForeground1)' }}>
          {error}
        </Text>
      )}
      <span style={{ flex: 1 }} />
      <Button
        appearance="subtle"
        icon={<Dismiss24Regular />}
        onClick={onClose}
        aria-label="Cancel path finding"
        size="small"
      />
    </div>
  );
}
