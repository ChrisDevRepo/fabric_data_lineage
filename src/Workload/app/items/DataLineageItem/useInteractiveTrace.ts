/**
 * useInteractiveTrace Hook
 * Manages trace mode for upstream/downstream lineage exploration
 *
 * Features:
 * - startTrace: Open trace mode with TraceControls panel (right-click menu)
 * - startTraceImmediate: Quick trace with preset config (double-click shortcut)
 * - BFS traversal using graphology-traversal for efficient graph operations
 */

import { useState, useCallback, useMemo } from 'react';
import Graph from 'graphology';
import { bfsFromNode } from 'graphology-traversal';
import { bidirectional } from 'graphology-shortest-path';
import { TraceConfig } from './types';

export interface UseInteractiveTraceResult {
  // Trace state
  isTraceModeActive: boolean;
  isTraceFilterApplied: boolean; // True when trace results should filter the graph
  traceConfig: TraceConfig | null;
  tracedNodeIds: Set<string>;
  tracedEdgeIds: Set<string>;

  // Actions
  startTrace: (nodeId: string, nodeName: string) => void;
  startTraceImmediate: (nodeId: string, nodeName: string, config: Omit<TraceConfig, 'startNodeId'>) => void;
  applyTrace: (config: Omit<TraceConfig, 'startNodeId'>) => void;
  resetTrace: () => void;
  exitTraceMode: () => void;

  // Path finding
  isPathFindingMode: boolean;
  pathSourceNode: { id: string; name: string } | null;
  startPathFinding: (nodeId: string, nodeName: string) => void;
  applyPath: (targetNodeId: string) => boolean;
  cancelPathFinding: () => void;

  // For UI display
  traceStartNode: { id: string; name: string } | null;
}

/**
 * Find the shortest path between two nodes (for path mode).
 * Tries start→end first (downstream), then end→start (upstream/reverse).
 * Uses graphology-shortest-path bidirectional BFS for O(V+E) performance.
 */
function findShortestPath(
  startNodeId: string,
  endNodeId: string,
  lineageGraph: Graph
): Set<string> {
  // Try downstream: start → end
  let path = bidirectional(lineageGraph, startNodeId, endNodeId);
  if (!path) {
    // Try reverse: end → start
    path = bidirectional(lineageGraph, endNodeId, startNodeId);
  }
  if (!path) return new Set<string>();
  return new Set(path);
}

/**
 * Get edge IDs for traced nodes
 */
function getTracedEdgeIds(
  tracedNodeIds: Set<string>,
  lineageGraph: Graph
): Set<string> {
  const edgeIds = new Set<string>();

  tracedNodeIds.forEach(nodeId => {
    if (!lineageGraph.hasNode(nodeId)) return;

    lineageGraph.forEachOutNeighbor(nodeId, (targetId) => {
      if (tracedNodeIds.has(targetId)) {
        edgeIds.add(`${nodeId}-${targetId}`);
      }
    });
  });

  return edgeIds;
}

export function useInteractiveTrace(lineageGraph: Graph): UseInteractiveTraceResult {
  const [isTraceModeActive, setIsTraceModeActive] = useState(false);
  const [isTraceFilterApplied, setIsTraceFilterApplied] = useState(false);
  const [traceConfig, setTraceConfig] = useState<TraceConfig | null>(null);
  const [traceStartNode, setTraceStartNode] = useState<{ id: string; name: string } | null>(null);

  // Path finding state
  const [isPathFindingMode, setIsPathFindingMode] = useState(false);
  const [pathSourceNode, setPathSourceNode] = useState<{ id: string; name: string } | null>(null);

  // Calculate traced nodes based on config using graphology-traversal
  const tracedNodeIds = useMemo(() => {
    if (!traceConfig?.startNodeId || !lineageGraph.hasNode(traceConfig.startNodeId)) {
      return new Set<string>();
    }

    const { startNodeId, endNodeId, upstreamLevels, downstreamLevels } = traceConfig;

    // Path mode: find shortest path between start and end
    if (endNodeId && lineageGraph.hasNode(endNodeId)) {
      return findShortestPath(startNodeId, endNodeId, lineageGraph);
    }

    // Level mode: traverse N levels upstream and downstream using graphology-traversal
    const visibleIds = new Set<string>();

    // Traverse upstream (inbound edges)
    if (upstreamLevels > 0) {
      bfsFromNode(lineageGraph, startNodeId, (nodeId, _attr, depth) => {
        visibleIds.add(nodeId);
        // Stop exploring neighbors if we've reached max depth
        if (depth >= upstreamLevels) return true;
        return false;
      }, { mode: 'inbound' });
    } else {
      visibleIds.add(startNodeId);
    }

    // Traverse downstream (outbound edges)
    if (downstreamLevels > 0) {
      bfsFromNode(lineageGraph, startNodeId, (nodeId, _attr, depth) => {
        visibleIds.add(nodeId);
        if (depth >= downstreamLevels) return true;
        return false;
      }, { mode: 'outbound' });
    }

    return visibleIds;
  }, [traceConfig, lineageGraph]);

  // Calculate traced edge IDs
  const tracedEdgeIds = useMemo(
    () => getTracedEdgeIds(tracedNodeIds, lineageGraph),
    [tracedNodeIds, lineageGraph]
  );

  // Start trace mode from a node - shows config panel first
  const startTrace = useCallback((nodeId: string, nodeName: string) => {
    setIsTraceModeActive(true);
    setTraceStartNode({ id: nodeId, name: nodeName });
    setTraceConfig(null);
  }, []);

  // Start trace and immediately apply config (for double-click quick trace)
  const startTraceImmediate = useCallback((
    nodeId: string,
    nodeName: string,
    config: Omit<TraceConfig, 'startNodeId'>
  ) => {
    setIsTraceModeActive(true);
    setTraceStartNode({ id: nodeId, name: nodeName });
    setTraceConfig({
      ...config,
      startNodeId: nodeId,
    });
    setIsTraceFilterApplied(true);
  }, []);

  // Apply trace with new configuration
  const applyTrace = useCallback((config: Omit<TraceConfig, 'startNodeId'>) => {
    if (!traceStartNode) return;

    setTraceConfig({
      ...config,
      startNodeId: traceStartNode.id,
    });
    setIsTraceFilterApplied(true);
  }, [traceStartNode]);

  // Reset trace (clear filter and allow new trace selection)
  const resetTrace = useCallback(() => {
    setTraceConfig(null);
    setTraceStartNode(null);
    setIsTraceFilterApplied(false);
  }, []);

  // Exit trace mode completely
  const exitTraceMode = useCallback(() => {
    setIsTraceModeActive(false);
    setTraceConfig(null);
    setTraceStartNode(null);
    setIsTraceFilterApplied(false);
    setIsPathFindingMode(false);
    setPathSourceNode(null);
  }, []);

  // Start path finding mode from a node
  const startPathFinding = useCallback((nodeId: string, nodeName: string) => {
    // Exit any existing trace
    setIsTraceModeActive(false);
    setTraceConfig(null);
    setTraceStartNode(null);
    setIsTraceFilterApplied(false);

    // Enter path finding mode
    setIsPathFindingMode(true);
    setPathSourceNode({ id: nodeId, name: nodeName });
  }, []);

  // Apply path finding — uses existing findAllPathsBetweenNodes via traceConfig.endNodeId
  const applyPath = useCallback((targetNodeId: string): boolean => {
    if (!pathSourceNode) return false;
    if (!lineageGraph.hasNode(pathSourceNode.id) || !lineageGraph.hasNode(targetNodeId)) return false;

    // Check if a path exists by running the path finder
    const pathNodes = findShortestPath(pathSourceNode.id, targetNodeId, lineageGraph);
    if (pathNodes.size === 0) return false;

    // Use trace infrastructure to display the path
    setTraceStartNode(pathSourceNode);
    setTraceConfig({
      startNodeId: pathSourceNode.id,
      endNodeId: targetNodeId,
      upstreamLevels: 99,
      downstreamLevels: 99,
    });
    setIsTraceModeActive(true);
    setIsTraceFilterApplied(true);
    setIsPathFindingMode(false);

    return true;
  }, [pathSourceNode, lineageGraph]);

  // Cancel path finding mode
  const cancelPathFinding = useCallback(() => {
    setIsPathFindingMode(false);
    setPathSourceNode(null);
  }, []);

  return {
    isTraceModeActive,
    isTraceFilterApplied,
    traceConfig,
    tracedNodeIds,
    tracedEdgeIds,
    startTrace,
    startTraceImmediate,
    applyTrace,
    resetTrace,
    exitTraceMode,
    isPathFindingMode,
    pathSourceNode,
    startPathFinding,
    applyPath,
    cancelPathFinding,
    traceStartNode,
  };
}
