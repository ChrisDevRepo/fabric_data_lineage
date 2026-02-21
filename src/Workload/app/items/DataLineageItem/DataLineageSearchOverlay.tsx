/**
 * DataLineageSearchOverlay Component
 *
 * Full-screen DDL search overlay with resizable split panels.
 * Top panel: Search results list
 * Bottom panel: Monaco editor with selected DDL
 *
 * Rendered as a simple overlay controlled by isOpen prop.
 * No Fabric panel API, no routing, no URL changes.
 * Same pattern as DDLViewerPanel - just React state.
 */

import React, { useState, useCallback, useRef, useEffect } from 'react';
import {
  Button,
  Badge,
  Input,
  Text,
  Tooltip,
  Popover,
  PopoverTrigger,
  PopoverSurface,
  Checkbox,
  tokens,
} from '@fluentui/react-components';
import {
  Search24Regular,
  Dismiss24Regular,
  ArrowLeft24Regular,
  Database24Regular,
  Code24Regular,
  ChevronDown16Regular,
} from '@fluentui/react-icons';
import { SearchResult, LineageService } from './LineageService';
import { ExternalRefType } from './types';
import { SearchResultsList } from './SearchResultsList';
import { DDLViewer } from './DDLViewer';
import {
  DETAIL_SEARCH_HEIGHT_DEFAULT_PCT,
  DETAIL_SEARCH_HEIGHT_MIN_PCT,
  DETAIL_SEARCH_HEIGHT_MAX_PCT,
} from './monacoConfig';
import './DataLineageItem.scss';

export interface SearchOverlayFilters {
  schemas: string[];
  selectedSchemas: string[];
  selectedTypes: string[];
  availableExternalTypes: ExternalRefType[];
  selectedExternalTypes: ExternalRefType[];
  availableDataModelTypes: string[];
  selectedDataModelTypes: string[];
  sourceId?: number;
}

export interface DataLineageSearchOverlayProps {
  /** Whether the overlay is visible */
  isOpen: boolean;
  /** Callback when user clicks back button */
  onClose: () => void;
  /** Callback when user wants to focus a node in the graph (optional) */
  onFocusNode?: (nodeId: string) => void;
  /** LineageService instance from editor */
  service: LineageService | null;
  /** Filter configuration from editor */
  filters: SearchOverlayFilters;
  /** Called when user changes schema/type filters — shared state with main graph */
  onFiltersChange: (schemas: string[], types: string[], externalTypes: ExternalRefType[], dataModelTypes: string[]) => void;
}

const MANAGED_TYPES = ['Table', 'View', 'Stored Procedure', 'Function'];

const EXTERNAL_TYPE_LABELS: Record<ExternalRefType, string> = {
  FILE: 'File Storage',
  OTHER_DB: 'Other Database',
  LINK: 'External Link',
};

export function DataLineageSearchOverlay({
  isOpen,
  onClose,
  onFocusNode,
  service,
  filters,
  onFiltersChange,
}: DataLineageSearchOverlayProps) {
  // Search state
  const [searchQuery, setSearchQuery] = useState('');
  const [submittedQuery, setSubmittedQuery] = useState('');
  const [results, setResults] = useState<SearchResult[]>([]);
  const [selectedResult, setSelectedResult] = useState<SearchResult | null>(null);
  const [isSearching, setIsSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);

  // Fully controlled filter state — derived from props, no local copy

  const availableSchemas = filters.schemas.filter(s => s && s.trim().length > 0);
  const selectedSchemas = new Set(filters.selectedSchemas.filter(s => s && s.trim().length > 0));

  // Full set of selected object types (preserves 'External' entry for pass-through)
  const selectedObjectTypes = new Set(filters.selectedTypes);
  // Only the 4 checkboxes we render as individual items
  const selectedTypes = new Set(filters.selectedTypes.filter(t => MANAGED_TYPES.includes(t)));

  const availableExternalTypes = filters.availableExternalTypes;
  const selectedExternalTypes = filters.selectedExternalTypes;
  // External parent checkbox state comes from selectedObjectTypes, not the filtered selectedTypes
  const isExternalParentChecked = selectedObjectTypes.has('External');
  const allExtSubSelected = availableExternalTypes.length > 0 &&
    selectedExternalTypes.length === availableExternalTypes.length;
  const someExtSubSelected = selectedExternalTypes.length > 0 && !allExtSubSelected;

  const availableDataModelTypes = filters.availableDataModelTypes;
  const selectedDataModelTypes = filters.selectedDataModelTypes;
  const activeSourceId = filters.sourceId;
  const filtersReady = isOpen && availableSchemas.length > 0;

  // Badge: count top-level checkboxes only (External parent = 1, not per sub-type)
  const totalTypeCount = MANAGED_TYPES.length +
    (availableExternalTypes.length > 0 ? 1 : 0) +
    availableDataModelTypes.length;
  const selectedTypeCount = selectedTypes.size +
    (isExternalParentChecked ? 1 : 0) +
    selectedDataModelTypes.length;

  // Expand/collapse External sub-types
  const [isExternalExpanded, setIsExternalExpanded] = useState(false);

  // Resizable panel state (percentage for results panel height)
  const [resultsPanelHeight, setResultsPanelHeight] = useState(DETAIL_SEARCH_HEIGHT_DEFAULT_PCT);
  const [isResizing, setIsResizing] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  // Reset search state when overlay closes
  useEffect(() => {
    if (!isOpen) {
      setSearchQuery('');
      setSubmittedQuery('');
      setResults([]);
      setSelectedResult(null);
      setSearchError(null);
    }
  }, [isOpen]);

  // Execute search
  const executeSearch = useCallback(async (query: string) => {
    if (!query.trim() || !service) return;

    setIsSearching(true);
    setSearchError(null);
    setSubmittedQuery(query);

    try {
      // Convert Sets to comma-separated strings for API (undefined = search all)
      const schemasFilter = selectedSchemas.size < availableSchemas.length
        ? [...selectedSchemas].join(',')
        : undefined;
      const typesFilter = selectedTypes.size < MANAGED_TYPES.length
        ? [...selectedTypes].join(',')
        : undefined;

      const searchResults = await service.searchDdl(
        query.trim(),
        schemasFilter,
        typesFilter,
        activeSourceId
      );

      setResults(searchResults);

      // Auto-select first result
      if (searchResults.length > 0) {
        setSelectedResult(searchResults[0]);
      } else {
        setSelectedResult(null);
      }
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : 'Search failed';
      setSearchError(errorMsg);
      setResults([]);
      setSelectedResult(null);
    } finally {
      setIsSearching(false);
    }
  }, [service, selectedSchemas, selectedTypes, availableSchemas.length, activeSourceId]);

  // Handle search submit (Enter key)
  const handleSearchSubmit = useCallback((e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      executeSearch(searchQuery);
    }
  }, [searchQuery, executeSearch]);

  // Handle search button click
  const handleSearchClick = useCallback(() => {
    executeSearch(searchQuery);
  }, [searchQuery, executeSearch]);

  // Clear search
  const handleClearSearch = useCallback(() => {
    setSearchQuery('');
    setSubmittedQuery('');
    setResults([]);
    setSelectedResult(null);
    setSearchError(null);
  }, []);

  // Handle result selection
  const handleSelectResult = useCallback((result: SearchResult) => {
    setSelectedResult(result);
  }, []);

  // Handle back navigation - just close overlay and optionally focus node
  const handleBack = useCallback(() => {
    if (selectedResult && onFocusNode) {
      const nodeId = `${selectedResult.source_id}_${selectedResult.object_id}`;
      onFocusNode(nodeId);
    }
    onClose();
  }, [selectedResult, onFocusNode, onClose]);

  // Resize handlers
  const handleResizeStart = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    setIsResizing(true);
  }, []);

  useEffect(() => {
    if (!isResizing) return undefined;

    const handleMouseMove = (e: MouseEvent) => {
      if (!containerRef.current) return;

      const containerRect = containerRef.current.getBoundingClientRect();
      const containerHeight = containerRect.height;
      const mouseY = e.clientY - containerRect.top;
      const percentage = (mouseY / containerHeight) * 100;

      // Clamp between min and max
      const clampedPercentage = Math.min(
        Math.max(percentage, DETAIL_SEARCH_HEIGHT_MIN_PCT),
        DETAIL_SEARCH_HEIGHT_MAX_PCT
      );

      setResultsPanelHeight(clampedPercentage);
    };

    const handleMouseUp = () => {
      setIsResizing(false);
    };

    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseup', handleMouseUp);

    return () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
    };
  }, [isResizing]);

  // Schema filter toggle — writes directly to shared state via onFiltersChange
  const toggleSchema = useCallback((schema: string) => {
    const next = new Set(selectedSchemas);
    if (next.has(schema)) { next.delete(schema); } else { next.add(schema); }
    onFiltersChange([...next], [...selectedObjectTypes], selectedExternalTypes, selectedDataModelTypes);
  }, [selectedSchemas, selectedObjectTypes, selectedExternalTypes, selectedDataModelTypes, onFiltersChange]);

  // Type filter toggle (MANAGED_TYPES only — uses selectedObjectTypes as base to preserve 'External')
  const toggleType = useCallback((type: string) => {
    const next = new Set(selectedObjectTypes);
    if (next.has(type)) { next.delete(type); } else { next.add(type); }
    onFiltersChange([...selectedSchemas], [...next], selectedExternalTypes, selectedDataModelTypes);
  }, [selectedSchemas, selectedObjectTypes, selectedExternalTypes, selectedDataModelTypes, onFiltersChange]);

  // External parent checkbox toggle
  const toggleExternalParent = useCallback((checked: boolean) => {
    const next = new Set(selectedObjectTypes);
    if (checked) {
      next.add('External');
      onFiltersChange([...selectedSchemas], [...next], availableExternalTypes, selectedDataModelTypes);
    } else {
      next.delete('External');
      onFiltersChange([...selectedSchemas], [...next], [], selectedDataModelTypes);
    }
  }, [selectedSchemas, selectedObjectTypes, availableExternalTypes, selectedDataModelTypes, onFiltersChange]);

  // External sub-type toggle
  const toggleExternalType = useCallback((extType: ExternalRefType, checked: boolean) => {
    const next = checked
      ? [...new Set([...selectedExternalTypes, extType])]
      : selectedExternalTypes.filter(t => t !== extType);
    // Ensure External parent tracks sub-type state
    const nextObjTypes = new Set(selectedObjectTypes);
    if (next.length > 0) { nextObjTypes.add('External'); } else { nextObjTypes.delete('External'); }
    onFiltersChange([...selectedSchemas], [...nextObjTypes], next, selectedDataModelTypes);
  }, [selectedSchemas, selectedObjectTypes, selectedExternalTypes, selectedDataModelTypes, onFiltersChange]);

  // DataModel type toggle
  const toggleDataModelType = useCallback((dmType: string) => {
    const next = selectedDataModelTypes.includes(dmType)
      ? selectedDataModelTypes.filter(t => t !== dmType)
      : [...selectedDataModelTypes, dmType];
    onFiltersChange([...selectedSchemas], [...selectedObjectTypes], selectedExternalTypes, next);
  }, [selectedSchemas, selectedObjectTypes, selectedExternalTypes, selectedDataModelTypes, onFiltersChange]);

  // Select all/none for schemas
  const selectAllSchemas = useCallback(() => {
    onFiltersChange(availableSchemas, [...selectedObjectTypes], selectedExternalTypes, selectedDataModelTypes);
  }, [availableSchemas, selectedObjectTypes, selectedExternalTypes, selectedDataModelTypes, onFiltersChange]);

  const selectNoSchemas = useCallback(() => {
    onFiltersChange([], [...selectedObjectTypes], selectedExternalTypes, selectedDataModelTypes);
  }, [selectedObjectTypes, selectedExternalTypes, selectedDataModelTypes, onFiltersChange]);

  // Select all/none for types
  const selectAllTypes = useCallback(() => {
    const allObjTypes: string[] = [
      ...MANAGED_TYPES,
      ...(availableExternalTypes.length > 0 ? ['External'] : []),
    ];
    onFiltersChange([...selectedSchemas], allObjTypes, availableExternalTypes, availableDataModelTypes);
  }, [selectedSchemas, availableExternalTypes, availableDataModelTypes, onFiltersChange]);

  const selectNoTypes = useCallback(() => {
    onFiltersChange([...selectedSchemas], [], [], []);
  }, [selectedSchemas, onFiltersChange]);

  // Don't render if not open
  if (!isOpen) return null;

  return (
    <div className="data-lineage-search data-lineage-search--overlay">
      {/* Header */}
      <div className="data-lineage-search__header">
        <div className="data-lineage-search__header-left">
          <Tooltip content="Back to graph" relationship="label">
            <Button
              appearance="subtle"
              icon={<ArrowLeft24Regular />}
              onClick={handleBack}
              aria-label="Back"
            />
          </Tooltip>
          <Text weight="semibold" size={400}>
            Detail Search
          </Text>
        </div>

        <div className="data-lineage-search__header-center">
          {/* Search input */}
          <div className="data-lineage-search__search-container">
            <Input
              className="data-lineage-search__search-input"
              placeholder="Search DDL definitions..."
              value={searchQuery}
              onChange={(e, data) => setSearchQuery(data.value)}
              onKeyDown={handleSearchSubmit}
              contentBefore={<Search24Regular />}
              contentAfter={
                searchQuery && (
                  <Tooltip content="Clear search" relationship="label">
                    <Button
                      appearance="subtle"
                      size="small"
                      icon={<Dismiss24Regular />}
                      onClick={handleClearSearch}
                      aria-label="Clear search"
                    />
                  </Tooltip>
                )
              }
            />
            <Button
              appearance="primary"
              onClick={handleSearchClick}
              disabled={!searchQuery.trim() || isSearching}
            >
              Search
            </Button>
          </div>

          {/* Schema filter */}
          {filtersReady && (
            <Popover>
              <PopoverTrigger>
                <Tooltip content="Filter by schema" relationship="label">
                  <Button appearance="subtle" icon={<Database24Regular />}>
                    Schemas
                    <Badge
                      appearance="filled"
                      size="small"
                      style={{ marginLeft: tokens.spacingHorizontalXS }}
                    >
                      {selectedSchemas.size}/{availableSchemas.length}
                    </Badge>
                  </Button>
                </Tooltip>
              </PopoverTrigger>
              <PopoverSurface className="data-lineage-search__filter-popover">
                <div className="filter-popover-header">
                  <Text weight="semibold">Schemas</Text>
                  <div className="filter-popover-actions">
                    <Button size="small" appearance="subtle" onClick={selectAllSchemas}>All</Button>
                    <Button size="small" appearance="subtle" onClick={selectNoSchemas}>None</Button>
                  </div>
                </div>
                <div className="filter-popover-list">
                  {availableSchemas.map(schema => (
                    <Checkbox
                      key={schema}
                      label={schema}
                      checked={selectedSchemas.has(schema)}
                      onChange={() => toggleSchema(schema)}
                    />
                  ))}
                </div>
              </PopoverSurface>
            </Popover>
          )}

          {/* Type filter */}
          {filtersReady && (
            <Popover>
              <PopoverTrigger>
                <Tooltip content="Filter by object type" relationship="label">
                  <Button appearance="subtle" icon={<Code24Regular />}>
                    Types
                    <Badge
                      appearance="filled"
                      size="small"
                      style={{ marginLeft: tokens.spacingHorizontalXS }}
                    >
                      {selectedTypeCount}/{totalTypeCount}
                    </Badge>
                  </Button>
                </Tooltip>
              </PopoverTrigger>
              <PopoverSurface className="data-lineage-search__filter-popover data-lineage-search__filter-popover--wide">
                <div className="filter-popover-header">
                  <Text weight="semibold">Object Types</Text>
                  <div className="filter-popover-actions">
                    <Button size="small" appearance="subtle" onClick={selectAllTypes}>All</Button>
                    <Button size="small" appearance="subtle" onClick={selectNoTypes}>None</Button>
                  </div>
                </div>

                {/* Object Types section */}
                <div className="filter-popover-section">
                  <Text size={200} weight="semibold" className="filter-popover-section-header">OBJECT TYPES</Text>
                </div>
                <div className="filter-popover-list">
                  {MANAGED_TYPES.map(type => (
                    <Checkbox
                      key={type}
                      label={type}
                      checked={selectedTypes.has(type)}
                      onChange={() => toggleType(type)}
                    />
                  ))}

                  {/* External — with collapsible sub-types */}
                  {availableExternalTypes.length > 0 && (
                    <React.Fragment>
                      <div style={{ display: 'flex', alignItems: 'center' }}>
                        <Checkbox
                          label="External"
                          checked={
                            isExternalParentChecked && allExtSubSelected ? true
                              : isExternalParentChecked && someExtSubSelected ? 'mixed'
                              : isExternalParentChecked ? true
                              : false
                          }
                          onChange={(_, data) => toggleExternalParent(data.checked as boolean)}
                          style={{ flex: 1 }}
                        />
                        <Button
                          size="small"
                          appearance="subtle"
                          icon={
                            <ChevronDown16Regular
                              style={{
                                transform: isExternalExpanded ? 'rotate(0deg)' : 'rotate(-90deg)',
                                transition: 'transform 0.15s',
                              }}
                            />
                          }
                          onClick={() => setIsExternalExpanded(v => !v)}
                          aria-label={isExternalExpanded ? 'Collapse external types' : 'Expand external types'}
                          style={{ minWidth: '24px', padding: 0 }}
                        />
                      </div>
                      {isExternalExpanded && (
                        <div className="filter-popover-subtypes">
                          {availableExternalTypes.map(extType => (
                            <Checkbox
                              key={extType}
                              label={EXTERNAL_TYPE_LABELS[extType]}
                              checked={isExternalParentChecked && selectedExternalTypes.includes(extType)}
                              disabled={!isExternalParentChecked}
                              onChange={(_, data) => toggleExternalType(extType, data.checked as boolean)}
                            />
                          ))}
                        </div>
                      )}
                    </React.Fragment>
                  )}
                </div>

                {/* Data Model Types section */}
                {availableDataModelTypes.length > 0 && (
                  <>
                    <div className="filter-popover-divider" />
                    <div className="filter-popover-section">
                      <Text size={200} weight="semibold" className="filter-popover-section-header">DATA MODEL TYPES</Text>
                    </div>
                    <div className="filter-popover-list">
                      {availableDataModelTypes.map(dmType => (
                        <Checkbox
                          key={dmType}
                          label={dmType}
                          checked={selectedDataModelTypes.includes(dmType)}
                          onChange={() => toggleDataModelType(dmType)}
                        />
                      ))}
                    </div>
                  </>
                )}

              </PopoverSurface>
            </Popover>
          )}
        </div>

        <div className="data-lineage-search__header-right">
          {results.length > 0 && (
            <Text style={{ color: tokens.colorNeutralForeground3 }}>
              {results.length} result{results.length !== 1 ? 's' : ''}
            </Text>
          )}
        </div>
      </div>

      {/* Main content - resizable panels */}
      <div
        ref={containerRef}
        className="data-lineage-search__content"
        style={{ cursor: isResizing ? 'ns-resize' : 'default' }}
      >
        {/* Results panel (top) */}
        <div
          className="data-lineage-search__results-panel"
          style={{ height: `${resultsPanelHeight}%` }}
        >
          <SearchResultsList
            results={results}
            selectedResult={selectedResult}
            onSelectResult={handleSelectResult}
            searchQuery={submittedQuery}
            isLoading={isSearching}
            error={searchError}
          />
        </div>

        {/* Resize handle */}
        <div
          className="data-lineage-search__resize-handle"
          onMouseDown={handleResizeStart}
        >
          <div className="data-lineage-search__resize-handle-bar" />
        </div>

        {/* DDL Viewer panel (bottom) */}
        <div
          className="data-lineage-search__ddl-panel"
          style={{ height: `${100 - resultsPanelHeight}%` }}
        >
          <DDLViewer
            ddlText={selectedResult?.ddl_text}
            objectName={selectedResult?.object_name}
            objectType={selectedResult?.object_type}
            schemaName={selectedResult?.schema_name}
            emptyReason={selectedResult ? 'not-found' : 'idle'}
            showHeader={true}
          />
        </div>
      </div>
    </div>
  );
}

export default DataLineageSearchOverlay;
