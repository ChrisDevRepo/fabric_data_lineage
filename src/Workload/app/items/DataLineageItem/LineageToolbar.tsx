/**
 * LineageToolbar Component
 * Provides search, filtering, and layout controls for the lineage graph
 */

import React, { useState, useCallback, useRef, useEffect } from 'react';
import {
  Toolbar,
  ToolbarButton,
  ToolbarDivider,
  Input,
  Checkbox,
  Popover,
  PopoverTrigger,
  PopoverSurface,
  Button,
  Text,
  Badge,
  Tooltip,
} from '@fluentui/react-components';
import {
  Search24Regular,
  ArrowReset24Regular,
  Eye24Regular,
  EyeOff24Regular,
  ChevronDown16Regular,
  BranchFork24Regular,
  Star24Regular,
  Star24Filled,
  Warning16Regular,
} from '@fluentui/react-icons';
import { DataNode, ObjectType, ExternalRefType } from './types';
import { UseLineageFiltersResult } from './useLineageFilters';
import { UseInteractiveTraceResult } from './useInteractiveTrace';
import { DataModelTypeRule } from './DataLineageItemDefinition';

/** Labels for external type checkboxes */
const EXTERNAL_TYPE_LABELS: Record<ExternalRefType, string> = {
  FILE: 'File Storage',
  OTHER_DB: 'Other Database',
  LINK: 'External Link',
};

interface LineageToolbarProps {
  filters: UseLineageFiltersResult;
  totalNodes: number;
  onFocusNode?: (nodeId: string) => void;
  /** Called when reset filters is clicked - centers view on hub node */
  onCenterOnHub?: () => void;
  trace?: UseInteractiveTraceResult;
  /** Number of objects hidden by exclude patterns */
  excludedCount?: number;
  /** Data model type rules for displaying in filter */
  dataModelTypes?: DataModelTypeRule[];
  /** Default trace levels for immediate trace from search results */
  defaultTraceLevels?: { upstream: number; downstream: number };
  /** When true, trace icon in search results is grayed out (trace/analysis mode active) */
  isRestrictedMode?: boolean;
}

export function LineageToolbar({ filters, totalNodes, onFocusNode, onCenterOnHub, trace, excludedCount = 0, dataModelTypes = [], defaultTraceLevels, isRestrictedMode = false }: LineageToolbarProps) {
  const {
    filterConfig,
    availableSchemas,
    availableObjectTypes,
    availableDataModelTypes,
    availableExternalTypes,
    filteredNodes,
    setHideIsolated,
    toggleSchema,
    toggleObjectType,
    toggleDataModelType,
    toggleExternalType,
    selectAllSchemas,
    selectNoSchemas,
    selectAllTypes,
    selectNoTypes,
    selectAllDataModelTypes,
    selectNoDataModelTypes,
    selectAllExternalTypes,
    selectNoExternalTypes,
    resetFilters,
    searchTerm,
    setSearchTerm,
    searchResults,
    focusSchema,
    setFocusSchema,
    selectedDataModelTypes,
    selectedExternalTypes,
  } = filters;

  const [schemaPopoverOpen, setSchemaPopoverOpen] = useState(false);
  const [typePopoverOpen, setTypePopoverOpen] = useState(false);
  const [isExternalExpanded, setIsExternalExpanded] = useState(false);
  const [searchFocused, setSearchFocused] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);

  // Handle search result selection
  const handleSearchSelect = useCallback((node: DataNode) => {
    setSearchTerm('');
    setSearchFocused(false);
    if (onFocusNode) {
      onFocusNode(node.id);
    }
  }, [setSearchTerm, onFocusNode]);

  // Handle starting trace from search result - applies immediately with default levels
  const handleStartTrace = useCallback((node: DataNode, e: React.MouseEvent) => {
    e.stopPropagation();
    setSearchTerm('');
    setSearchFocused(false);
    if (trace?.startTraceImmediate) {
      trace.startTraceImmediate(node.id, `${node.schema}.${node.name}`, {
        upstreamLevels: defaultTraceLevels?.upstream ?? 1,
        downstreamLevels: defaultTraceLevels?.downstream ?? 1,
      });
    }
  }, [setSearchTerm, trace, defaultTraceLevels]);

  // Handle schema checkbox change
  const handleSchemaChange = useCallback((schema: string, checked: boolean) => {
    toggleSchema(schema, checked);
    // Clear focus star if this schema is being deselected
    if (!checked && focusSchema === schema) {
      setFocusSchema(null);
    }
  }, [toggleSchema, focusSchema, setFocusSchema]);

  // Handle star click - toggle focus schema (only one at a time)
  // When starring: auto-selects focus schema + neighbor schemas, filters to direct connections
  // When unstarring: clears focus (keeps current schema selection)
  const handleStarClick = useCallback((schema: string, e: React.MouseEvent) => {
    e.stopPropagation(); // Prevent checkbox toggle
    if (focusSchema === schema) {
      // Unstar - remove focus (schema selection stays as-is)
      setFocusSchema(null);
    } else {
      // Star this schema - setFocusSchema will auto-select neighbor schemas
      setFocusSchema(schema);
    }
  }, [focusSchema, setFocusSchema]);

  // Handle type checkbox change
  const handleTypeChange = useCallback((type: ObjectType, checked: boolean) => {
    toggleObjectType(type, checked);
  }, [toggleObjectType]);

  // Handle data model type checkbox change
  const handleDataModelTypeChange = useCallback((typeName: string, checked: boolean) => {
    toggleDataModelType(typeName, checked);
  }, [toggleDataModelType]);

  // Handle external type checkbox change
  const handleExternalTypeChange = useCallback((type: ExternalRefType, checked: boolean) => {
    toggleExternalType(type, checked);
  }, [toggleExternalType]);

  // Select all/none for combined types dropdown
  const selectAllCombinedTypes = useCallback(() => {
    selectAllTypes();
    selectAllDataModelTypes();
    selectAllExternalTypes();
  }, [selectAllTypes, selectAllDataModelTypes, selectAllExternalTypes]);

  const selectNoCombinedTypes = useCallback(() => {
    selectNoTypes();
    selectNoDataModelTypes();
    selectNoExternalTypes();
  }, [selectNoTypes, selectNoDataModelTypes, selectNoExternalTypes]);

  // Handle reset: clear all filters and center on hub node (like initial page load)
  const handleResetFilters = useCallback(() => {
    resetFilters();
    onCenterOnHub?.();
  }, [resetFilters, onCenterOnHub]);

  // Close search dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setSearchFocused(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Badge count: External sub-types are sub-items of the External object type checkbox
  // and don't add to the count separately. The indeterminate checkbox state shows partial sub-selection.
  // hasTypeFilter also turns true when External is checked but sub-types are partially selected.
  const totalTypeCount = availableObjectTypes.length + availableDataModelTypes.length;
  const validSelectedObjectTypes = filterConfig.selectedObjectTypes.filter(t => availableObjectTypes.includes(t));
  const validSelectedDataModelTypes = selectedDataModelTypes.filter(t => availableDataModelTypes.includes(t));
  const selectedTypeCount = validSelectedObjectTypes.length + validSelectedDataModelTypes.length;
  const isExternalSubFiltered = filterConfig.selectedObjectTypes.includes('External') &&
    availableExternalTypes.length > 0 &&
    selectedExternalTypes.length < availableExternalTypes.length;
  const hasTypeFilter = selectedTypeCount < totalTypeCount || isExternalSubFiltered;

  const activeFilterCount =
    (filterConfig.selectedSchemas.length < availableSchemas.length ? 1 : 0) +
    (hasTypeFilter ? 1 : 0) +
    (filterConfig.hideIsolated ? 1 : 0) +
    (focusSchema ? 1 : 0);

  return (
    <div className="lineage-toolbar">
      <Toolbar aria-label="Lineage controls" className="lineage-toolbar__main">
        {/* Stats - inline on left */}
        <span className="lineage-toolbar__stats-inline">
          <Text size={200}>
            <strong>{filteredNodes.length}</strong>/<strong>{totalNodes}</strong>
          </Text>
          {activeFilterCount > 0 && (
            <Badge appearance="tint" size="small" color="brand">
              {activeFilterCount} filter{activeFilterCount > 1 ? 's' : ''}
            </Badge>
          )}
          {excludedCount > 0 && (
            <Tooltip content={`${excludedCount} objects hidden by exclude patterns`} relationship="label">
              <Badge appearance="tint" size="small" color="warning" style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                <Warning16Regular style={{ fontSize: 12 }} />
                {excludedCount} excluded
              </Badge>
            </Tooltip>
          )}
        </span>

        <ToolbarDivider />

        {/* Search */}
        <div className="lineage-toolbar__search" ref={searchRef}>
          <Input
            contentBefore={<Search24Regular />}
            placeholder="Search objects..."
            value={searchTerm}
            onChange={(_, data) => setSearchTerm(data.value)}
            onFocus={() => setSearchFocused(true)}
            className="lineage-toolbar__search-input"
          />
          {searchFocused && searchResults.length > 0 && (
            <div className="lineage-toolbar__search-results">
              {searchResults.map(node => (
                <div
                  key={node.id}
                  className="lineage-toolbar__search-result"
                  onClick={() => handleSearchSelect(node)}
                >
                  <div className="lineage-toolbar__search-result-content">
                    <Text weight="semibold">{node.name}</Text>
                    <Text size={200} className="lineage-toolbar__search-result-meta">
                      {node.schema} • {node.object_type}
                    </Text>
                  </div>
                  {trace && node.object_type !== 'External' && (
                    <Tooltip content={isRestrictedMode ? "Exit trace/analysis mode to start a new trace" : "Trace lineage from this node"} relationship="label">
                      <Button
                        size="small"
                        appearance="subtle"
                        icon={<BranchFork24Regular />}
                        onClick={(e: React.MouseEvent) => handleStartTrace(node, e)}
                        disabled={isRestrictedMode}
                        className="lineage-toolbar__search-result-trace"
                      />
                    </Tooltip>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        <ToolbarDivider />

        {/* Schema Filter */}
        <Popover
          open={schemaPopoverOpen}
          onOpenChange={(_, data) => setSchemaPopoverOpen(data.open)}
        >
          <PopoverTrigger disableButtonEnhancement>
            <Tooltip content="Filter by schema" relationship="label">
              <ToolbarButton
                appearance="subtle"
              >
                Schemas
                <Badge
                  appearance="filled"
                  size="small"
                  className="lineage-toolbar__badge"
                >
                  {filterConfig.selectedSchemas.length}/{availableSchemas.length}
                </Badge>
                <ChevronDown16Regular />
              </ToolbarButton>
            </Tooltip>
          </PopoverTrigger>
          <PopoverSurface className="lineage-toolbar__popover">
            <div className="lineage-toolbar__popover-header">
              <Text weight="semibold">Filter Schemas</Text>
              <div className="lineage-toolbar__popover-actions">
                <Button size="small" appearance="subtle" onClick={selectAllSchemas}>All</Button>
                <Button size="small" appearance="subtle" onClick={selectNoSchemas}>None</Button>
              </div>
            </div>
            <div className="lineage-toolbar__popover-list">
              {availableSchemas.map(schema => (
                <div key={schema} className="lineage-toolbar__schema-row">
                  <Tooltip
                    content={focusSchema === schema ? "Remove focus" : "Set as focus schema"}
                    relationship="label"
                  >
                    <Button
                      size="small"
                      appearance="subtle"
                      icon={focusSchema === schema ? <Star24Filled /> : <Star24Regular />}
                      onClick={(e: React.MouseEvent) => handleStarClick(schema, e)}
                      className="lineage-toolbar__star-btn"
                      aria-pressed={focusSchema === schema}
                      style={{
                        color: focusSchema === schema ? 'var(--colorPaletteYellowForeground1)' : undefined,
                        minWidth: 24,
                        padding: 0,
                      }}
                    />
                  </Tooltip>
                  <Checkbox
                    label={schema}
                    checked={filterConfig.selectedSchemas.includes(schema)}
                    onChange={(_, data) => handleSchemaChange(schema, data.checked as boolean)}
                    style={{ flex: 1 }}
                  />
                </div>
              ))}
            </div>
          </PopoverSurface>
        </Popover>

        {/* Type Filter - Combined dropdown with Object Types and Data Model Types */}
        <Popover
          open={typePopoverOpen}
          onOpenChange={(_, data) => setTypePopoverOpen(data.open)}
        >
          <PopoverTrigger disableButtonEnhancement>
            <Tooltip content="Filter by type" relationship="label">
              <ToolbarButton
                appearance="subtle"
              >
                Types
                <Badge
                  appearance="filled"
                  size="small"
                  className="lineage-toolbar__badge"
                >
                  {selectedTypeCount}/{totalTypeCount}
                </Badge>
                <ChevronDown16Regular />
              </ToolbarButton>
            </Tooltip>
          </PopoverTrigger>
          <PopoverSurface className="lineage-toolbar__popover lineage-toolbar__popover--wide">
            <div className="lineage-toolbar__popover-header">
              <Text weight="semibold">Filter Types</Text>
              <div className="lineage-toolbar__popover-actions">
                <Button size="small" appearance="subtle" onClick={selectAllCombinedTypes}>All</Button>
                <Button size="small" appearance="subtle" onClick={selectNoCombinedTypes}>None</Button>
              </div>
            </div>

            {/* Object Types Section — External has indented sub-type checkboxes */}
            <div className="lineage-toolbar__popover-section">
              <Text size={200} weight="semibold" className="lineage-toolbar__section-header">
                OBJECT TYPES
              </Text>
              <div className="lineage-toolbar__popover-list">
                {availableObjectTypes.map(type => {
                  if (type === 'External' && availableExternalTypes.length > 0) {
                    const isExternalChecked = filterConfig.selectedObjectTypes.includes('External');
                    const allSubSelected = selectedExternalTypes.length === availableExternalTypes.length;
                    const someSubSelected = selectedExternalTypes.length > 0 && !allSubSelected;
                    return (
                      <React.Fragment key={type}>
                        <div style={{ display: 'flex', alignItems: 'center' }}>
                          <Checkbox
                            label="External"
                            checked={isExternalChecked && allSubSelected ? true : isExternalChecked && someSubSelected ? 'mixed' : false}
                            onChange={(_, data) => {
                              if (data.checked) {
                                if (!filterConfig.selectedObjectTypes.includes('External')) {
                                  handleTypeChange('External', true);
                                }
                                selectAllExternalTypes();
                              } else {
                                handleTypeChange('External', false);
                              }
                            }}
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
                            style={{ minWidth: 24, padding: 0 }}
                          />
                        </div>
                        {isExternalExpanded && (
                          <div className="lineage-toolbar__external-subtypes">
                            {availableExternalTypes.map(extType => (
                              <Checkbox
                                key={extType}
                                label={EXTERNAL_TYPE_LABELS[extType]}
                                checked={isExternalChecked && selectedExternalTypes.includes(extType)}
                                disabled={!isExternalChecked}
                                onChange={(_, data) => handleExternalTypeChange(extType, data.checked as boolean)}
                              />
                            ))}
                          </div>
                        )}
                      </React.Fragment>
                    );
                  }
                  return (
                    <Checkbox
                      key={type}
                      label={type}
                      checked={filterConfig.selectedObjectTypes.includes(type)}
                      onChange={(_, data) => handleTypeChange(type, data.checked as boolean)}
                    />
                  );
                })}
              </div>
            </div>

            {/* Divider between sections */}
            {availableDataModelTypes.length > 0 && (
              <div className="lineage-toolbar__popover-divider" />
            )}

            {/* Data Model Types Section */}
            {availableDataModelTypes.length > 0 && (
              <div className="lineage-toolbar__popover-section">
                <Text size={200} weight="semibold" className="lineage-toolbar__section-header">
                  DATA MODEL TYPES
                </Text>
                <div className="lineage-toolbar__popover-list">
                  {availableDataModelTypes.map(typeName => (
                    <Checkbox
                      key={typeName}
                      label={typeName}
                      checked={selectedDataModelTypes.includes(typeName)}
                      onChange={(_, data) => handleDataModelTypeChange(typeName, data.checked as boolean)}
                    />
                  ))}
                </div>
              </div>
            )}

          </PopoverSurface>
        </Popover>

        <ToolbarDivider />

        {/* Hide Isolated Toggle */}
        <Tooltip content={filterConfig.hideIsolated ? "Show isolated nodes" : "Hide isolated nodes"} relationship="label">
          <ToolbarButton
            icon={filterConfig.hideIsolated ? <EyeOff24Regular /> : <Eye24Regular />}
            appearance={filterConfig.hideIsolated ? 'primary' : 'subtle'}
            onClick={() => setHideIsolated(!filterConfig.hideIsolated)}
          />
        </Tooltip>

        <ToolbarDivider />

        {/* Reset */}
        <Tooltip content="Reset all filters" relationship="label">
          <ToolbarButton
            icon={<ArrowReset24Regular />}
            onClick={handleResetFilters}
            disabled={activeFilterCount === 0 && !searchTerm}
          />
        </Tooltip>

        {/* Trace mode indicator */}
        {trace?.isTraceModeActive && (
          <>
            <ToolbarDivider />
            <Badge appearance="filled" color="informative" size="small">
              <BranchFork24Regular style={{ width: 12, height: 12, marginRight: 4 }} />
              Trace
            </Badge>
          </>
        )}
      </Toolbar>
    </div>
  );
}
