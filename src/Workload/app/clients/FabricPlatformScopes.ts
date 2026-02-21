/**
 * Microsoft Fabric Platform API Scopes
 *
 * ACTIVE USAGE IN THIS PROJECT:
 * - FABRIC_BASE_SCOPES.POWERBI_API: Used by LineageService for GraphQL API access
 * - SCOPES.DEFAULT: Used by FabricPlatformClient as fallback scope set
 * - ScopePair / getScopeForMethod: Used by FabricPlatformClient for method-based scope selection
 */

export const FABRIC_BASE_SCOPES = {
  ITEM_READWRITE: "https://api.fabric.microsoft.com/Item.ReadWrite.All",
  WORKSPACE_READWRITE: "https://api.fabric.microsoft.com/Workspace.ReadWrite.All",
  CAPACITY_READWRITE: "https://api.fabric.microsoft.com/Capacity.ReadWrite.All",
  CONNECTION_READWRITE: "https://api.fabric.microsoft.com/Connection.ReadWrite.All",

  // Power BI / Analysis Services API (used for GraphQL API)
  // ACTIVELY USED by LineageService for GraphQL connectivity
  POWERBI_API: "https://analysis.windows.net/powerbi/api/.default",
};

export const SCOPES = {
  DEFAULT: [
    FABRIC_BASE_SCOPES.ITEM_READWRITE,
    FABRIC_BASE_SCOPES.WORKSPACE_READWRITE,
    FABRIC_BASE_SCOPES.CAPACITY_READWRITE,
    FABRIC_BASE_SCOPES.CONNECTION_READWRITE
  ].join(" "),
};

export interface ScopePair {
  read: string;
  write: string;
}

export function getScopeForMethod(scopePair: ScopePair, method: string): string {
  const upperMethod = method.toUpperCase();
  if (upperMethod === 'GET' || upperMethod === 'HEAD') {
    return scopePair.read;
  }
  return scopePair.write;
}
