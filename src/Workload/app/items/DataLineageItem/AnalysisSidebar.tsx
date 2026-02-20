/**
 * AnalysisSidebar Component
 *
 * Displays graph analysis results in a left-side panel overlay.
 * Rendered inside the ReactFlow container as a positioned overlay.
 * Uses FluentUI v9 components with Fabric design tokens.
 */

import React from 'react';
import {
  Button,
  Text,
  Badge,
  Divider,
  Tooltip,
  makeStyles,
  tokens,
} from '@fluentui/react-components';
import { Dismiss24Regular } from '@fluentui/react-icons';
import type { AnalysisMode, AnalysisGroup, AnalysisType } from './graphAnalysis';

export const ANALYSIS_TITLES: Record<AnalysisType, string> = {
  'islands': 'Islands',
  'hubs': 'Hubs',
  'orphans': 'Orphans',
  'longest-path': 'Longest Path',
  'cycles': 'Cycles',
};

const ANALYSIS_DESCRIPTIONS: Record<AnalysisType, string> = {
  'islands': 'Small disconnected components not connected to the main graph.',
  'hubs': 'High-degree nodes with many incoming or outgoing connections.',
  'orphans': 'Isolated nodes with zero connections to any other object.',
  'longest-path': 'Deepest dependency chains from source to sink.',
  'cycles': 'Circular dependencies where A depends on B and B depends on A.',
};

const useStyles = makeStyles({
  container: {
    width: '280px',
    minWidth: '280px',
    backgroundColor: tokens.colorNeutralBackground1,
    borderLeft: `1px solid ${tokens.colorNeutralStroke1}`,
    display: 'flex',
    flexDirection: 'column',
    overflow: 'hidden',
  },
  header: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: tokens.spacingVerticalS,
    paddingBottom: tokens.spacingVerticalS,
    paddingLeft: tokens.spacingHorizontalM,
    paddingRight: tokens.spacingHorizontalXS,
  },
  description: {
    paddingLeft: tokens.spacingHorizontalM,
    paddingRight: tokens.spacingHorizontalM,
    paddingBottom: tokens.spacingVerticalS,
    color: tokens.colorNeutralForeground3,
  },
  summary: {
    paddingLeft: tokens.spacingHorizontalM,
    paddingRight: tokens.spacingHorizontalM,
    paddingTop: tokens.spacingVerticalXS,
    paddingBottom: tokens.spacingVerticalS,
  },
  groupList: {
    overflowY: 'auto',
    flex: 1,
    paddingTop: tokens.spacingVerticalXS,
    paddingBottom: tokens.spacingVerticalXS,
  },
  groupItem: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: tokens.spacingVerticalXS,
    paddingBottom: tokens.spacingVerticalXS,
    paddingLeft: tokens.spacingHorizontalM,
    paddingRight: tokens.spacingHorizontalM,
    cursor: 'pointer',
    '&:hover': {
      backgroundColor: tokens.colorNeutralBackground1Hover,
    },
  },
  groupItemActive: {
    backgroundColor: tokens.colorBrandBackground2,
    borderLeft: `3px solid ${tokens.colorBrandForeground1}`,
    paddingLeft: `calc(${tokens.spacingHorizontalM} - 3px)`,
  },
  groupLabel: {
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
    flex: 1,
    marginRight: tokens.spacingHorizontalS,
  },
  footer: {
    display: 'flex',
    justifyContent: 'flex-end',
    gap: tokens.spacingHorizontalS,
    paddingTop: tokens.spacingVerticalS,
    paddingBottom: tokens.spacingVerticalS,
    paddingLeft: tokens.spacingHorizontalM,
    paddingRight: tokens.spacingHorizontalM,
  },
  emptyMessage: {
    paddingTop: tokens.spacingVerticalL,
    paddingBottom: tokens.spacingVerticalL,
    paddingLeft: tokens.spacingHorizontalM,
    paddingRight: tokens.spacingHorizontalM,
    textAlign: 'center',
    color: tokens.colorNeutralForeground3,
  },
});

interface AnalysisSidebarProps {
  analysisMode: AnalysisMode;
  onSelectGroup: (group: AnalysisGroup) => void;
  onShowAll: () => void;
  onClose: () => void;
}

export function AnalysisSidebar({
  analysisMode,
  onSelectGroup,
  onShowAll,
  onClose,
}: AnalysisSidebarProps) {
  const styles = useStyles();
  const { type, result, activeGroupId } = analysisMode;

  return (
    <div className={styles.container}>
      {/* Header */}
      <div className={styles.header}>
        <Text weight="semibold" size={400}>
          {ANALYSIS_TITLES[type]}
        </Text>
        <Tooltip content="Close analysis" relationship="label">
          <Button
            appearance="subtle"
            icon={<Dismiss24Regular />}
            onClick={onClose}
            size="small"
            aria-label="Close analysis"
          />
        </Tooltip>
      </div>

      {/* Description */}
      <div className={styles.description}>
        <Text size={200}>{ANALYSIS_DESCRIPTIONS[type]}</Text>
      </div>

      <Divider />

      {/* Summary */}
      <div className={styles.summary}>
        <Text size={200} weight="medium">{result.summary}</Text>
      </div>

      {/* Group list */}
      {result.groups.length === 0 ? (
        <div className={styles.emptyMessage}>
          <Text size={200}>No results found.</Text>
        </div>
      ) : (
        <div className={styles.groupList}>
          {result.groups.map((group) => (
            <div
              key={group.id}
              className={`${styles.groupItem} ${activeGroupId === group.id ? styles.groupItemActive : ''}`}
              onClick={() => onSelectGroup(group)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => { if (e.key === 'Enter') onSelectGroup(group); }}
            >
              <Tooltip content={group.label} relationship="label">
                <Text size={200} className={styles.groupLabel}>
                  {group.label}
                </Text>
              </Tooltip>
              <Badge appearance="filled" color="informative" size="small">
                {group.nodeIds.length}
              </Badge>
            </div>
          ))}
        </div>
      )}

      <Divider />

      {/* Footer */}
      <div className={styles.footer}>
        {result.groups.length > 0 && (
          <Button appearance="subtle" size="small" onClick={onShowAll}>
            Show all
          </Button>
        )}
        <Button appearance="subtle" size="small" onClick={onClose}>
          Close
        </Button>
      </div>
    </div>
  );
}
