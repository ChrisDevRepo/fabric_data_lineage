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
  Tab,
  TabList,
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
    // Overlay floating panel – does NOT take space from the graph
    position: 'absolute',
    top: tokens.spacingVerticalS,
    left: tokens.spacingHorizontalS,
    zIndex: 11,
    minWidth: '240px',
    maxWidth: '320px',
    maxHeight: 'calc(100% - 16px)',
    backgroundColor: tokens.colorNeutralBackground1,
    border: `1px solid ${tokens.colorNeutralStroke1}`,
    borderRadius: tokens.borderRadiusMedium,
    boxShadow: tokens.shadow8,
    display: 'flex',
    flexDirection: 'column',
    overflow: 'hidden',
  },
  header: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: tokens.spacingVerticalXS,
    paddingBottom: 0,
    paddingLeft: tokens.spacingHorizontalXS,
    paddingRight: tokens.spacingHorizontalXS,
    flexShrink: 0,
    gap: tokens.spacingHorizontalXS,
  },
  tabList: {
    flex: 1,
    minWidth: 0,
    overflowX: 'auto',
    '& .fui-Tab': {
      paddingLeft: tokens.spacingHorizontalXS,
      paddingRight: tokens.spacingHorizontalXS,
    },
  },
  description: {
    paddingLeft: tokens.spacingHorizontalM,
    paddingRight: tokens.spacingHorizontalM,
    paddingBottom: tokens.spacingVerticalS,
    color: tokens.colorNeutralForeground3,
    flexShrink: 0,
  },
  summary: {
    paddingLeft: tokens.spacingHorizontalM,
    paddingRight: tokens.spacingHorizontalM,
    paddingTop: tokens.spacingVerticalXS,
    paddingBottom: tokens.spacingVerticalS,
    flexShrink: 0,
  },
  groupList: {
    overflowY: 'auto',
    flex: 1,
    paddingTop: tokens.spacingVerticalXS,
    paddingBottom: tokens.spacingVerticalXS,
  },
  groupItem: {
    display: 'flex',
    alignItems: 'flex-start',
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
  groupLabelBlock: {
    display: 'flex',
    flexDirection: 'column',
    flex: 1,
    minWidth: 0,
    marginRight: tokens.spacingHorizontalS,
  },
  groupLabel: {
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  groupMeta: {
    color: tokens.colorNeutralForeground3,
    marginTop: '1px',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  footer: {
    display: 'flex',
    justifyContent: 'flex-end',
    gap: tokens.spacingHorizontalS,
    paddingTop: tokens.spacingVerticalS,
    paddingBottom: tokens.spacingVerticalS,
    paddingLeft: tokens.spacingHorizontalM,
    paddingRight: tokens.spacingHorizontalM,
    flexShrink: 0,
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

function renderGroupMeta(type: import('./graphAnalysis').AnalysisType, meta: Record<string, string | number>): string | null {
  switch (type) {
    case 'islands':
      return meta.schemas ? `Schemas: ${meta.schemas}` : null;
    case 'hubs':
      return `${meta.type} — in: ${meta.inDegree}, out: ${meta.outDegree}`;
    case 'orphans':
      return `${meta.count} ${meta.type}${Number(meta.count) !== 1 ? 's' : ''}`;
    case 'longest-path':
      return meta.from && meta.to ? `${meta.from} → ${meta.to}` : null;
    case 'cycles':
      return meta.schemas ? `Schemas: ${meta.schemas}` : null;
    default:
      return null;
  }
}

function getGroupBadge(type: import('./graphAnalysis').AnalysisType, group: import('./graphAnalysis').AnalysisGroup): number {
  if (type === 'hubs' && group.meta?.degree !== undefined) {
    return Number(group.meta.degree);
  }
  return group.nodeIds.length;
}

interface AnalysisSidebarProps {
  analysisMode: AnalysisMode;
  onSelectGroup: (group: AnalysisGroup) => void;
  onShowAll: () => void;
  onClose: () => void;
  onSwitchType?: (type: AnalysisType) => void;
}

export function AnalysisSidebar({
  analysisMode,
  onSelectGroup,
  onShowAll,
  onClose,
  onSwitchType,
}: AnalysisSidebarProps) {
  const styles = useStyles();
  const { type, result, activeGroupId } = analysisMode;

  const ALL_TYPES: { value: AnalysisType; label: string }[] = [
    { value: 'islands', label: 'Islands' },
    { value: 'hubs', label: 'Hubs' },
    { value: 'orphans', label: 'Orphans' },
    { value: 'longest-path', label: 'Path' },
    { value: 'cycles', label: 'Cycles' },
  ];

  return (
    <div className={styles.container}>
      {/* Header: tab strip + close */}
      <div className={styles.header}>
        <TabList
          size="small"
          selectedValue={type}
          onTabSelect={(_, data) => onSwitchType?.(data.value as AnalysisType)}
          className={styles.tabList}
        >
          {ALL_TYPES.map(t => (
            <Tooltip key={t.value} content={ANALYSIS_DESCRIPTIONS[t.value]} relationship="label">
              <Tab value={t.value}>{t.label}</Tab>
            </Tooltip>
          ))}
        </TabList>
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
          {result.groups.map((group) => {
            const metaText = group.meta ? renderGroupMeta(type, group.meta) : null;
            const badgeValue = getGroupBadge(type, group);
            return (
              <div
                key={group.id}
                className={`${styles.groupItem} ${activeGroupId === group.id ? styles.groupItemActive : ''}`}
                onClick={() => onSelectGroup(group)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => { if (e.key === 'Enter') onSelectGroup(group); }}
              >
                <div className={styles.groupLabelBlock}>
                  <Tooltip content={group.label} relationship="label">
                    <Text size={200} className={styles.groupLabel}>
                      {group.label}
                    </Text>
                  </Tooltip>
                  {metaText && (
                    <Text size={100} className={styles.groupMeta}>
                      {metaText}
                    </Text>
                  )}
                </div>
                <Badge appearance="filled" color="informative" size="small">
                  {badgeValue}
                </Badge>
              </div>
            );
          })}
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
