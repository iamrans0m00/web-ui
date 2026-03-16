# Route Surface Data Status Indicator

## Problem
When a user selects a route, they have no way to know if that route has road feel surface data from OpenStreetMap. They start a ride and have no idea whether the trainer will receive surface commands or just use a fallback.

## Design

### Visibility
Only shown when the selected control trainer supports road feel (`setRoadFeel` method exists on the adapter). Hidden entirely otherwise.

### Location
Route detail/preview page (`RouteDetails` component), alongside existing stats (distance, elevation).

### Status Line
A text line with expandable surface breakdown:

- **Full coverage:**
  `Surface data: 100% of route covered`

- **Partial coverage:**
  `Surface data: 47% of route covered · Fallback: Concrete (gear icon)`

- **No coverage:**
  `Surface data: Not available · Fallback: Concrete (gear icon)`

Green text when coverage > 0%, grey when not available. Gear icon navigates to Gear Settings (road feel section).

### Surface Breakdown (expandable)
When surface data exists, expanding reveals per-surface percentages:
```
Surface data: 73% of route covered · Fallback: Concrete (gear icon)
   Cobblestone 41% · Gravel 22% · Asphalt 10%
```
Collapsed by default.

### Coverage Calculation
Scan route points for the `surface` property when route details are loaded. Compute:
- `coveragePercent`: (points with surface / total points) x 100
- `surfaceBreakdown`: e.g. `{ Cobblestone: 41, Gravel: 22, Asphalt: 10 }`

Cache on the route object to avoid recomputation.

## Key Files
- `src/components/modules/routeSelection/RouteDetails/component.jsx` — add status line
- `src/components/modules/routeSelection/RouteDetails/wrapper.jsx` — compute coverage
- `incyclist-services/src/routes/base/types/index.ts` — RoutePoint has `surface?: string`
- `incyclist-services/src/routes/base/utils/surface.ts` — surface enrichment logic
