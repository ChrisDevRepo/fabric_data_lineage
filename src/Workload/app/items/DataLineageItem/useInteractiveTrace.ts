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
import { TraceConfig } from './types';

export interface UseInteractiveTraceResult {
  // Trace state
  isTraceModeActive: boolean;
  isTraceFilterApplied: boolean; // True when trace results should filter the graph
  traceConfig: TraceConfig | null;
  tracedNodeIds: Set<string>;
  tracedEdgeIds: Set<string>;
  hideCoWriters: boolean;

  // Actions
  startTrace: (nodeId: string, nodeName: string) => void;
  startTraceImmediate: (nodeId: string, nodeName: string, config: Omit<TraceConfig, 'startNodeId'>) => void;
  applyTrace: (config: Omit<TraceConfig, 'startNodeId'>) => void;
  resetTrace: () => void;
  exitTraceMode: () => void;
  setHideCoWriters: (value: boolean) => void;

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
 * Find all paths between two nodes (for path mode)
 * Uses BFS in both directions to find all connecting paths
 */
function findAllPathsBetweenNodes(
  startNodeId: string,
  endNodeId: string,
  lineageGraph: Graph
): Set<string> {
  const nodesInPath = new Set<string>();

  // Try finding paths in downstream direction (start -> end)
  const downstreamPaths = findDirectionalPaths(startNodeId, endNodeId, lineageGraph, 'downstream');
  downstreamPaths.forEach(path => path.forEach(id => nodesInPath.add(id)));

  // Try finding paths in upstream direction (end -> start)
  const upstreamPaths = findDirectionalPaths(endNodeId, startNodeId, lineageGraph, 'upstream');
  upstreamPaths.forEach(path => path.forEach(id => nodesInPath.add(id)));

  return nodesInPath;
}

/**
 * Find paths in a single direction using BFS
 */
function findDirectionalPaths(
  fromNodeId: string,
  toNodeId: string,
  lineageGraph: Graph,
  direction: 'downstream' | 'upstream'
): string[][] {
  const allPaths: string[][] = [];
  const queue: { id: string; path: string[] }[] = [{ id: fromNodeId, path: [fromNodeId] }];
  const visited = new Map<string, number>();

  while (queue.length > 0) {
    const current = queue.shift()!;
    const { id: currentId, path } = current;

    if (currentId === toNodeId) {
      allPaths.push(path);
      continue;
    }

    // Limit visits per node to handle cycles
    const visitCount = visited.get(currentId) || 0;
    if (visitCount > 3) continue;
    visited.set(currentId, visitCount + 1);

    // Get neighbors based on direction
    const getNeighbors = direction === 'downstream'
      ? (cb: (neighbor: string) => void) => lineageGraph.forEachOutNeighbor(currentId, cb)
      : (cb: (neighbor: string) => void) => lineageGraph.forEachInNeighbor(currentId, cb);

    getNeighbors((neighborId) => {
      if (path.includes(neighborId)) return; // Skip cycles in current path
      queue.push({ id: neighborId, path: [...path, neighborId] });
    });
  }

  return allPaths;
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

/**
 * Remove co-writers from trace results.
 * A co-writer is a node that writes to a table the origin also writes to,
 * but does NOT read from that table. These are siblings, not upstream.
 */
function filterCoWriters(
  graph: Graph,
  originId: string,
  nodeIds: Set<string>,
  edgeIds: Set<string>
): { nodeIds: Set<string>; edgeIds: Set<string> } {
  // 1. Find tables/views the origin writes to (outbound edges to Table/View nodes)
  const writeTargets = new Set<string>();
  graph.forEachOutNeighbor(originId, (target) => {
    const targetType = graph.getNodeAttribute(target, 'object_type');
    if (targetType === 'Table' || targetType === 'View') {
      writeTargets.add(target);
    }
  });
  if (writeTargets.size === 0) return { nodeIds, edgeIds };

  // 2. Identify co-writers: write to same table but that table doesn't feed back to them
  const excluded = new Set<string>();
  for (const nid of nodeIds) {
    if (nid === originId) continue;
    for (const table of writeTargets) {
      if (graph.hasEdge(nid, table) && !graph.hasEdge(table, nid)) {
        excluded.add(nid);
        break;
      }
    }
  }
  if (excluded.size === 0) return { nodeIds, edgeIds };

  // 3. Remove excluded nodes and rebuild edge set
  const filteredNodes = new Set<string>();
  for (const nid of nodeIds) {
    if (!excluded.has(nid)) filteredNodes.add(nid);
  }
  const filteredEdges = new Set<string>();
  for (const eid of edgeIds) {
    const [src, tgt] = eid.split('-');
    if (filteredNodes.has(src) && filteredNodes.has(tgt)) filteredEdges.add(eid);
  }
  return { nodeIds: filteredNodes, edgeIds: filteredEdges };
}

export function useInteractiveTrace(lineageGraph: Graph): UseInteractiveTraceResult {
  const [isTraceModeActive, setIsTraceModeActive] = useState(false);
  const [isTraceFilterApplied, setIsTraceFilterApplied] = useState(false);
  const [traceConfig, setTraceConfig] = useState<TraceConfig | null>(null);
  const [traceStartNode, setTraceStartNode] = useState<{ id: string; name: string } | null>(null);
  const [hideCoWriters, setHideCoWriters] = useState(false);

  // Path finding state
  const [isPathFindingMode, setIsPathFindingMode] = useState(false);
  const [pathSourceNode, setPathSourceNode] = useState<{ id: string; name: string } | null>(null);

  // Calculate traced nodes based on config using graphology-traversal
  const tracedNodeIds = useMemo(() => {
    if (!traceConfig?.startNodeId || !lineageGraph.hasNode(traceConfig.startNodeId)) {
      return new Set<string>();
    }

    const { startNodeId, endNodeId, upstreamLevels, downstreamLevels } = traceConfig;

    // Path mode: find all paths between start and end
    if (endNodeId && lineageGraph.hasNode(endNodeId)) {
      return findAllPathsBetweenNodes(startNodeId, endNodeId, lineageGraph);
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
  const rawTracedEdgeIds = useMemo(
    () => getTracedEdgeIds(tracedNodeIds, lineageGraph),
    [tracedNodeIds, lineageGraph]
  );

  // Apply co-writer filter as post-processing step
  const { nodeIds: finalTracedNodeIds, edgeIds: tracedEdgeIds } = useMemo(() => {
    if (!hideCoWriters || !traceConfig?.startNodeId) {
      return { nodeIds: tracedNodeIds, edgeIds: rawTracedEdgeIds };
    }
    return filterCoWriters(lineageGraph, traceConfig.startNodeId, tracedNodeIds, rawTracedEdgeIds);
  }, [hideCoWriters, traceConfig, tracedNodeIds, rawTracedEdgeIds, lineageGraph]);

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
    const pathNodes = findAllPathsBetweenNodes(pathSourceNode.id, targetNodeId, lineageGraph);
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
    tracedNodeIds: finalTracedNodeIds,
    tracedEdgeIds,
    hideCoWriters,
    startTrace,
    startTraceImmediate,
    applyTrace,
    resetTrace,
    exitTraceMode,
    setHideCoWriters,
    isPathFindingMode,
    pathSourceNode,
    startPathFinding,
    applyPath,
    cancelPathFinding,
    traceStartNode,
  };
}
