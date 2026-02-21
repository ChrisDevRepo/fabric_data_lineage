/**
 * Autocomplete utilities for node search
 * Provides type-safe filtering with starts-with priority sorting
 */
import type { ObjectType } from './types';

export interface AutocompleteNode {
  id: string;
  name: string;
  schema: string;
  type: ObjectType;
}

/**
 * Filter and sort nodes for autocomplete suggestions.
 * - Minimum 2 characters required
 * - Matches anywhere in node name (case-insensitive)
 * - Nodes whose name starts with the term sort first
 * - Limited to `limit` results (default 10)
 */
export function filterSuggestions(
  nodes: AutocompleteNode[],
  term: string,
  limit: number = 10
): AutocompleteNode[] {
  if (term.length < 2) return [];
  const lower = term.toLowerCase();
  return nodes
    .filter(n => n.name.toLowerCase().includes(lower))
    .sort((a, b) => {
      const aStarts = a.name.toLowerCase().startsWith(lower);
      const bStarts = b.name.toLowerCase().startsWith(lower);
      if (aStarts && !bStarts) return -1;
      if (!aStarts && bStarts) return 1;
      return a.name.localeCompare(b.name);
    })
    .slice(0, limit);
}
