/**
 * SuggestionList Component
 * Renders autocomplete dropdown items with node name, schema, and type label.
 * Uses FluentUI v9 makeStyles with Fabric design tokens.
 */
import React from 'react';
import { Text, makeStyles, shorthands, tokens } from '@fluentui/react-components';
import type { AutocompleteNode } from './autocomplete';

const TYPE_LABELS: Record<string, string> = {
  'Table': 'Table',
  'View': 'View',
  'Stored Procedure': 'SP',
  'Function': 'Function',
  'External': 'External',
};

const useStyles = makeStyles({
  container: {
    position: 'absolute',
    top: '100%',
    left: '0',
    right: '0',
    marginTop: tokens.spacingVerticalXXS,
    backgroundColor: tokens.colorNeutralBackground1,
    ...shorthands.border('1px', 'solid', tokens.colorNeutralStroke1),
    ...shorthands.borderRadius(tokens.borderRadiusMedium),
    boxShadow: tokens.shadow16,
    zIndex: 1000,
    overflowY: 'auto',
    overflowX: 'hidden',
    maxHeight: '300px',
  },
  item: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: tokens.spacingHorizontalS,
    paddingTop: tokens.spacingVerticalS,
    paddingBottom: tokens.spacingVerticalS,
    paddingLeft: tokens.spacingHorizontalM,
    paddingRight: tokens.spacingHorizontalM,
    cursor: 'pointer',
    transitionProperty: 'background-color',
    transitionDuration: '0.1s',
    ':hover': {
      backgroundColor: tokens.colorNeutralBackground1Hover,
    },
  },
  itemSelected: {
    backgroundColor: tokens.colorNeutralBackground1Hover,
  },
  itemContent: {
    display: 'flex',
    flexDirection: 'column',
    flex: '1',
    minWidth: '0',
  },
  itemName: {
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  itemMeta: {
    color: tokens.colorNeutralForeground3,
  },
});

interface SuggestionListProps {
  suggestions: AutocompleteNode[];
  selectedIndex: number;
  onSelect: (node: AutocompleteNode) => void;
  onHover: (index: number) => void;
  dropdownRef: React.RefObject<HTMLDivElement>;
}

export function SuggestionList({
  suggestions,
  selectedIndex,
  onSelect,
  onHover,
  dropdownRef,
}: SuggestionListProps) {
  if (suggestions.length === 0) return null;

  const styles = useStyles();

  return (
    <div ref={dropdownRef} className={styles.container} role="listbox">
      {suggestions.map((node, index) => (
        <div
          key={node.id}
          role="option"
          aria-selected={index === selectedIndex}
          aria-label={`${node.name} in ${node.schema}`}
          className={`${styles.item} ${index === selectedIndex ? styles.itemSelected : ''}`}
          onClick={() => onSelect(node)}
          onMouseEnter={() => onHover(index)}
        >
          <div className={styles.itemContent}>
            <Text weight="semibold" size={200} className={styles.itemName}>
              {node.name}
            </Text>
            <Text size={100} className={styles.itemMeta}>
              {node.schema} {'\u00B7'} {TYPE_LABELS[node.type] ?? node.type}
            </Text>
          </div>
        </div>
      ))}
    </div>
  );
}
