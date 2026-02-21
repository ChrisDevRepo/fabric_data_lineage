/**
 * NodeContextMenu Component
 * Right-click context menu for lineage nodes
 * Uses FluentUI v9 MenuList for Fabric UX compliance
 */

import React, { useEffect, useRef } from 'react';
import {
  MenuList,
  MenuItem,
  MenuDivider,
  Text,
} from '@fluentui/react-components';
import {
  BranchFork24Regular,
  Code24Regular,
  Info24Regular,
  Copy24Regular,
  ArrowRouting24Regular,
} from '@fluentui/react-icons';
import Graph from 'graphology';

export interface NodeContextMenuProps {
  x: number;
  y: number;
  nodeId: string;
  nodeName: string;
  schemaName: string;
  onStartTrace: () => void;
  onStartPathFinding?: () => void;
  onShowDetails?: () => void;
  onShowSql?: () => void;
  isTraceModeActive?: boolean;
  /** True when analysis mode is active — trace actions should be grayed out */
  isAnalysisModeActive?: boolean;
  hasSql?: boolean;
  onClose: () => void;
  lineageGraph?: Graph;
}

export function NodeContextMenu({
  x,
  y,
  nodeId,
  nodeName,
  schemaName,
  onStartTrace,
  onStartPathFinding,
  onShowDetails,
  onShowSql,
  isTraceModeActive,
  isAnalysisModeActive,
  hasSql,
  onClose,
  lineageGraph,
}: NodeContextMenuProps) {
  const menuRef = useRef<HTMLDivElement>(null);

  // Close menu when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        onClose();
      }
    };

    // Small delay to prevent immediate close on the same click
    const timer = setTimeout(() => {
      document.addEventListener('mousedown', handleClickOutside);
    }, 10);

    return () => {
      clearTimeout(timer);
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [onClose]);

  // Close menu on ESC key
  useEffect(() => {
    const handleEsc = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };

    document.addEventListener('keydown', handleEsc);
    return () => document.removeEventListener('keydown', handleEsc);
  }, [onClose]);

  // Adjust position to stay within viewport
  const adjustedPosition = React.useMemo(() => {
    const menuWidth = 250;
    const menuHeight = 150;
    const padding = 10;

    let adjustedX = x;
    let adjustedY = y;

    // Check if menu would overflow right edge
    if (x + menuWidth + padding > window.innerWidth) {
      adjustedX = x - menuWidth;
    }

    // Check if menu would overflow bottom edge
    if (y + menuHeight + padding > window.innerHeight) {
      adjustedY = y - menuHeight;
    }

    return { x: adjustedX, y: adjustedY };
  }, [x, y]);

  return (
    <div
      ref={menuRef}
      className="node-context-menu"
      style={{
        position: 'fixed',
        left: `${adjustedPosition.x}px`,
        top: `${adjustedPosition.y}px`,
        zIndex: 1000,
      }}
    >
      <MenuList>
        {/* Header showing node name and degree counts */}
        <div className="node-context-menu__header">
          <div className="node-context-menu__header-row">
            <span className="node-context-menu__schema">{schemaName}</span>
            {lineageGraph && lineageGraph.hasNode(nodeId) && (
              <span className="node-context-menu__degrees">
                <Text size={200}>
                  ↑ {lineageGraph.inDegree(nodeId)}  ↓ {lineageGraph.outDegree(nodeId)}
                </Text>
              </span>
            )}
          </div>
          <span className="node-context-menu__name">{nodeName}</span>
        </div>

        <MenuDivider />

        {/* Start Trace - grayed out in trace/analysis mode */}
        <MenuItem
          icon={<BranchFork24Regular />}
          disabled={isTraceModeActive || isAnalysisModeActive}
          onClick={() => {
            if (!isTraceModeActive && !isAnalysisModeActive) {
              onStartTrace();
              onClose();
            }
          }}
        >
          Trace Levels
        </MenuItem>

        {/* Find Path - grayed out in trace/analysis mode */}
        {onStartPathFinding && (
          <MenuItem
            icon={<ArrowRouting24Regular />}
            disabled={isTraceModeActive || isAnalysisModeActive}
            onClick={() => {
              if (!isTraceModeActive && !isAnalysisModeActive) {
                onStartPathFinding();
                onClose();
              }
            }}
          >
            Find path to…
          </MenuItem>
        )}

        {/* Show SQL (if available) */}
        {hasSql && onShowSql && (
          <MenuItem
            icon={<Code24Regular />}
            onClick={() => {
              onShowSql();
              onClose();
            }}
          >
            View SQL definition
          </MenuItem>
        )}

        {/* Show Details */}
        {onShowDetails && (
          <MenuItem
            icon={<Info24Regular />}
            onClick={() => {
              onShowDetails();
              onClose();
            }}
          >
            View details
          </MenuItem>
        )}

        <MenuDivider />

        {/* Copy qualified name */}
        <MenuItem
          icon={<Copy24Regular />}
          onClick={() => {
            navigator.clipboard.writeText(`[${schemaName}].[${nodeName}]`).catch((err) => {
              console.error('Failed to copy to clipboard:', err);
            });
            onClose();
          }}
        >
          Copy qualified name
        </MenuItem>
      </MenuList>
    </div>
  );
}
