# Feature Reference

![Data Lineage GUI](images/data-lineage-gui.png)

## Graph Visualization

Interactive directed graph using ReactFlow with Dagre hierarchical layout.

### Node Types

| Type | Shape |
|------|-------|
| Table | Rectangle (solid) |
| View | Rectangle (solid) |
| SP/Function | Oval/Pill |
| External | Rectangle (dashed) |

### Visual Encoding

- **Schema Colors** - Automatic coloring by schema
- **External Objects** - Dashed border, link badge
- **Legend** - Collapsible schema color legend

### Navigation

| Gesture | Action |
|---------|--------|
| Scroll | Pan |
| Controls (+/-) | Zoom in/out |
| Drag | Pan canvas |
| Minimap | Pan and zoom overview |

## Node Interactions

| Action | Effect |
|--------|--------|
| Click | Highlight node + neighbors; update DDL panel and info bar if open |
| Double-click | Quick trace (uses default levels from Settings) |
| Right-click node | Context menu: Trace, Find Path, View SQL, View Details, Copy Qualified Name |
| Right-click header | Schema (left) · ↑ in / ↓ out degree (right) |
| Background click | Reset highlighting |

## Trace Mode

| Method | Description |
|--------|-------------|
| Double-click | Quick trace (uses default levels from Settings) |
| Right-click > Trace | Configure depth (0-99 or All) |
| Right-click > Find Path | Select source node, then pick target to show shortest path |

## Filtering

| Filter | Location | Options |
|--------|----------|---------|
| Schema | Toolbar popover | Multi-select; star icon sets Focus Schema (shows only direct neighbors) |
| Type | Toolbar popover | Table, View, SP, Function + Data Model types |
| Hide Isolated | Toolbar toggle | Hides unconnected nodes |
| Exclude Patterns | Settings | Hide matching objects |

### Pattern Syntax

Use `*` as wildcard: `staging*` (starts with), `*_temp` (ends with), `*test*` (contains).

## Search & DDL Viewer

| Feature | Access |
|---------|--------|
| Toolbar Search | Object name search |
| Detail Search | Ribbon button, full-text DDL search |
| View SQL | Right-click menu, Monaco editor |

## Settings

| Tab | Options |
|-----|---------|
| Connection | Demo Mode toggle, GraphQL endpoint, Test Connection, Clear Cache |
| Data Model | Classification types/patterns, Exclude patterns |
| Preferences | Layout direction (LR/TB), Minimap, Controls visibility, Edge type, Trace edge animation, Click edge animation, Rank separation, Node separation, Remember Filters, Default trace levels (upstream/downstream), Analysis thresholds (Hub min. degree, Island max. size, Chain min. nodes) |

## Ribbon Actions

| Button | Action |
|--------|--------|
| Save | Persist settings |
| Settings | Open settings panel |
| Refresh | Reload from GraphQL |
| Fit View | Auto-fit viewport |
| Expand | Toggle fullscreen mode |
| Detail Search | Full-text DDL search |
| Analyze | Button — opens Analysis sidebar (Hubs); switch type via tabs inside sidebar |
| Export | Save graph as image (PNG, JPEG, Draw.io) |
| Help | Open help panel |
| Database | Switch active source |

## Graph Analysis

Access via ribbon **Analyze** button (opens Hubs by default). Switch to Islands, Orphans, Longest Path or Cycles using the tab strip at the top of the Analysis Sidebar.

| Type | Algorithm | Description |
|------|-----------|-------------|
| **Islands** | Connected components | Small disconnected subgraphs (≤ island max. size) |
| **Hubs** | Degree | High-degree nodes (≥ hub min. degree) |
| **Orphans** | Degree = 0 | Isolated nodes with no connections |
| **Longest Path** | BFS from sources | Deepest dependency chains (≥ chain min. nodes) |
| **Cycles** | Strongly-connected components | Circular dependencies |

Thresholds are configurable in **Settings → Preferences → Analysis Thresholds**.

## Export

| Format | Options |
|--------|---------|
| **PNG** | Optional legend, high-resolution (2x) |
| **JPEG** | Optional legend, high-resolution (2x) |
| **Draw.io** | Schema colors + legend auto-included, editable in draw.io / Diagrams.net |

## Node Info Bar

Click "View Details" from the context menu to show a footer bar with:

- Node qualified name (`[schema].[name]`)
- In-degree / out-degree counts (clickable to list neighbors)
- Object type abbreviation and data model classification
- Persists until explicitly closed via X button

## Troubleshooting

| Issue | Solution |
|-------|----------|
| No data | Check GraphQL endpoint in Settings, verify connection |
| No edges | Run DDL parser pipeline, check Fabric DB |
