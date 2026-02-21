/**
 * Custom Node Component for ReactFlow
 * Renders a lineage object (Table, View, SP, Function, External)
 * Uniform design with schema-colored left accent bar and type icons
 * Includes rich tooltips with object details on hover
 */

import React, { memo, useMemo } from 'react';
import { Handle, Position, type NodeProps, type Node } from '@xyflow/react';
import { Tooltip } from '@fluentui/react-components';
import {
  TableSimple16Regular,
  Eye16Regular,
  Code16Regular,
  MathFormula16Regular,
  Link16Regular,
} from '@fluentui/react-icons';
import { DataNode, ExternalRefType } from './types';
import { getThemeColors } from './useReactFlowTheme';

/**
 * Get FluentUI icon component for object type
 * Used inside every node to visually distinguish categories
 */
const TYPE_ICONS: Record<string, React.ComponentType> = {
  'Table': TableSimple16Regular,
  'View': Eye16Regular,
  'Stored Procedure': Code16Regular,
  'Function': MathFormula16Regular,
  'External': Link16Regular,
};

const getTypeIcon = (objectType: string): React.ComponentType | null => {
  return TYPE_ICONS[objectType] || null;
};

type LineageNodeData = DataNode & {
  isSelected?: boolean;
  isHighlighted?: boolean;
  isTraced?: boolean;
  isDimmed?: boolean;
  isTraceStart?: boolean;
  schemaColor?: string;
  layoutDirection?: 'LR' | 'TB';
  nodeWidth?: number;
  // Data model classification (kept for filters/tooltips, not shown in node)
  dataModelType?: string;
  // External object properties
  isExternal?: boolean;
  externalRefType?: ExternalRefType;
  refName?: string;
};

/** Node type for ReactFlow v12 (generic extends Node, not just data) */
export type LineageNodeType = Node<LineageNodeData, 'lineageNode'>;

/**
 * Get display label for external ref type
 */
const getExternalTypeLabel = (refType?: ExternalRefType): string => {
  switch (refType) {
    case 'FILE': return 'External FILE';
    case 'OTHER_DB': return 'External Database';
    case 'LINK': return 'External Link';
    default: return 'External';
  }
};

/**
 * Truncate a path/URL for display in node footer
 */
const truncatePath = (path: string | undefined, maxLength: number = 20): string => {
  if (!path) return '';

  let displayPart = path;

  const protocolMatch = path.match(/^(?:abfss?|https?|wasbs?):\/\/[^/]+\/(.+)$/i);
  if (protocolMatch) {
    displayPart = protocolMatch[1];
  }

  if (displayPart.length > maxLength) {
    return '...' + displayPart.slice(-maxLength + 3);
  }

  return displayPart;
};

/**
 * Compact tooltip showing key node information
 * External nodes show simplified tooltip: full path + external type label
 */
function NodeTooltipContent({ data }: { data: LineageNodeData }) {
  const inputCount = data.inputs?.length || 0;
  const outputCount = data.outputs?.length || 0;

  const tooltipStyle: React.CSSProperties = {
    width: 320,
    minWidth: 320,
  };

  if (data.isExternal) {
    const fullPath = data.refName || data.ref_name || data.name;
    return (
      <div className="data-lineage-node-tooltip" style={tooltipStyle}>
        <div className="data-lineage-node-tooltip__name" style={{ wordBreak: 'break-all' }}>
          {fullPath}
        </div>
        <div className="data-lineage-node-tooltip__meta">
          <span className="data-lineage-node-tooltip__type">
            {getExternalTypeLabel(data.externalRefType)}
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className="data-lineage-node-tooltip" style={tooltipStyle}>
      <div className="data-lineage-node-tooltip__name">
        [{data.schema}].[{data.name}]
      </div>
      <div className="data-lineage-node-tooltip__meta">
        <span className="data-lineage-node-tooltip__type">{data.object_type}</span>
        <span className="data-lineage-node-tooltip__separator">·</span>
        <span className="data-lineage-node-tooltip__connections">
          <span title="Inputs (dependencies)">↓{inputCount}</span>
          <span title="Outputs (dependents)">↑{outputCount}</span>
        </span>
      </div>

      {data.dataModelType && (
        <div className="data-lineage-node-tooltip__classification">
          <span>{data.dataModelType}</span>
        </div>
      )}

      {data.isTraceStart && (
        <div className="data-lineage-node-tooltip__badges">
          <span className="data-lineage-node-tooltip__badge data-lineage-node-tooltip__badge--trace">
            Trace origin
          </span>
        </div>
      )}
    </div>
  );
}

function LineageNodeComponent({ data }: NodeProps<LineageNodeType>) {
  const isExternal = data.isExternal ?? false;

  const stateClasses = [
    'data-lineage-node',
    isExternal && 'data-lineage-node--external',
    data.isSelected && 'data-lineage-node--selected',
    data.isHighlighted && 'data-lineage-node--highlighted',
    data.isTraced && 'data-lineage-node--traced',
    data.isDimmed && 'data-lineage-node--dimmed',
    data.isTraceStart && 'data-lineage-node--trace-start',
  ].filter(Boolean).join(' ');

  // Uniform styling for all nodes: same border-radius, visible border
  const nodeStyles = useMemo(() => {
    const themeColors = getThemeColors();
    const schemaColor = data.schemaColor || themeColors.nodeFallbackColor;

    if (isExternal) {
      return {
        backgroundColor: 'transparent',
        borderColor: 'var(--colorNeutralForeground3)',
        borderWidth: '2px',
        borderStyle: 'dashed',
        '--node-accent-color': 'transparent',
        ...(data.nodeWidth && { width: `${data.nodeWidth}px` }),
      } as React.CSSProperties;
    }

    return {
      backgroundColor: 'var(--colorNeutralBackground1)',
      borderColor: 'var(--colorNeutralForeground3)',
      borderWidth: '2px',
      borderStyle: 'solid',
      '--node-accent-color': schemaColor,
      ...(data.nodeWidth && { width: `${data.nodeWidth}px` }),
    } as React.CSSProperties;
  }, [data.schemaColor, data.nodeWidth, isExternal]);

  const isHorizontal = data.layoutDirection !== 'TB';
  const targetPosition = isHorizontal ? Position.Left : Position.Top;
  const sourcePosition = isHorizontal ? Position.Right : Position.Bottom;

  // Type icon for all nodes (Table, View, SP, Function, External)
  const TypeIconComponent = getTypeIcon(data.object_type);

  const nodeContent = (
    <div className={stateClasses} style={nodeStyles}>
      {/* External indicator badge (top-right corner) */}
      {isExternal && (
        <div className="data-lineage-node__external-badge" title="External reference">
          <Link16Regular />
        </div>
      )}
      <div className="data-lineage-node__name">
        {TypeIconComponent && (
          <span className="data-lineage-node__type-icon" title={data.object_type}>
            <TypeIconComponent />
          </span>
        )}
        {data.name}
      </div>
      <div className="data-lineage-node__footer">
        <span className="data-lineage-node__schema">
          {isExternal ? truncatePath(data.refName || data.ref_name) : data.schema}
        </span>
        {!isExternal && (data.inputs?.length || data.outputs?.length) ? (
          <span className="data-lineage-node__degree">
            ↓{data.inputs?.length || 0} ↑{data.outputs?.length || 0}
          </span>
        ) : null}
      </div>
    </div>
  );

  return (
    <>
      <Handle
        type="target"
        position={targetPosition}
        style={{ background: data.schemaColor || 'var(--colorNeutralStroke1)' }}
      />

      <Tooltip
        content={<NodeTooltipContent data={data} />}
        relationship="description"
        positioning="above"
        withArrow
      >
        {nodeContent}
      </Tooltip>

      <Handle
        type="source"
        position={sourcePosition}
        style={{ background: data.schemaColor || 'var(--colorNeutralStroke1)' }}
      />
    </>
  );
}

export const LineageNode = memo(LineageNodeComponent);
