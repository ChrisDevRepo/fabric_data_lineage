/**
 * DataLineageItem Default View
 *
 * Main visualization using ReactFlow with Dagre layout.
 * Toolbar has been moved to the Fabric Ribbon (per UX guidelines).
 * This component now receives filters from the editor.
 *
 * Node Interactions:
 * - Single click: Highlight node + neighbors, dim others (visual only)
 * - Double-click: Quick trace (1 up/1 down) - filters graph to direct neighbors
 * - Right-click: Context menu with extended trace options, View DDL
 * - Click background: Reset highlighting, close context menu
 *
 * Layout Configuration:
 * - Dagre: nodesep=80, ranksep=120 (spacing for edge visibility)
 * - Node width: 140-180px (90th percentile of name lengths, truncate with ellipsis)
 */

import React, { useMemo, useCallback, useState, useEffect, useRef } from 'react';
import {
  ReactFlow,
  type Node,
  type Edge,
  Controls,
  MiniMap,
  useNodesState,
  useEdgesState,
  useReactFlow,
  ReactFlowProvider,
  MarkerType,
} from '@xyflow/react';
import dagre from 'dagre';
import '@xyflow/react/dist/style.css';

// Suppress ResizeObserver loop error - this is a known benign issue with ReactFlow
// See: https://github.com/xyflow/xyflow/issues/3076
if (typeof window !== 'undefined') {
  const resizeObserverErr = window.onerror;
  window.onerror = (message, ...args) => {
    if (typeof message === 'string' && message.includes('ResizeObserver loop')) {
      return true; // Suppress the error
    }
    return resizeObserverErr ? resizeObserverErr(message, ...args) : false;
  };
}

import {
  MessageBar,
  MessageBarBody,
  MessageBarTitle,
  Spinner,
  Text,
} from '@fluentui/react-components';
import { DataNode, ObjectType, ExternalRefType } from './types';
import { LineageNode } from './LineageNode';
import { useGraphology } from './useGraphology';
import { useLineageFilters } from './useLineageFilters';
import { useInteractiveTrace } from './useInteractiveTrace';
import { LineageLegend, getSchemaColor } from './LineageLegend';
import { LineageToolbar } from './LineageToolbar';
import { TraceControls, TraceActiveBanner, AnalysisActiveBanner } from './TraceControls';
import { NodeContextMenu } from './NodeContextMenu';
import { DDLViewerPanel, DDLViewerNode } from './DDLViewerPanel';
import { exportGraphToImage, ExportSettings } from './exportUtils';
import { LineageService } from './LineageService';
import { AnalysisSidebar, ANALYSIS_TITLES } from './AnalysisSidebar';
import { runAnalysis, DEFAULT_ANALYSIS_CONFIG } from './graphAnalysis';
import type { AnalysisType, AnalysisMode, AnalysisGroup, AnalysisConfig } from './graphAnalysis';
import {
  DataModelTypeRule,
  DataModelIcon,
  EdgeType,
  DEFAULT_DATA_MODEL_TYPES,
  classifyObject,
} from './DataLineageItemDefinition';
import { getThemeColors, ThemeModeOverride } from './useReactFlowTheme';
import { NodeInfoBar } from './NodeInfoBar';
import { PathFinderBar } from './PathFinderBar';
import { ErrorBoundary } from '../../components/ErrorBoundary';
import './DataLineageItem.scss';

// Context menu state type
interface ContextMenuState {
  x: number;
  y: number;
  nodeId: string;
  objectId: number;
  nodeName: string;
  schemaName: string;
  objectType: string;
  hasSql: boolean;
}

// Custom node types - typed for @xyflow/react v12
const nodeTypes = {
  lineageNode: LineageNode,
} as const;

export interface DataLineageItemDefaultViewProps {
  /** Lineage data from GraphQL */
  data: DataNode[];
  /** Total count before exclude patterns (for display) */
  totalCount?: number;
  /** Number of objects hidden by exclude patterns */
  excludedCount?: number;
  /** Whether demo mode is active (using sample data) */
  isDemo?: boolean;
  /** LineageService instance for on-demand DDL loading */
  service?: LineageService | null;
  /** Current source ID for on-demand DDL loading */
  sourceId?: number;
  onNodeClick?: (node: DataNode) => void;
  onControlsReady?: (controls: GraphControls) => void;
  /** Initial preferences from saved definition */
  initialPreferences?: {
    layoutDirection?: 'LR' | 'TB';
    themeMode?: ThemeModeOverride;
    showMinimap?: boolean;
    showControls?: boolean;
    edgeType?: EdgeType;
    edgeAnimationTrace?: boolean;
    edgeAnimationHighlight?: boolean;
    rankSeparation?: number;
    nodeSeparation?: number;
    hideIsolated?: boolean;
    focusSchema?: string | null;
    selectedSchemas?: string[];
    selectedObjectTypes?: ObjectType[];
    selectedDataModelTypes?: string[];
    selectedExternalTypes?: ExternalRefType[];
    defaultUpstreamLevels?: number;
    defaultDownstreamLevels?: number;
    analysisConfig?: AnalysisConfig;
  };
  /** Data model type classification rules */
  dataModelTypes?: DataModelTypeRule[];
  /** Callback when filter state changes (for persistence) */
  onFilterChange?: (changes: {
    selectedSchemas?: string[];
    selectedObjectTypes?: ObjectType[];
    selectedDataModelTypes?: string[];
    selectedExternalTypes?: ExternalRefType[];
    focusSchema?: string | null;
    hideIsolated?: boolean;
  }) => void;
  /** Whether data is being refreshed (shows centered overlay) */
  isRefreshing?: boolean;
}

export interface GraphControls {
  fitView: () => void;
  focusNode: (nodeId: string) => void;
  exportToImage: (settings: ExportSettings) => void;
  startAnalysis: (type: AnalysisType) => void;
}

// Layout cache for large datasets (> 300 nodes)
// Avoids expensive Dagre recalculation when only data properties change
const layoutCache = new Map<string, { positions: Map<string, { x: number; y: number }> }>();
const LAYOUT_CACHE_THRESHOLD = 300;
const LAYOUT_CACHE_MAX_SIZE = 10;

// Generate cache key from node IDs, layout direction, and spacing
const getLayoutCacheKey = (nodeIds: string[], direction: 'LR' | 'TB', rankSep: number = 180, nodeSep: number = 80): string => {
  return `${direction}:${rankSep}:${nodeSep}:${nodeIds.sort().join(',')}`;
};

// Dagre layout function with caching for large datasets
const getLayoutedElements = (
  nodes: Node[],
  edges: Edge[],
  direction: 'LR' | 'TB' = 'LR',
  rankSep: number = 180,
  nodeSep: number = 80
): { nodes: Node[]; edges: Edge[] } => {
  if (nodes.length === 0) {
    return { nodes: [], edges };
  }

  const nodeWidth = 160;
  const nodeHeight = 60;

  // Check cache for large datasets
  const nodeIds = nodes.map((n) => n.id);
  const cacheKey = getLayoutCacheKey(nodeIds, direction, rankSep, nodeSep);
  const nodeIdSet = new Set(nodeIds);

  if (nodes.length > LAYOUT_CACHE_THRESHOLD && layoutCache.has(cacheKey)) {
    const cached = layoutCache.get(cacheKey)!;
    // Apply cached positions to nodes
    const layoutedNodes = nodes.map((node) => {
      const pos = cached.positions.get(node.id);
      return {
        ...node,
        position: pos || { x: 0, y: 0 },
      };
    });
    // Filter edges to only include those with valid source and target nodes
    const validEdges = edges.filter(edge =>
      nodeIdSet.has(edge.source) && nodeIdSet.has(edge.target)
    );
    return { nodes: layoutedNodes, edges: validEdges };
  }

  // Calculate layout using Dagre
  const dagreGraph = new dagre.graphlib.Graph();
  dagreGraph.setDefaultEdgeLabel(() => ({}));

  dagreGraph.setGraph({
    rankdir: direction,
    nodesep: nodeSep,
    ranksep: rankSep,
    marginx: 20,
    marginy: 20,
  });

  nodes.forEach((node) => {
    dagreGraph.setNode(node.id, { width: nodeWidth, height: nodeHeight });
  });

  // Only add edges where BOTH source and target nodes exist
  // This prevents dagre from auto-creating phantom nodes
  edges.forEach((edge) => {
    if (nodeIdSet.has(edge.source) && nodeIdSet.has(edge.target)) {
      dagreGraph.setEdge(edge.source, edge.target);
    }
  });

  dagre.layout(dagreGraph);

  // Build positions map and layouted nodes
  const positions = new Map<string, { x: number; y: number }>();
  const layoutedNodes = nodes.map((node) => {
    const nodeWithPosition = dagreGraph.node(node.id);
    const pos = {
      x: nodeWithPosition.x - nodeWidth / 2,
      y: nodeWithPosition.y - nodeHeight / 2,
    };
    positions.set(node.id, pos);
    return {
      ...node,
      position: pos,
    };
  });

  // Filter edges to only include those with valid source and target nodes
  // This ensures ReactFlow doesn't render edges to non-existent nodes
  const validEdges = edges.filter(edge =>
    nodeIdSet.has(edge.source) && nodeIdSet.has(edge.target)
  );

  // Cache result for large datasets
  if (nodes.length > LAYOUT_CACHE_THRESHOLD) {
    layoutCache.set(cacheKey, { positions });
    // Evict oldest entries if cache too large
    if (layoutCache.size > LAYOUT_CACHE_MAX_SIZE) {
      const firstKey = layoutCache.keys().next().value;
      if (firstKey) {
        layoutCache.delete(firstKey);
      }
    }
  }

  return { nodes: layoutedNodes, edges: validEdges };
};

// Node width calculation constants
const MIN_NODE_WIDTH = 140; // Minimum width in pixels
const MAX_NODE_WIDTH = 180; // Maximum width in pixels (truncate beyond this)
const CHAR_WIDTH = 8;       // Approximate width per character at fontSizeBase300
const NODE_PADDING = 40;    // Horizontal padding (borders + internal spacing)

/**
 * Calculate uniform node width based on 90th percentile of name lengths.
 * Using percentile instead of max avoids outliers (one very long name) from
 * stretching all nodes. The top 10% longest names get truncated with ellipsis.
 * This is calculated ONCE on initial load, not recalculated on filter changes.
 */
function calculateNodeWidth(nodes: DataNode[]): number {
  if (nodes.length === 0) return MIN_NODE_WIDTH;

  // Get all name lengths and sort
  const nameLengths = nodes.map(n => n.name.length).sort((a, b) => a - b);

  // Calculate 90th percentile index (90% of names will fit without truncation)
  const percentileIndex = Math.floor(nameLengths.length * 0.9);
  const targetLength = nameLengths[Math.min(percentileIndex, nameLengths.length - 1)];

  // Calculate required width: chars * char_width + padding
  const requiredWidth = targetLength * CHAR_WIDTH + NODE_PADDING;

  // Clamp between min and max
  return Math.min(Math.max(requiredWidth, MIN_NODE_WIDTH), MAX_NODE_WIDTH);
}

// Options for trace highlighting and edge selection
interface ConvertOptions {
  selectedNodeId?: string;
  tracedNodeIds?: Set<string>;
  tracedEdgeIds?: Set<string>;
  traceStartNodeId?: string;
  isTraceModeActive?: boolean;
  layoutDirection?: 'LR' | 'TB';
  // Edge click highlighting
  edgeHighlightNodeIds?: Set<string>;
  edgeHighlightEdgeIds?: Set<string>;
  isEdgeHighlightActive?: boolean;
  // Uniform node width
  nodeWidth?: number;
  // Data model type classification
  dataModelTypes?: DataModelTypeRule[];
  // Edge type (from preferences)
  edgeType?: EdgeType;
  // Theme mode override
  themeMode?: ThemeModeOverride;
  // Edge animation preferences
  edgeAnimationTrace?: boolean;
  edgeAnimationHighlight?: boolean;
}

// Convert DataNodes to ReactFlow nodes and edges
const convertToFlowElements = (
  dataNodes: DataNode[],
  allSchemas: string[],
  options: ConvertOptions = {}
): { nodes: Node[]; edges: Edge[] } => {
  const {
    selectedNodeId,
    tracedNodeIds,
    tracedEdgeIds,
    traceStartNodeId,
    isTraceModeActive,
    layoutDirection,
    edgeHighlightNodeIds,
    edgeHighlightEdgeIds,
    isEdgeHighlightActive,
    nodeWidth,
    dataModelTypes = DEFAULT_DATA_MODEL_TYPES,
    edgeType = 'bezier',
    themeMode = 'auto',
    edgeAnimationTrace = true,
    edgeAnimationHighlight = false,
  } = options;

  // Get theme-aware colors for edges (respects themeMode override)
  const themeColors = getThemeColors(themeMode);

  const nodeMap = new Map(dataNodes.map((n) => [n.id, n]));
  const hasTraceResults = isTraceModeActive && tracedNodeIds && tracedNodeIds.size > 0;
  const hasEdgeHighlight = isEdgeHighlightActive && edgeHighlightNodeIds && edgeHighlightNodeIds.size > 0;

  // Build bidirectional map for O(1) lookup (from SQL-computed bidirectional_with)
  const bidirectionalMap = new Map<string, Set<string>>();
  dataNodes.forEach((node) => {
    if (node.bidirectional_with && node.bidirectional_with.length > 0) {
      bidirectionalMap.set(node.id, new Set(node.bidirectional_with));
    }
  });

  const nodes: Node[] = dataNodes.map((dataNode) => {
    const isTraced = tracedNodeIds?.has(dataNode.id) ?? false;
    const isTraceStart = dataNode.id === traceStartNodeId;
    const isEdgeHighlighted = edgeHighlightNodeIds?.has(dataNode.id) ?? false;
    // Dim if trace is active and not traced, OR if edge highlight is active and not highlighted
    const isDimmed = (hasTraceResults && !isTraced) || (hasEdgeHighlight && !isEdgeHighlighted);

    // Classify the object based on data model type rules (only for local objects)
    const classifiedType = dataNode.is_external
      ? { name: undefined as string | undefined, icon: undefined as DataModelIcon | undefined }
      : classifyObject(dataNode.name, dataModelTypes);

    return {
      id: dataNode.id,
      type: 'lineageNode',
      position: { x: 0, y: 0 }, // Will be set by layout
      data: {
        ...dataNode,
        isSelected: dataNode.id === selectedNodeId,
        schemaColor: getSchemaColor(dataNode.schema, allSchemas),
        layoutDirection,
        isTraced,
        isTraceStart,
        isDimmed,
        nodeWidth,
        // Data model classification (local objects only)
        dataModelType: classifiedType.name,
        dataModelIcon: classifiedType.icon,
        // External object properties (passed through from dataNode)
        isExternal: dataNode.is_external ?? false,
        externalRefType: dataNode.external_ref_type,
        refName: dataNode.ref_name,
      },
    };
  });

  const edges: Edge[] = [];
  const edgeSet = new Set<string>();
  // Track bidirectional pairs to avoid duplicate edges
  const processedBidirectional = new Set<string>();

  dataNodes.forEach((dataNode) => {
    dataNode.outputs.forEach((targetId) => {
      // Skip edges where source equals target (not a valid lineage edge)
      if (targetId === dataNode.id) {
        return;
      }

      if (nodeMap.has(targetId)) {
        const edgeId = `${dataNode.id}-${targetId}`;
        const reverseKey = `${targetId}-${dataNode.id}`;

        // Skip if we already processed this as part of a bidirectional pair
        if (processedBidirectional.has(reverseKey)) {
          return;
        }

        if (!edgeSet.has(edgeId)) {
          edgeSet.add(edgeId);
          const isTraced = tracedEdgeIds?.has(edgeId) ?? false;
          const isEdgeHighlighted = edgeHighlightEdgeIds?.has(edgeId) ?? false;
          // Dim if trace is active and not traced, OR if edge highlight is active and not highlighted
          const isDimmed = (hasTraceResults && !isTraced) || (hasEdgeHighlight && !isEdgeHighlighted);

          // Check if this edge is bidirectional (O(1) lookup)
          const isBidirectional =
            bidirectionalMap.has(dataNode.id) &&
            bidirectionalMap.get(dataNode.id)!.has(targetId);

          // Theme-aware edge colors
          const edgeColor = isTraced
            ? themeColors.edgeTraced
            : isDimmed
              ? themeColors.edgeDimmed
              : themeColors.edgeDefault;

          // Map edge type to ReactFlow type ('bezier' is 'default' in ReactFlow)
          const reactFlowEdgeType = edgeType === 'bezier' ? 'default' : edgeType;

          const edge: Edge = {
            id: edgeId,
            source: dataNode.id,
            target: targetId,
            type: reactFlowEdgeType,
            animated: (isTraced && edgeAnimationTrace) || (isEdgeHighlighted && edgeAnimationHighlight),
            className: isTraced ? 'traced' : isDimmed ? 'dimmed' : '',
            markerEnd: {
              type: MarkerType.ArrowClosed,
              color: edgeColor,
              width: 30,
              height: 30,
            },
            style: {
              stroke: edgeColor,
              strokeWidth: isTraced ? 1 : 0.25,
              opacity: isDimmed ? 0.3 : 1,
            },
            zIndex: isTraced ? 10 : isDimmed ? 0 : 1,
          };

          // Add bidirectional styling: open arrow at start + ⇄ label on the EDGE
          if (isBidirectional) {
            edge.markerStart = {
              type: MarkerType.Arrow, // Open arrow (not filled) for backward flow
              color: edgeColor,
              width: 22,
              height: 22,
            };
            edge.label = '⇄'; // Label appears on the edge line
            edge.labelStyle = {
              fill: edgeColor,
              fontWeight: 'bold',
              fontSize: '16px',
            };
            // No background - only show the symbol
            edge.labelShowBg = false;
            // Mark this pair as processed to skip the reverse edge
            processedBidirectional.add(edgeId);
          }

          edges.push(edge);
        }
      }
    });
  });

  return { nodes, edges };
};

// Inner component that uses ReactFlow hooks
function DataLineageGraphInner({
  data,
  totalCount,
  excludedCount = 0,
  isDemo = false,
  service,
  sourceId,
  onNodeClick,
  onControlsReady,
  initialPreferences,
  dataModelTypes = DEFAULT_DATA_MODEL_TYPES,
  onFilterChange,
  isRefreshing = false,
}: DataLineageItemDefaultViewProps) {
  const [selectedNodeId, setSelectedNodeId] = useState<string | undefined>();
  const [contextMenu, setContextMenu] = useState<ContextMenuState | null>(null);
  const [ddlViewerNode, setDdlViewerNode] = useState<DDLViewerNode | null>(null);
  const reactFlowInstance = useReactFlow();

  // Edge click highlight state
  const [edgeHighlightNodeIds, setEdgeHighlightNodeIds] = useState<Set<string>>(new Set());
  const [edgeHighlightEdgeIds, setEdgeHighlightEdgeIds] = useState<Set<string>>(new Set());
  const isEdgeHighlightActive = edgeHighlightNodeIds.size > 0;

  // Node info bar state (footer showing details)
  const [infoBarNode, setInfoBarNode] = useState<{
    nodeId: string;
    nodeName: string;
    schemaName: string;
    objectType: string;
  } | null>(null);

  // Use provided data from GraphQL
  const allDataNodes = data;

  // Build graphology graph for efficient traversal (shared by filters and trace)
  const { lineageGraph } = useGraphology(allDataNodes);

  // Merge dataModelTypes into initialPreferences for useLineageFilters
  const filterOptions = useMemo(() => ({
    ...initialPreferences,
    dataModelTypes,
  }), [initialPreferences, dataModelTypes]);

  // Initialize filters with saved preferences, notify parent on changes
  const filters = useLineageFilters(allDataNodes, lineageGraph, filterOptions, onFilterChange);
  const { filteredNodes, layoutDirection, availableSchemas, filterConfig, showMinimap, showControls, edgeType } = filters;

  // Get theme mode preference (default to 'auto')
  const themeMode = (initialPreferences?.themeMode ?? 'auto') as ThemeModeOverride;

  // Initialize trace mode with graphology graph
  const trace = useInteractiveTrace(lineageGraph);
  const {
    isTraceModeActive,
    isTraceFilterApplied,
    tracedNodeIds,
    tracedEdgeIds,
    traceStartNode,
    hideCoWriters,
    startTrace,
    startTraceImmediate,
    applyTrace,
    exitTraceMode,
    setHideCoWriters,
    isPathFindingMode,
    pathSourceNode,
    startPathFinding,
    applyPath,
    cancelPathFinding,
  } = trace;

  // ============================================
  // ANALYSIS STATE (mutually exclusive with trace)
  // Mirrors trace pattern: dedicated filter state + graph filtering
  // ============================================
  const [analysisMode, setAnalysisMode] = useState<AnalysisMode | null>(null);
  const [isAnalysisFilterApplied, setIsAnalysisFilterApplied] = useState(false);
  const [analysisFilterNodeIds, setAnalysisFilterNodeIds] = useState<Set<string>>(new Set());
  const analysisConfig = initialPreferences?.analysisConfig ?? DEFAULT_ANALYSIS_CONFIG;

  // Compute nodes for an analysis group (includes hub neighbors for context)
  const computeAnalysisGroupNodes = useCallback((group: AnalysisGroup, type: AnalysisType): Set<string> => {
    const nodeSet = new Set(group.nodeIds);
    // For hubs, include 1-hop neighbors so connections are visible
    if (type === 'hubs') {
      for (const nid of group.nodeIds) {
        if (!lineageGraph.hasNode(nid)) continue;
        lineageGraph.forEachNeighbor(nid, (neighborId) => {
          nodeSet.add(neighborId);
        });
      }
    }
    return nodeSet;
  }, [lineageGraph]);

  // Clear all analysis state (used when entering trace mode)
  const clearAnalysis = useCallback(() => {
    setAnalysisMode(null);
    setIsAnalysisFilterApplied(false);
    setAnalysisFilterNodeIds(new Set());
  }, []);

  const handleStartAnalysis = useCallback((type: AnalysisType) => {
    // Exit trace mode first (mutually exclusive)
    exitTraceMode();
    // Run analysis
    const result = runAnalysis(lineageGraph, type, analysisConfig);
    setAnalysisMode({ type, result, activeGroupId: null });
    // Don't filter yet - sidebar shows results, user picks a group
    setIsAnalysisFilterApplied(false);
    setAnalysisFilterNodeIds(new Set());
    // Clear node selection highlight
    setEdgeHighlightNodeIds(new Set());
    setEdgeHighlightEdgeIds(new Set());
  }, [lineageGraph, analysisConfig, exitTraceMode]);

  const handleSelectAnalysisGroup = useCallback((group: AnalysisGroup) => {
    if (!analysisMode) return;
    setAnalysisMode(prev => prev ? { ...prev, activeGroupId: group.id } : null);

    // Phase 1: Collect all nodes (group + neighbors for hubs)
    const nodeSet = computeAnalysisGroupNodes(group, analysisMode.type);

    // Phase 2: Apply filter (graph will re-layout to show only these nodes)
    setAnalysisFilterNodeIds(nodeSet);
    setIsAnalysisFilterApplied(true);

    // Clear node click highlighting (analysis takes over)
    setEdgeHighlightNodeIds(new Set());
    setEdgeHighlightEdgeIds(new Set());

    // Fit view after layout recalculates
    setTimeout(() => {
      reactFlowInstance?.fitView({ padding: 0.2, duration: 400 });
    }, 250);
  }, [analysisMode, computeAnalysisGroupNodes, reactFlowInstance]);

  const handleShowAllAnalysis = useCallback(() => {
    if (!analysisMode) return;
    // Collect all nodes from all groups (with hub neighbor expansion)
    const allNodeIds = new Set<string>();
    for (const group of analysisMode.result.groups) {
      const groupNodes = computeAnalysisGroupNodes(group, analysisMode.type);
      groupNodes.forEach(id => allNodeIds.add(id));
    }
    setAnalysisFilterNodeIds(allNodeIds);
    setIsAnalysisFilterApplied(true);
    setAnalysisMode(prev => prev ? { ...prev, activeGroupId: null } : null);

    // Clear node click highlighting
    setEdgeHighlightNodeIds(new Set());
    setEdgeHighlightEdgeIds(new Set());

    // Fit view after layout recalculates
    setTimeout(() => {
      reactFlowInstance?.fitView({ padding: 0.2, duration: 400 });
    }, 250);
  }, [analysisMode, computeAnalysisGroupNodes, reactFlowInstance]);

  const handleCloseAnalysis = useCallback(() => {
    setAnalysisMode(null);
    setIsAnalysisFilterApplied(false);
    setAnalysisFilterNodeIds(new Set());
    setEdgeHighlightNodeIds(new Set());
    setEdgeHighlightEdgeIds(new Set());
  }, []);

  // Total nodes count for display (use provided total or data length)
  const totalNodes = totalCount ?? allDataNodes.length;

  // Calculate node width ONCE based on all data (not filtered)
  // This ensures consistent node sizes regardless of current filter state
  const nodeWidth = useMemo(() => calculateNodeWidth(allDataNodes), [allDataNodes]);

  // When trace/analysis filter is applied, only show relevant nodes
  // This is the key difference from just highlighting - we actually FILTER the graph
  const displayNodes = useMemo(() => {
    if (isTraceFilterApplied && tracedNodeIds.size > 0) {
      return filteredNodes.filter(node => tracedNodeIds.has(node.id));
    }
    if (isAnalysisFilterApplied && analysisFilterNodeIds.size > 0) {
      return filteredNodes.filter(node => analysisFilterNodeIds.has(node.id));
    }
    return filteredNodes;
  }, [filteredNodes, isTraceFilterApplied, tracedNodeIds, isAnalysisFilterApplied, analysisFilterNodeIds]);

  // Convert to ReactFlow format and apply layout
  // Use displayNodes which is filtered when trace is applied
  const { layoutedNodes, layoutedEdges } = useMemo(() => {
    const { nodes, edges } = convertToFlowElements(
      displayNodes,
      availableSchemas,
      {
        selectedNodeId,
        tracedNodeIds,
        tracedEdgeIds,
        traceStartNodeId: traceStartNode?.id,
        isTraceModeActive: isTraceModeActive || isTraceFilterApplied,
        layoutDirection,
        edgeHighlightNodeIds,
        edgeHighlightEdgeIds,
        isEdgeHighlightActive,
        nodeWidth,
        dataModelTypes,
        edgeType,
        themeMode,
        edgeAnimationTrace: initialPreferences?.edgeAnimationTrace ?? true,
        edgeAnimationHighlight: initialPreferences?.edgeAnimationHighlight ?? false,
      }
    );
    const rankSep = initialPreferences?.rankSeparation ?? 180;
    const nodeSep = initialPreferences?.nodeSeparation ?? 80;
    const layouted = getLayoutedElements(nodes, edges, layoutDirection, rankSep, nodeSep);
    return { layoutedNodes: layouted.nodes, layoutedEdges: layouted.edges };
  }, [displayNodes, availableSchemas, selectedNodeId, layoutDirection, tracedNodeIds, tracedEdgeIds, traceStartNode, isTraceModeActive, isTraceFilterApplied, edgeHighlightNodeIds, edgeHighlightEdgeIds, isEdgeHighlightActive, nodeWidth, dataModelTypes, edgeType, themeMode, initialPreferences?.edgeAnimationTrace, initialPreferences?.edgeAnimationHighlight, initialPreferences?.rankSeparation, initialPreferences?.nodeSeparation]);

  const [nodes, setNodes, onNodesChange] = useNodesState(layoutedNodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState(layoutedEdges);

  // Update nodes/edges when layout changes
  useEffect(() => {
    setNodes(layoutedNodes);
    setEdges(layoutedEdges);
  }, [layoutedNodes, layoutedEdges, setNodes, setEdges]);

  // Handle node click - highlight clicked node and its neighbors, dim others
  const handleNodeClick = useCallback(
    (_: React.MouseEvent, node: Node) => {
      setSelectedNodeId(node.id);

      // Find the clicked DataNode and notify parent
      const clickedNode = displayNodes.find((n) => n.id === node.id);
      if (!clickedNode) return;
      if (onNodeClick) onNodeClick(clickedNode);

      // Use graphology for neighbor lookup (more efficient than manual iteration)
      const displayNodeIds = new Set(displayNodes.map((n) => n.id));
      const highlightNodes = new Set<string>([node.id]);
      const highlightEdges = new Set<string>();

      if (lineageGraph.hasNode(node.id)) {
        // Add visible neighbors
        lineageGraph.forEachNeighbor(node.id, (neighborId) => {
          if (displayNodeIds.has(neighborId)) highlightNodes.add(neighborId);
        });
        // Add edges between highlighted nodes
        lineageGraph.forEachEdge(node.id, (_, _attr, source, target) => {
          if (highlightNodes.has(source) && highlightNodes.has(target)) {
            highlightEdges.add(`${source}-${target}`);
          }
        });
      }

      setEdgeHighlightNodeIds(highlightNodes);
      setEdgeHighlightEdgeIds(highlightEdges);

      // Update info bar if it's open (follows clicked node)
      if (infoBarNode) {
        setInfoBarNode({
          nodeId: clickedNode.id,
          nodeName: clickedNode.name,
          schemaName: clickedNode.schema,
          objectType: clickedNode.object_type,
        });
      }
    },
    [displayNodes, onNodeClick, lineageGraph, infoBarNode]
  );

  // Handle node double-click - start trace with direct neighbors (1 level up/down)
  // IMPORTANT: External nodes don't support tracing (no double-click action)
  const handleNodeDoubleClick = useCallback(
    (_: React.MouseEvent, node: Node) => {
      // Find the clicked DataNode
      const clickedNode = displayNodes.find((n) => n.id === node.id);
      if (!clickedNode) return;

      // External nodes don't support double-click trace
      if (clickedNode.is_external) return;

      // Clear any existing highlight and exit analysis
      setEdgeHighlightNodeIds(new Set());
      setEdgeHighlightEdgeIds(new Set());
      clearAnalysis(); // Mutually exclusive with analysis

      // Start trace and immediately apply with configured default levels
      startTraceImmediate(node.id, clickedNode.name, {
        upstreamLevels: initialPreferences?.defaultUpstreamLevels ?? 1,
        downstreamLevels: initialPreferences?.defaultDownstreamLevels ?? 1,
      });
    },
    [displayNodes, startTraceImmediate, initialPreferences?.defaultUpstreamLevels, initialPreferences?.defaultDownstreamLevels]
  );

  // Handle node right-click - show context menu
  // IMPORTANT: External nodes don't support context menu (no DDL, no trace origin)
  const handleNodeContextMenu = useCallback(
    (event: React.MouseEvent, node: Node) => {
      event.preventDefault();
      const dataNode = displayNodes.find((n) => n.id === node.id);
      if (!dataNode) return;

      // External nodes don't support context menu
      if (dataNode.is_external) return;

      // DDL is available for Tables, Views, Stored Procedures, Functions
      const hasDdlType = ['Table', 'View', 'Stored Procedure', 'Function'].includes(dataNode.object_type);

      // Parse object_id from composite id string (format: {source_id}_{object_id})
      const objectId = parseInt(dataNode.id.split('_')[1], 10);

      setContextMenu({
        x: event.clientX,
        y: event.clientY,
        nodeId: node.id,
        objectId,
        nodeName: dataNode.name,
        schemaName: dataNode.schema,
        objectType: dataNode.object_type,
        hasSql: hasDdlType,
      });
    },
    [displayNodes]
  );

  // Handle show SQL - opens DDL viewer panel
  const handleShowSql = useCallback(() => {
    if (contextMenu) {
      setDdlViewerNode({
        id: contextMenu.nodeId,
        objectId: contextMenu.objectId,
        name: contextMenu.nodeName,
        schema: contextMenu.schemaName,
        objectType: contextMenu.objectType,
      });
      setContextMenu(null);
    }
  }, [contextMenu]);

  // Close context menu and reset highlight when clicking on pane (background)
  const handlePaneClick = useCallback(() => {
    setContextMenu(null);
    setEdgeHighlightNodeIds(new Set());
    setEdgeHighlightEdgeIds(new Set());
    setInfoBarNode(null);
  }, []);

  // Handle focus node (from search in ribbon)
  const handleFocusNode = useCallback(
    (nodeId: string) => {
      setSelectedNodeId(nodeId);
      const node = nodes.find((n) => n.id === nodeId);
      if (node && reactFlowInstance) {
        // Center on node with zoom
        reactFlowInstance.setCenter(
          node.position.x + 80, // center of node (nodeWidth/2)
          node.position.y + 30, // center of node (nodeHeight/2)
          { zoom: 1.5, duration: 500 }
        );
      }
    },
    [nodes, reactFlowInstance]
  );

  // Handle fit view
  const handleFitView = useCallback(() => {
    if (reactFlowInstance) {
      reactFlowInstance.fitView({ padding: 0.1, duration: 300 });
    }
  }, [reactFlowInstance]);

  // Center on hub node (most connected) - used by reset filters
  const handleCenterOnHub = useCallback(() => {
    if (!reactFlowInstance || layoutedNodes.length === 0) return;

    // Find hub node using graphology's degree()
    const hubNode = layoutedNodes.reduce((hub, node) => {
      const degree = lineageGraph.hasNode(node.id) ? lineageGraph.degree(node.id) : 0;
      const hubDegree = lineageGraph.hasNode(hub.id) ? lineageGraph.degree(hub.id) : 0;
      return degree > hubDegree ? node : hub;
    }, layoutedNodes[0]);

    // Center on hub node with slight delay to allow layout updates
    setTimeout(() => {
      reactFlowInstance.setCenter(
        hubNode.position.x + 80,
        hubNode.position.y + 30,
        { zoom: 0.75, duration: 300 }
      );
    }, 100);
  }, [reactFlowInstance, layoutedNodes, lineageGraph]);

  // Handle export to image (with settings from dialog)
  const handleExportToImage = useCallback((settings: ExportSettings) => {
    if (nodes.length === 0) return;

    exportGraphToImage({
      reactFlowInstance,
      settings,
      title: 'Data Lineage',
      schemas: availableSchemas,
    });
  }, [nodes.length, reactFlowInstance, availableSchemas]);

  // Memoized minimap node color function to prevent re-renders
  const minimapNodeColor = useCallback((node: Node) => {
    const data = node.data as unknown as DataNode & { schemaColor?: string };
    if (data?.schemaColor) {
      return data.schemaColor;
    }
    switch (data?.object_type) {
      case 'Table': return 'var(--colorPaletteBlueBorder1)';
      case 'View': return 'var(--colorPaletteGreenBorder1)';
      case 'Stored Procedure': return 'var(--colorPaletteMarigoldBorder1)';
      case 'Function': return 'var(--colorPalettePurpleBorder1)';
      default: return 'var(--colorNeutralStroke1)';
    }
  }, []);

  // Use ref to track if we've already sent controls to avoid infinite loops
  const controlsReadyRef = useRef(false);
  const onControlsReadyRef = useRef(onControlsReady);
  onControlsReadyRef.current = onControlsReady;

  // Stable controls object using refs
  const controlsRef = useRef<GraphControls>({
    fitView: () => {},
    focusNode: () => {},
    exportToImage: () => {},
    startAnalysis: () => {},
  });

  // Update control refs when handlers change
  controlsRef.current.fitView = handleFitView;
  controlsRef.current.focusNode = handleFocusNode;
  controlsRef.current.exportToImage = handleExportToImage;
  controlsRef.current.startAnalysis = handleStartAnalysis;

  // Expose controls to parent component - only once
  useEffect(() => {
    if (!controlsReadyRef.current && onControlsReadyRef.current && reactFlowInstance) {
      controlsReadyRef.current = true;
      onControlsReadyRef.current(controlsRef.current);
    }
  }, [reactFlowInstance]); // Only depend on reactFlowInstance being ready

  // Set initial view: zoom to readable level, centered on hub node
  // Focus on most-connected node (hub) instead of geometric center
  // This ensures we land on a real node, not empty space
  const initialViewSet = useRef(false);
  useEffect(() => {
    if (!reactFlowInstance || layoutedNodes.length === 0 || initialViewSet.current) {
      return undefined;
    }

    // Small delay to ensure layout is complete
    const timer = setTimeout(() => {
      initialViewSet.current = true;

      // Find hub node using graphology's degree() - most connected node
      const hubNode = layoutedNodes.reduce((hub, node) => {
        const degree = lineageGraph.hasNode(node.id) ? lineageGraph.degree(node.id) : 0;
        const hubDegree = lineageGraph.hasNode(hub.id) ? lineageGraph.degree(hub.id) : 0;
        return degree > hubDegree ? node : hub;
      }, layoutedNodes[0]);

      // Center on hub node
      reactFlowInstance.setCenter(
        hubNode.position.x + 80,  // +nodeWidth/2
        hubNode.position.y + 30,  // +nodeHeight/2
        { zoom: 0.75, duration: 300 }
      );
    }, 150);

    return () => clearTimeout(timer);
  }, [reactFlowInstance, layoutedNodes]);

  // Auto-fit view when trace filter is applied or reset
  // This ensures the filtered graph is properly centered and visible
  const prevTraceFilterApplied = useRef(isTraceFilterApplied);
  useEffect(() => {
    if (!reactFlowInstance) return undefined;

    // Only trigger on change of isTraceFilterApplied
    if (prevTraceFilterApplied.current !== isTraceFilterApplied) {
      prevTraceFilterApplied.current = isTraceFilterApplied;

      // Delay to allow layout to recalculate
      const timer = setTimeout(() => {
        reactFlowInstance.fitView({ padding: 0.2, duration: 400 });
      }, 200);

      return () => clearTimeout(timer);
    }

    return undefined;
  }, [reactFlowInstance, isTraceFilterApplied]);

  // Auto-fit view when analysis filter is applied or reset
  const prevAnalysisFilterApplied = useRef(isAnalysisFilterApplied);
  useEffect(() => {
    if (!reactFlowInstance) return undefined;

    if (prevAnalysisFilterApplied.current !== isAnalysisFilterApplied) {
      prevAnalysisFilterApplied.current = isAnalysisFilterApplied;

      const timer = setTimeout(() => {
        reactFlowInstance.fitView({ padding: 0.2, duration: 400 });
      }, 200);

      return () => clearTimeout(timer);
    }

    return undefined;
  }, [reactFlowInstance, isAnalysisFilterApplied]);

  // Auto-fit view when focus schema changes (star icon click)
  const prevFocusSchema = useRef(filters.focusSchema);
  useEffect(() => {
    if (!reactFlowInstance) return undefined;

    if (prevFocusSchema.current !== filters.focusSchema) {
      prevFocusSchema.current = filters.focusSchema;

      const timer = setTimeout(() => {
        reactFlowInstance.fitView({ padding: 0.2, duration: 400 });
      }, 200);

      return () => clearTimeout(timer);
    }

    return undefined;
  }, [reactFlowInstance, filters.focusSchema]);

  return (
    <div className="data-lineage-view">
      {/* Demo Mode Banner - shown when using sample data */}
      {isDemo && (
        <MessageBar intent="info" className="demo-mode-banner">
          <MessageBarBody>
            <MessageBarTitle>Demo Mode</MessageBarTitle>
            <Text size={200}>
              Using sample data — no database connection required. Configure a GraphQL endpoint in Settings to connect to live data.
            </Text>
          </MessageBarBody>
        </MessageBar>
      )}

      {/* Filter Toolbar - stays inside view to avoid re-render issues */}
      <LineageToolbar
        filters={filters}
        totalNodes={totalNodes}
        onFocusNode={handleFocusNode}
        onCenterOnHub={handleCenterOnHub}
        trace={trace}
        excludedCount={excludedCount}
        dataModelTypes={dataModelTypes}
      />

      {/* Trace Controls - shown when trace mode is active but filter not yet applied */}
      {isTraceModeActive && traceStartNode && !isTraceFilterApplied && (
        <TraceControls
          startNodeName={traceStartNode.name}
          onApply={applyTrace}
          onClose={exitTraceMode}
          initialUpstream={initialPreferences?.defaultUpstreamLevels ?? 1}
          initialDownstream={initialPreferences?.defaultDownstreamLevels ?? 1}
          hideCoWriters={hideCoWriters}
          onHideCoWritersChange={setHideCoWriters}
        />
      )}

      {/* Trace Active Banner - shown when trace filter IS applied (nodes are filtered) */}
      {isTraceFilterApplied && traceStartNode && (
        <TraceActiveBanner
          startNodeName={traceStartNode.name}
          tracedCount={displayNodes.length}
          totalCount={filteredNodes.length}
          onExit={exitTraceMode}
        />
      )}

      {/* Path Finder Bar - shown when in path finding mode */}
      {isPathFindingMode && pathSourceNode && (
        <PathFinderBar
          sourceNodeName={pathSourceNode.name}
          allNodes={displayNodes}
          onFindPath={applyPath}
          onClose={cancelPathFinding}
        />
      )}

      {/* Analysis Active Banner - shown when analysis results filter the graph */}
      {analysisMode && isAnalysisFilterApplied && (
        <AnalysisActiveBanner
          analysisType={ANALYSIS_TITLES[analysisMode.type]}
          groupLabel={analysisMode.activeGroupId
            ? analysisMode.result.groups.find(g => g.id === analysisMode.activeGroupId)?.label ?? null
            : null}
          filteredCount={displayNodes.length}
          totalCount={filteredNodes.length}
          onExit={handleCloseAnalysis}
        />
      )}

      {/* Graph + Analysis sidebar wrapper (flex row) */}
      <div className="data-lineage-view__graph-wrapper">
        {/* Graph container */}
        <div className={`data-lineage-view__graph-container data-lineage-view__graph-container--full`}>
          <ErrorBoundary fallbackMessage="Graph visualization failed to load. Please refresh.">
          <ReactFlow
            nodes={nodes}
            edges={edges}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            onNodeClick={handleNodeClick}
            onNodeDoubleClick={handleNodeDoubleClick}
            onNodeContextMenu={handleNodeContextMenu}
            onPaneClick={handlePaneClick}
            zoomOnDoubleClick={false}
            nodeTypes={nodeTypes}
            proOptions={{ hideAttribution: true }}
            minZoom={0.2}
            maxZoom={2.5}
            defaultViewport={{ x: 0, y: 0, zoom: 0.75 }}
            panOnScroll
            zoomOnScroll={false}
            preventScrolling
            onlyRenderVisibleElements
          >
            {showControls && <Controls />}
            {showMinimap && (
              <MiniMap
                pannable
                zoomable
                nodeColor={minimapNodeColor}
                maskStrokeColor="#0078d4"
                maskStrokeWidth={2}
              />
            )}

            {/* Legend overlay */}
            <LineageLegend
              schemas={availableSchemas}
              selectedSchemas={filterConfig.selectedSchemas}
            />
          </ReactFlow>
          </ErrorBoundary>

          {/* Loading Overlay - centered spinner for refresh/loading states */}
          {isRefreshing && (
            <div className="data-lineage-view__loading-overlay">
              <Spinner size="large" label="Refreshing data..." aria-label="Refreshing data" />
            </div>
          )}

          {/* Context Menu - rendered outside ReactFlow for proper positioning */}
          {contextMenu && (
            <NodeContextMenu
              x={contextMenu.x}
              y={contextMenu.y}
              nodeId={contextMenu.nodeId}
              nodeName={contextMenu.nodeName}
              schemaName={contextMenu.schemaName}
              hasSql={contextMenu.hasSql}
              isTraceModeActive={isTraceModeActive || isTraceFilterApplied}
              lineageGraph={lineageGraph}
              onStartTrace={() => {
                clearAnalysis(); // Mutually exclusive with analysis
                startTrace(contextMenu.nodeId, `${contextMenu.schemaName}.${contextMenu.nodeName}`);
                setContextMenu(null);
              }}
              onStartPathFinding={() => {
                clearAnalysis();
                startPathFinding(contextMenu.nodeId, `${contextMenu.schemaName}.${contextMenu.nodeName}`);
                setContextMenu(null);
              }}
              onShowSql={handleShowSql}
              onShowDetails={() => {
                setInfoBarNode({
                  nodeId: contextMenu.nodeId,
                  nodeName: contextMenu.nodeName,
                  schemaName: contextMenu.schemaName,
                  objectType: contextMenu.objectType,
                });
                setContextMenu(null);
              }}
              onClose={() => setContextMenu(null)}
            />
          )}

          {/* Node Info Bar - footer showing node details */}
          {infoBarNode && (
            <NodeInfoBar
              nodeId={infoBarNode.nodeId}
              nodeName={infoBarNode.nodeName}
              schemaName={infoBarNode.schemaName}
              objectType={infoBarNode.objectType}
              lineageGraph={lineageGraph}
              allNodes={displayNodes}
              onClose={() => setInfoBarNode(null)}
            />
          )}

          {/* DDL Viewer Panel - slides in from the right */}
          <DDLViewerPanel
            node={ddlViewerNode}
            isOpen={ddlViewerNode !== null}
            onClose={() => setDdlViewerNode(null)}
            service={service || null}
            sourceId={sourceId}
            isDemo={isDemo}
          />
        </div>

        {/* Analysis Sidebar - outside ReactFlow as proper side panel */}
        {analysisMode && (
          <AnalysisSidebar
            analysisMode={analysisMode}
            onSelectGroup={handleSelectAnalysisGroup}
            onShowAll={handleShowAllAnalysis}
            onClose={handleCloseAnalysis}
          />
        )}
      </div>
    </div>
  );
}

// Outer component that provides ReactFlowProvider
export function DataLineageItemDefaultView(props: DataLineageItemDefaultViewProps) {
  return (
    <ReactFlowProvider>
      <DataLineageGraphInner {...props} />
    </ReactFlowProvider>
  );
}
