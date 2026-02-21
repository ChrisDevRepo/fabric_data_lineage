/**
 * PathFinderBar - Bar for finding shortest path between two nodes
 * Displayed when user right-clicks a node and selects "Find path to..."
 */

import React, { useState, useCallback, useMemo } from 'react';
import {
  Button,
  Text,
  Input,
  tokens,
} from '@fluentui/react-components';
import {
  Dismiss24Regular,
} from '@fluentui/react-icons';
import { DataNode } from './types';
import { filterSuggestions, AutocompleteNode } from './autocomplete';
import { useAutocomplete } from './useAutocomplete';
import { SuggestionList } from './SuggestionList';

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

  // Project allNodes to AutocompleteNode (exclude externals)
  const autocompleteNodes = useMemo<AutocompleteNode[]>(() =>
    allNodes
      .filter(n => !n.is_external)
      .map(n => ({ id: n.id, name: n.name, schema: n.schema, type: n.object_type })),
    [allNodes]
  );

  // Filter suggestions with starts-with priority
  const suggestions = useMemo(
    () => filterSuggestions(autocompleteNodes, searchValue),
    [autocompleteNodes, searchValue]
  );

  // Autocomplete state (keyboard nav, open/close, click-outside)
  const {
    selectedIndex,
    setSelectedIndex,
    isOpen,
    setIsOpen,
    inputRef,
    dropdownRef,
    handleKeyDown,
  } = useAutocomplete(suggestions, searchValue);

  const handleSelect = useCallback((node: AutocompleteNode) => {
    setSelectedTargetId(node.id);
    setSearchValue(`${node.schema}.${node.name}`);
    setIsOpen(false);
    setError(null);
  }, [setIsOpen, setSelectedTargetId]);

  const handleInputKeyDown = useCallback((e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && isOpen && suggestions.length > 0) {
      e.preventDefault();
      handleSelect(suggestions[selectedIndex]);
      return;
    }
    handleKeyDown(e);
  }, [isOpen, suggestions, selectedIndex, handleSelect, handleKeyDown]);

  const handleFind = useCallback(() => {
    if (!selectedTargetId) return;

    const found = onFindPath(selectedTargetId);
    if (!found) {
      setError('No path found between these nodes in either direction');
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
      <Text size={200} weight="medium">Path:</Text>
      <Text size={200} weight="semibold" style={{ fontFamily: 'var(--fontFamilyMonospace)' }}>
        {sourceNodeName}
      </Text>
      <Text size={200} style={{ color: 'var(--colorNeutralForeground3)', flexShrink: 0 }}>↔</Text>
      <Text size={200} weight="medium">And:</Text>
      <div style={{ position: 'relative', minWidth: '220px' }}>
        <Input
          ref={inputRef}
          placeholder="Type target node..."
          value={searchValue}
          onChange={(_, data) => {
            setSearchValue(data.value);
            setSelectedTargetId(null);
            setError(null);
          }}
          onKeyDown={handleInputKeyDown}
          size="small"
          style={{ width: '100%' }}
        />
        {isOpen && (
          <SuggestionList
            suggestions={suggestions}
            selectedIndex={selectedIndex}
            onSelect={handleSelect}
            onHover={setSelectedIndex}
            dropdownRef={dropdownRef}
          />
        )}
      </div>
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
