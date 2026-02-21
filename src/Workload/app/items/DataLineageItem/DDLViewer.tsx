/**
 * DDLViewer Component
 *
 * Reusable Monaco Editor wrapper for displaying SQL DDL definitions.
 * Used by:
 * - DataLineageSearchOverlay (full-text search)
 * - DDLViewerPanel (side panel)
 *
 * Features:
 * - SQL syntax highlighting
 * - Read-only mode (no editing)
 * - Built-in Ctrl+F find
 * - Loading and empty states
 */

import React, { useRef, useCallback } from 'react';
import Editor, { OnMount } from '@monaco-editor/react';
import { Spinner, Text, tokens } from '@fluentui/react-components';
import {
  Code24Regular,
  Table24Regular,
} from '@fluentui/react-icons';
import { MONACO_EDITOR_OPTIONS } from './monacoConfig';

/** Reason for showing an empty placeholder instead of editor content */
export type DDLEmptyReason = 'idle' | 'not-found' | 'table';

export interface DDLViewerProps {
  /** DDL text to display */
  ddlText: string | null | undefined;
  /** Object name (for header display) */
  objectName?: string;
  /** Object type (Table, View, Stored Procedure, Function) */
  objectType?: string;
  /** Schema name */
  schemaName?: string;
  /** Whether DDL is currently loading */
  isLoading?: boolean;
  /** Error message if DDL failed to load — rendered as SQL comments inside Monaco */
  error?: string | null;
  /** Reason to show an empty placeholder (no editor); ignored when ddlText or error is set */
  emptyReason?: DDLEmptyReason;
  /** Height of the editor (default: 100%) */
  height?: string | number;
  /** Show header with object info */
  showHeader?: boolean;
  /** Callback when Monaco editor is ready (for external access to editor instance) */
  onEditorReady?: (editor: any) => void;
}

export function DDLViewer({
  ddlText,
  objectName,
  objectType,
  schemaName,
  isLoading = false,
  error = null,
  emptyReason = 'idle',
  height = '100%',
  showHeader = true,
  onEditorReady,
}: DDLViewerProps) {
  const editorRef = useRef<any>(null);

  // Handle editor mount - configure Ctrl+F find
  const handleEditorMount: OnMount = useCallback((editor, monaco) => {
    editorRef.current = editor;

    // Enable Ctrl+F for find
    editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyF, () => {
      editor.getAction('actions.find')?.run();
    });

    // Notify parent if callback provided
    onEditorReady?.(editor);
  }, [onEditorReady]);

  // Build the value shown in Monaco — errors rendered as SQL comment block
  const editorValue = error
    ? [
        '-- ⚠ Error loading DDL',
        '--',
        ...error.split('\n').map((line) => `-- ${line}`),
        '--',
        '-- Use the Retry button in the toolbar to try again.',
      ].join('\n')
    : ddlText ?? '';

  // Render loading state
  if (isLoading) {
    return (
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          height: typeof height === 'number' ? `${height}px` : height,
          backgroundColor: tokens.colorNeutralBackground2,
        }}
      >
        <Spinner size="medium" label="Loading DDL..." />
      </div>
    );
  }

  // Render empty state (no DDL and no error)
  if (!ddlText && !error) {
    return (
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          height: typeof height === 'number' ? `${height}px` : height,
          backgroundColor: tokens.colorNeutralBackground2,
          padding: tokens.spacingVerticalL,
        }}
      >
        {emptyReason === 'table' ? (
          <>
            <Table24Regular
              style={{
                fontSize: 48,
                color: tokens.colorNeutralForeground3,
                marginBottom: tokens.spacingVerticalM,
              }}
            />
            <Text
              weight="semibold"
              style={{ color: tokens.colorNeutralForeground2 }}
            >
              Table Definition
            </Text>
            <Text
              size={200}
              style={{
                color: tokens.colorNeutralForeground3,
                marginTop: tokens.spacingVerticalS,
                textAlign: 'center',
              }}
            >
              Tables are defined by their columns and constraints.
              <br />
              DDL is available for Views, Stored Procedures, and Functions.
            </Text>
          </>
        ) : emptyReason === 'not-found' ? (
          <>
            <Code24Regular
              style={{
                fontSize: 48,
                color: tokens.colorNeutralForeground3,
                marginBottom: tokens.spacingVerticalM,
              }}
            />
            <Text
              weight="semibold"
              style={{ color: tokens.colorNeutralForeground2 }}
            >
              No definition found
            </Text>
            <Text
              size={200}
              style={{
                color: tokens.colorNeutralForeground3,
                marginTop: tokens.spacingVerticalS,
                textAlign: 'center',
              }}
            >
              The definition could not be retrieved for this object.
            </Text>
          </>
        ) : (
          <>
            <Code24Regular
              style={{
                fontSize: 48,
                color: tokens.colorNeutralForeground3,
                marginBottom: tokens.spacingVerticalM,
              }}
            />
            <Text
              weight="semibold"
              style={{ color: tokens.colorNeutralForeground2 }}
            >
              No object selected
            </Text>
            <Text
              size={200}
              style={{
                color: tokens.colorNeutralForeground3,
                marginTop: tokens.spacingVerticalS,
              }}
            >
              Select an object to view its definition.
            </Text>
          </>
        )}
      </div>
    );
  }

  // Render Monaco Editor with DDL
  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        height: typeof height === 'number' ? `${height}px` : height,
        backgroundColor: tokens.colorNeutralBackground1,
      }}
    >
      {/* Header */}
      {showHeader && objectName && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: `${tokens.spacingVerticalS} ${tokens.spacingHorizontalM}`,
            borderBottom: `1px solid ${tokens.colorNeutralStroke1}`,
            backgroundColor: tokens.colorNeutralBackground2,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: tokens.spacingHorizontalS }}>
            <Code24Regular style={{ color: tokens.colorNeutralForeground2 }} />
            <Text weight="semibold">
              {schemaName ? `${schemaName}.${objectName}` : objectName}
            </Text>
            {objectType && (
              <Text
                size={200}
                style={{
                  color: tokens.colorNeutralForeground3,
                  marginLeft: tokens.spacingHorizontalS,
                }}
              >
                {objectType}
              </Text>
            )}
          </div>
          <Text
            size={100}
            style={{ color: tokens.colorNeutralForeground3 }}
          >
            Ctrl+F to search
          </Text>
        </div>
      )}

      {/* Monaco Editor */}
      <div style={{ flex: 1, minHeight: 0 }}>
        <Editor
          height="100%"
          language="sql"
          value={editorValue}
          options={MONACO_EDITOR_OPTIONS}
          onMount={handleEditorMount}
          theme="vs" // TODO: Detect Fabric theme for dark mode support
        />
      </div>
    </div>
  );
}

export default DDLViewer;
