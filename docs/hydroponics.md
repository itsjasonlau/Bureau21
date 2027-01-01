# Hydroponics Bay — System Documentation

## Overview
Hydroponics Bay is Bureau 21's flagship idle/active economy mini-game. Players grow, harvest, and sell crops across multiple properties with a real-time market, staff management, tech tree, equipment upgrades, and random events.

## Architecture

### Data Flow
1. **Server**: `GET /api/game/hydroponics` loads state from `HydroponicsData.gameState` (JSON blob), processes offline progress, returns state + credits
2. **Client**: `HydroponicsOrchestrator` manages all UI state, saves via `POST /api/game/hydroponics` on actions + auto-save every 30s
3. **Engine**: `src/lib/hydroponics/engine.ts` contains all pure game logic — no React, no side effects

### File Structure
```
src/lib/hydroponics/
  config.ts        — All balance constants (properties, crops, quality, staff, events, tech, equipment, market)
  types.ts         — TypeScript interfaces for game state
  engine.ts        — Pure game logic functions
  display.ts       — Player-facing plant names, old log message mapping

src/components/game/hydroponics/
  orchestrator.tsx  — Main client component, state management, all handlers
  property-selector.tsx — Horizontal scrollable property cards
  plot-grid.tsx     — Grid of plant/harvest plot cards with live countdowns
  market-panel.tsx  — Prices, sparklines, sell controls per crop × quality
  staff-panel.tsx   — Hire/fire/assign staff to properties
  tech-tree-panel.tsx — Research tree organized by branch
  equipment-panel.tsx — Per-property equipment upgrades (3 levels each)
  inventory-strip.tsx — Collapsible inventory summary bar
  activity-log.tsx  — Last 20 events/harvests/sales log
  welcome-back-modal.tsx — Offline progress summary on return

src/app/station/hydroponics/page.tsx — Server page (auth + layout shell)
src/app/api/game/hydroponics/route.ts — GET (load+offline) / POST (save+credits)
prisma/schema.prisma — HydroponicsData model (pilotId, gameState JSON)
```

### The 3D garden (`/garden`)
The same save, actions and engine, shown as a place. `/station/hydroponics` still works and is the plain version.

- `src/lib/garden/`: pure, tested logic. Where things stand, walking routes, growth stages, optimistic results, the request queue, notebook entries and the first minute's guide.
- `src/components/game/garden/`: React panels and labels over the canvas. Everything in the 3D view that can be tapped also has a real button.
- `src/components/game/garden/world/`: the three.js scene, loaded only on this page. All models are made in code except the pilot (`docs/pilots.md`).
- The server decides. An action shows at once and is undone with the server's reason if it is refused. On a 429 the queue waits for `Retry-After` and carries on.
- A sweep over several beds goes out as one `harvestAll` or `replantAll` with `plotIds`, because the API allows 30 actions a minute. Without `plotIds` both actions cover the whole property, as the old page uses them.
- A player's very first planting grows in one minute (`first-planting.ts`, applied in `server-actions.ts`). It can happen once per save.
- `growthProgress`, prices and odds are never recalculated in the garden; it calls `engine.ts`.
- Equipment, staff roles and research that the engine ignores are not sold on either page. See "Not for sale" below.
- Notebook facts and their sources: `docs/garden-science.md`. Decorations are an unbuilt idea: `docs/garden-decorations-proposal.md`.

## Key Game Systems

### Properties (15 tiers)
- Each has plot count, indoor/outdoor/mixed type, growth & quality bonuses
- Unlock by owning a property at the required tier
- Costs range from 0 (starter) to 35M credits

### Crops (7 types)
- All seven are invented alien plants, unlocking at higher property tiers: Glimmerfern, Moonpod, Windreed, Ringmelon, Coilvine, Emberbloom, Starheart
- The crop `id` values in `config.ts` are internal legacy keys stored in player saves. Never change them (`server-sanitize.ts` drops unknown ids, which would delete players' crops) and never show them. Use `cropDisplayName()` from `display.ts`
- Event log messages saved before the rename still hold the old names. `displayLogMessage()` maps them when they are shown, and the saved text is left alone
- Each has base growth time, yield, price, volatility, and plot type preference

### Quality Tiers (5 levels)
- Rough (0.7× price) → Legendary (5× price)
- Rolled at plant time based on quality bonuses from property, staff, tech, equipment

### Market
- Prices tick every 15 minutes via bounded random walk with mean-reversion
- Each crop has independent volatility
- 20-tick price history for sparklines

### Staff (4 roles)
- Gardener ("Planter" in the garden): once per absence, picks each ripe plot and replants the same crop, seeds free
- Harvester ("Picker"): picks ripe plots into the store while the player is away
- Botanist: boosts quality tier rolls
- Security ("Guard"): does nothing, not for sale
- A staff member works only on the property they are assigned to, and only if paid
- Unlock at Tier 3 property, max staff = 2× highest tier

### Tech Tree (20 nodes, 4 branches)
- Agronomy: growth speed + yield
- Genetics: quality bonuses
- Logistics: offline cap, auto-sell, storage
- Security: event risk reduction, wage discount

### Equipment (5 types, 3 levels each)
- Per-property upgrades: irrigation, grow lights, soil, cameras, automation
- Cost scales with property tier

### Random Events
- 35% base chance per 30-minute check per property
- 4 negative (drought, pest, power surge, inspection)
- 4 positive (bumper crop 3×, wild bloom legendary, rush order 3× sell, friendly weather)
- Indoor/outdoor restrictions apply

### Offline Progress
- 24h base cap (extendable via tech)
- Market, wages and staff work are counted when the page loads, if at least one minute has passed. See "Ripe crops wait" for what happens to crops
- Wages deducted. Staff who cannot be paid rest for that absence: no work, no charge, no debt. They stay hired
- While playing, a botanist only helps if the balance covers an hour of wages
- Known gap: wages are only charged for time away. Time spent playing is free, and very short gaps round down to 0, so a pilot who banks every credit before leaving keeps staff unpaid while playing. Charging for active play is a balance decision, left open
- Market caught up (capped at 200 ticks)

### Ripe crops wait
What happens to a ripe plot while the player is away, in `processOfflineProgress`:

| Paid staff on that property | What happens |
|---|---|
| None | The crop stays in the plot. Same amount, same quality, any length of time. Nothing withers |
| Harvester | Picked into the store. The plot is left empty |
| Gardener, with or without a harvester | Picked into the store and sown again once per absence. The second crop then waits in the plot |

- Unpaid, unassigned or assigned elsewhere counts as none.
- The gardener must pick, because a plot holds one crop. Making it wait for a harvester would cut a gardener owner's income by 37% to 60%.
- The store limit does not apply to a crop that was already ripe when the last absence was counted (`hasStoreRoom`). The old rule put those crops in the store past the limit too. Crops that ripen during play still need room.
- `lastWageDeduction` marks when the last absence was counted. `lastOnline` cannot, because every action moves it.
- `report.ripeWaiting` is the number of plots waiting. Saves need no change.

Income per day, old rule against this one, from 14 simulated days and 8 random seeds per row. The player sells as they pick and plants the best crop that finishes before the next visit. Each robot has skill 1 and there is one per property. Old and new were equal in every row.

| Properties | Robots | 1 visit | 2 visits | 6 visits |
|---|---|---|---|---|
| 1 | none | 162 | 339 | 1,018 |
| 3 | none | 2,224 | 3,997 | 13,016 |
| 3 | harvester | 1,556 | 3,303 | 12,304 |
| 3 | gardener | 4,665 | 9,068 | 30,063 |
| 3 | both | 3,996 | 8,373 | 29,352 |
| 8 | none | 151,955 | 321,043 | 781,731 |
| 8 | harvester | 150,172 | 319,192 | 779,834 |
| 8 | gardener | 334,313 | 698,101 | 1,233,658 |
| 8 | both | 332,530 | 696,249 | 1,231,761 |
| 15 | none | 1,740,265 | 3,581,658 | 6,922,837 |
| 15 | harvester | 1,736,922 | 3,578,186 | 6,919,280 |
| 15 | gardener | 3,877,896 | 7,635,190 | 11,578,757 |
| 15 | both | 3,874,553 | 7,631,719 | 11,575,200 |

Two kinds of player do see a change:
- Someone with no robots who never presses harvest earns nothing until they do. Their crops wait, so nothing is lost.
- Someone with 8 or more properties and gardeners who picks everything before selling used to hit the store limit. They now get the same as a player who sells in between, up to about twice what they had.

A harvester saves taps and earns nothing extra, so it costs its wage. A gardener already picks, so a harvester adds nothing beside one.

### Not for sale
The engine never reads these, so both pages hide them and the server refuses them (`not-for-sale.ts`). Owners keep what they have and nothing was refunded.

| Item | Why it does nothing | Most one player could have spent |
|---|---|---|
| Security Cameras, all levels on 15 properties | Random events are switched off | 183,600 credits |
| Automation Rig, all levels on 15 properties | Its wage discount is never applied | 244,800 credits |
| Risk Reduction I, II, III (`sec1` to `sec3`) | Random events are switched off | 78 research points |
| Auto-Sell Threshold (`log3`) | Auto-sell was never built | 20 research points |
| Security staff | Random events are switched off | 300 to 1,200 credits per hire, plus 20 credits an hour per skill level while away. No upper limit |

Guards already hired are still paid while away. The staff panels say so, and the player can let them go.

Extended Offline I and II (`log1`, `log2`, 40 research points) are still sold but give no benefit. Crops ignore the offline cap, and the cap only limits how many hours of wages are charged, so a longer one costs more.

## Tuning Balance Numbers

All balance constants live in `src/lib/hydroponics/config.ts`. Change any value and the game rebalances:

- **Property costs/bonuses**: `PROPERTIES` array
- **Crop timing/pricing**: `CROPS` array  
- **Quality distribution**: `QUALITY_TIERS` baseChance values (must sum to 100)
- **Event frequency**: `EVENT_BASE_CHANCE` (0.35 = 35%)
- **Market volatility**: Per-crop `volatility` field + `MARKET_WALK_STRENGTH`
- **Staff wages**: `STAFF_ROLES` baseWagePerHour
- **Tech costs**: Each node's `rpCost`
- **Equipment costs**: `baseCost` × level × (1 + tier × 0.3)

## Database Schema

```prisma
model HydroponicsData {
  id        String   @id @default(cuid())
  pilotId   String   @unique
  gameState Json
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt
  pilot     PilotState @relation(fields: [pilotId], references: [id])
}
```

The entire game state is stored as a single JSON blob. This avoids complex relational queries for a mini-game that's effectively single-player per pilot.
