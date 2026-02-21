/**
 * Graph Analysis Engine
 *
 * Structural analysis of the lineage graph using graphology.
 * Ported from vscode_data_lineage v0.9.0 (pure graphology, no UI deps).
 *
 * Analysis types:
 * - Islands: Small disconnected components
 * - Hubs: High-degree nodes (many connections)
 * - Orphans: Isolated nodes (zero connections)
 * - Longest Path: Deepest dependency chains
 * - Cycles: Circular dependencies (SCCs)
 */

import Graph from 'graphology';
import { connectedComponents, stronglyConnectedComponents } from 'graphology-components';

// ─── Types ───────────────────────────────────────────────────────────────────

export type AnalysisType = 'islands' | 'hubs' | 'orphans' | 'longest-path' | 'cycles';

export interface AnalysisGroup {
  id: string;
  label: string;
  nodeIds: string[];
  meta?: Record<string, string | number>;
}

export interface AnalysisResult {
  type: AnalysisType;
  groups: AnalysisGroup[];
  summary: string;
}

export interface AnalysisConfig {
  hubMinDegree: number;
  islandMaxSize: number;
  longestPathMinNodes: number;
}

export interface AnalysisMode {
  type: AnalysisType;
  result: AnalysisResult;
  activeGroupId: string | null;
}

export const DEFAULT_ANALYSIS_CONFIG: AnalysisConfig = {
  hubMinDegree: 8,
  islandMaxSize: 2,
  longestPathMinNodes: 5,
};

// ─── Islands (Connected Components) ─────────────────────────────────────────

export function analyzeIslands(graph: Graph, maxSize: number): AnalysisResult {
  if (graph.order === 0) {
    return { type: 'islands', groups: [], summary: 'No nodes in graph' };
  }

  let components = connectedComponents(graph);

  // Sort by size ascending (smallest islands first)
  components.sort((a, b) => a.length - b.length);

  // Islands need 2+ nodes (single isolated nodes → Orphan analysis); filter by maxSize
  components = components.filter(c => c.length >= 2 && c.length <= maxSize);

  const groups: AnalysisGroup[] = components.map((nodeIds, i) => {
    const schemas = new Set<string>();
    for (const id of nodeIds) {
      schemas.add(graph.getNodeAttribute(id, 'schema'));
    }
    return {
      id: `island-${i}`,
      label: `Island ${i + 1}`,
      nodeIds,
      meta: {
        nodes: nodeIds.length,
        schemas: [...schemas].join(', '),
      },
    };
  });

  return {
    type: 'islands',
    groups,
    summary: `${groups.length} island${groups.length !== 1 ? 's' : ''} (max ${maxSize} nodes)`,
  };
}

// ─── Hubs (High-Degree Nodes) ───────────────────────────────────────────────

export function analyzeHubs(graph: Graph, minDegree: number): AnalysisResult {
  if (graph.order === 0) {
    return { type: 'hubs', groups: [], summary: 'No nodes in graph' };
  }

  const nodesByDegree: Array<{ id: string; degree: number; inDegree: number; outDegree: number }> = [];
  graph.forEachNode((id) => {
    const degree = graph.degree(id);
    if (degree >= minDegree) {
      nodesByDegree.push({
        id,
        degree,
        inDegree: graph.inDegree(id),
        outDegree: graph.outDegree(id),
      });
    }
  });

  // Sort by degree descending
  nodesByDegree.sort((a, b) => b.degree - a.degree);

  const groups: AnalysisGroup[] = nodesByDegree.map((hub) => {
    const schema = graph.getNodeAttribute(hub.id, 'schema');
    const name = graph.getNodeAttribute(hub.id, 'name');
    const objType = graph.getNodeAttribute(hub.id, 'object_type');
    return {
      id: `hub-${hub.id}`,
      label: `[${schema}].${name}`,
      nodeIds: [hub.id],
      meta: {
        type: objType,
        degree: hub.degree,
        inDegree: hub.inDegree,
        outDegree: hub.outDegree,
      },
    };
  });

  return {
    type: 'hubs',
    groups,
    summary: `${groups.length} hub${groups.length !== 1 ? 's' : ''} with ${minDegree}+ connections`,
  };
}

// ─── Orphans (Isolated Nodes with degree 0) ─────────────────────────────────

export function analyzeOrphans(graph: Graph): AnalysisResult {
  if (graph.order === 0) {
    return { type: 'orphans', groups: [], summary: 'No nodes in graph' };
  }

  const orphanIds: string[] = [];
  graph.forEachNode((id) => {
    if (graph.degree(id) === 0) {
      orphanIds.push(id);
    }
  });

  // Group orphans by schema + object_type
  const buckets = new Map<string, string[]>();
  for (const id of orphanIds) {
    const schema = graph.getNodeAttribute(id, 'schema');
    const objType = graph.getNodeAttribute(id, 'object_type');
    const key = `${schema}/${objType}`;
    const arr = buckets.get(key) || [];
    arr.push(id);
    buckets.set(key, arr);
  }

  // Sort buckets by size descending
  const sortedKeys = [...buckets.keys()].sort(
    (a, b) => (buckets.get(b)?.length || 0) - (buckets.get(a)?.length || 0)
  );

  const groups: AnalysisGroup[] = sortedKeys.map((key) => {
    const nodeIds = buckets.get(key)!;
    const [schema, objType] = key.split('/');
    return {
      id: `orphan-${key}`,
      label: `[${schema}] ${objType}s`,
      nodeIds,
      meta: {
        schema,
        type: objType,
        count: nodeIds.length,
      },
    };
  });

  return {
    type: 'orphans',
    groups,
    summary: `${orphanIds.length} orphan node${orphanIds.length !== 1 ? 's' : ''} in ${groups.length} group${groups.length !== 1 ? 's' : ''}`,
  };
}

// ─── Longest Path (Deepest Dependency Chain) ────────────────────────────────

export function analyzeLongestPath(graph: Graph, minNodes: number = 5, maxChains: number = 250): AnalysisResult {
  if (graph.order === 0) {
    return { type: 'longest-path', groups: [], summary: 'No nodes in graph' };
  }

  // Iterative DFS + memoization: compute longest downstream depth for each node
  // Uses explicit stack to avoid stack overflow on deep graphs
  const depth = new Map<string, number>();
  const successor = new Map<string, string>();

  const MAX_DEPTH = 500;

  graph.forEachNode((startId) => {
    if (depth.has(startId)) return;

    const stack: { id: string; phase: 'enter' | 'exit' }[] = [{ id: startId, phase: 'enter' }];
    const visiting = new Set<string>();

    while (stack.length > 0) {
      const frame = stack[stack.length - 1];

      if (frame.phase === 'enter') {
        if (depth.has(frame.id) || visiting.has(frame.id)) {
          stack.pop();
          continue;
        }
        visiting.add(frame.id);
        frame.phase = 'exit';

        // Push unvisited children (reverse order so first child is processed first)
        const children: string[] = [];
        graph.forEachOutNeighbor(frame.id, (neighbor) => {
          if (!depth.has(neighbor) && !visiting.has(neighbor)) {
            children.push(neighbor);
          }
        });
        for (let i = children.length - 1; i >= 0; i--) {
          if (stack.length < MAX_DEPTH) {
            stack.push({ id: children[i], phase: 'enter' });
          }
        }
      } else {
        // Exit phase: all children processed, compute depth
        stack.pop();
        visiting.delete(frame.id);

        let maxDown = 0;
        let bestNext: string | null = null;
        graph.forEachOutNeighbor(frame.id, (neighbor) => {
          const d = (depth.get(neighbor) ?? 0) + 1;
          if (d > maxDown) {
            maxDown = d;
            bestNext = neighbor;
          }
        });

        depth.set(frame.id, maxDown);
        if (bestNext) successor.set(frame.id, bestNext);
      }
    }
  });

  // Collect root nodes and reconstruct chains from those with deepest paths
  const roots: Array<{ id: string; depth: number }> = [];
  graph.forEachNode((id) => {
    const d = depth.get(id) || 0;
    if (d > 0 && graph.inDegree(id) === 0) {
      roots.push({ id, depth: d });
    }
  });

  // If no true roots (cycles everywhere), fall back to nodes with highest depth
  if (roots.length === 0) {
    graph.forEachNode((id) => {
      const d = depth.get(id) || 0;
      if (d > 0) roots.push({ id, depth: d });
    });
  }

  roots.sort((a, b) => b.depth - a.depth);

  // Reconstruct chains, deduplicate by end-node
  const chains: Array<{ nodeIds: string[]; length: number }> = [];
  const seenEndpoints = new Set<string>();

  for (const root of roots) {
    const chain: string[] = [root.id];
    let cur = root.id;
    const visited = new Set<string>([cur]);
    while (successor.has(cur)) {
      cur = successor.get(cur)!;
      if (visited.has(cur)) break; // cycle in successor chain
      visited.add(cur);
      chain.push(cur);
    }

    const endNode = chain[chain.length - 1];
    if (seenEndpoints.has(endNode)) continue;
    seenEndpoints.add(endNode);

    if (chain.length < minNodes) continue; // skip short chains
    chains.push({ nodeIds: chain, length: chain.length - 1 });
    if (chains.length >= maxChains) break;
  }

  const groups: AnalysisGroup[] = chains.map((chain, i) => {
    const startId = chain.nodeIds[0];
    const endId = chain.nodeIds[chain.nodeIds.length - 1];
    const startName = graph.getNodeAttribute(startId, 'name');
    const endName = graph.getNodeAttribute(endId, 'name');
    return {
      id: `chain-${i}`,
      label: `Chain ${i + 1} (${chain.length} steps)`,
      nodeIds: chain.nodeIds,
      meta: { depth: chain.length, from: startName, to: endName },
    };
  });

  const maxDepth = chains.length > 0 ? chains[0].length : 0;
  return {
    type: 'longest-path',
    groups,
    summary: maxDepth > 0
      ? `Deepest chain: ${maxDepth} step${maxDepth !== 1 ? 's' : ''} (${chains.length} chain${chains.length !== 1 ? 's' : ''})`
      : 'No dependency chains found',
  };
}

// ─── Cycles (Circular Dependencies via SCCs) ─────────────────────────────────

export function analyzeCycles(graph: Graph): AnalysisResult {
  if (graph.order === 0) {
    return { type: 'cycles', groups: [], summary: 'No nodes in graph' };
  }

  // Each SCC of size >= 2 is a distinct cycle group
  const sccs = stronglyConnectedComponents(graph);
  const cycleComponents = sccs.filter(scc => scc.length >= 2);

  // Sort by size descending (largest cycles first)
  cycleComponents.sort((a, b) => b.length - a.length);

  const groups: AnalysisGroup[] = cycleComponents.map((nodeIds, i) => {
    const schemas = new Set<string>();
    for (const id of nodeIds) {
      schemas.add(graph.getNodeAttribute(id, 'schema'));
    }
    return {
      id: `cycle-${i}`,
      label: nodeIds.length === 2
        ? `Bidirectional: ${graph.getNodeAttribute(nodeIds[0], 'name')} \u2194 ${graph.getNodeAttribute(nodeIds[1], 'name')}`
        : `Cycle (${nodeIds.length} nodes)`,
      nodeIds,
      meta: { count: nodeIds.length, schemas: [...schemas].join(', ') },
    };
  });

  const totalNodes = cycleComponents.reduce((sum, scc) => sum + scc.length, 0);
  return {
    type: 'cycles',
    groups,
    summary: totalNodes === 0
      ? 'No cycles detected \u2014 graph is a DAG'
      : `${groups.length} cycle${groups.length !== 1 ? 's' : ''} (${totalNodes} nodes)`,
  };
}

// ─── Dispatch ───────────────────────────────────────────────────────────────

export function runAnalysis(graph: Graph, type: AnalysisType, config: AnalysisConfig): AnalysisResult {
  switch (type) {
    case 'islands': return analyzeIslands(graph, config.islandMaxSize);
    case 'hubs': return analyzeHubs(graph, config.hubMinDegree);
    case 'orphans': return analyzeOrphans(graph);
    case 'longest-path': return analyzeLongestPath(graph, config.longestPathMinNodes);
    case 'cycles': return analyzeCycles(graph);
  }
}
