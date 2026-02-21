/**
 * TypeScript interfaces for Fabric Platform API data models
 *
 * ACTIVE USAGE IN THIS PROJECT:
 * - Item: Used by ItemCRUDController for item metadata
 * - ErrorResponse: Used by FabricPlatformClient for API error handling
 * - AsyncOperationIndicator: Used by FabricPlatformClient for 202 responses
 */

// Item types
export interface Item {
  id: string;
  type: string;
  displayName: string;
  description?: string;
  workspaceId: string;
  folderId?: string;
  definition?: ItemDefinition;
}

export interface ItemDefinition {
  format?: string;
  parts: ItemDefinitionPart[];
}

export interface ItemDefinitionPart {
  path: string;
  payload: string;
  payloadType: PayloadType;
}

export type PayloadType = 'InlineBase64' | 'InlineJson';

// Error types
export interface ErrorResponse {
  error: {
    code: string;
    message: string;
    details?: ErrorDetail[];
  };
}

export interface ErrorDetail {
  code: string;
  message: string;
  target?: string;
}

// Async operation types
export interface AsyncOperationIndicator {
  operationId: string;
  retryAfter?: number;
}
