-- Adds the fleet tables (docs/fleets.md). Run by hand on production BEFORE deploying the code that uses them.
-- Additive only: no existing table is changed. Runs once; a second run stops with "already exists" and changes nothing.
-- It gives up after waiting 3 seconds for a lock, so it cannot hold up live play. If it stops with "lock timeout",
-- nothing was changed: run it again.

BEGIN;
SET LOCAL lock_timeout = '3s';

-- CreateTable
CREATE TABLE "Shipyard" (
    "pilotId" TEXT NOT NULL,
    "alloy" INTEGER NOT NULL DEFAULT 0,
    "capacity" INTEGER NOT NULL DEFAULT 60,
    "capacityPart" INTEGER NOT NULL DEFAULT 0,
    "capacityAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "dockLevel" INTEGER NOT NULL DEFAULT 0,
    "raidsFinished" INTEGER NOT NULL DEFAULT 0,
    "raidsToday" INTEGER NOT NULL DEFAULT 0,
    "lastRaidAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Shipyard_pkey" PRIMARY KEY ("pilotId")
);

-- CreateTable
CREATE TABLE "HangarStack" (
    "pilotId" TEXT NOT NULL,
    "shipKey" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL,

    CONSTRAINT "HangarStack_pkey" PRIMARY KEY ("pilotId","shipKey")
);

-- CreateTable
CREATE TABLE "ShipOrder" (
    "id" TEXT NOT NULL,
    "pilotId" TEXT NOT NULL,
    "shipKey" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL,
    "alloySpent" INTEGER NOT NULL,
    "creditSpent" INTEGER NOT NULL,
    "startsAt" TIMESTAMP(3) NOT NULL,
    "completesAt" TIMESTAMP(3) NOT NULL,
    "deliveredAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ShipOrder_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Holding" (
    "key" TEXT NOT NULL,
    "ownerId" TEXT,
    "capturedAt" TIMESTAMP(3),
    "protectedUntil" TIMESTAMP(3),
    "defenceHour" INTEGER NOT NULL DEFAULT 20,
    "pendingDefenceHour" INTEGER,
    "pendingDefenceHourAt" TIMESTAMP(3),
    "oreClaimedAt" TIMESTAMP(3),
    "piratesAt" TIMESTAMP(3),

    CONSTRAINT "Holding_pkey" PRIMARY KEY ("key")
);

-- CreateTable
CREATE TABLE "LandTenure" (
    "id" TEXT NOT NULL,
    "holdingKey" TEXT NOT NULL,
    "pilotId" TEXT NOT NULL,
    "startsAt" TIMESTAMP(3) NOT NULL,
    "endsAt" TIMESTAMP(3),

    CONSTRAINT "LandTenure_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Fleet" (
    "id" TEXT NOT NULL,
    "pilotId" TEXT NOT NULL,
    "holdingKey" TEXT NOT NULL,
    "purpose" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "departedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "arrivesAt" TIMESTAMP(3) NOT NULL,
    "battleAt" TIMESTAMP(3),
    "returnsAt" TIMESTAMP(3),
    "passedOver" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "Fleet_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FleetStack" (
    "fleetId" TEXT NOT NULL,
    "shipKey" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL,

    CONSTRAINT "FleetStack_pkey" PRIMARY KEY ("fleetId","shipKey")
);

-- CreateTable
CREATE TABLE "FleetBattle" (
    "id" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "place" TEXT NOT NULL,
    "holdingKey" TEXT,
    "attackerId" TEXT,
    "attackerName" TEXT NOT NULL,
    "defenderId" TEXT,
    "defenderName" TEXT NOT NULL,
    "winner" TEXT NOT NULL,
    "landTaken" BOOLEAN NOT NULL DEFAULT false,
    "happenedAt" TIMESTAMP(3) NOT NULL,
    "seed" TEXT NOT NULL,
    "engineVersion" INTEGER NOT NULL,
    "outcome" JSONB NOT NULL,
    "attackerAlloy" INTEGER NOT NULL DEFAULT 0,
    "defenderAlloy" INTEGER NOT NULL DEFAULT 0,
    "credits" INTEGER NOT NULL DEFAULT 0,
    "ore" INTEGER NOT NULL DEFAULT 0,
    "alloy" INTEGER NOT NULL DEFAULT 0,
    "hktDay" INTEGER NOT NULL,
    "attackerTons" INTEGER NOT NULL,
    "attackerTonsLost" INTEGER NOT NULL,
    "defenderTonsLost" INTEGER NOT NULL,
    "attackerSeen" BOOLEAN NOT NULL DEFAULT false,
    "defenderSeen" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "FleetBattle_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FleetLedger" (
    "id" TEXT NOT NULL,
    "pilotId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "itemKey" TEXT NOT NULL,
    "delta" INTEGER NOT NULL,
    "refId" TEXT NOT NULL,
    "uniqueKey" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "FleetLedger_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ShipOrder_pilotId_deliveredAt_completesAt_idx" ON "ShipOrder"("pilotId", "deliveredAt", "completesAt");

-- CreateIndex
CREATE INDEX "Holding_ownerId_idx" ON "Holding"("ownerId");

-- CreateIndex
CREATE INDEX "Holding_piratesAt_idx" ON "Holding"("piratesAt");

-- CreateIndex
CREATE INDEX "LandTenure_pilotId_endsAt_idx" ON "LandTenure"("pilotId", "endsAt");

-- CreateIndex
CREATE INDEX "LandTenure_holdingKey_endsAt_idx" ON "LandTenure"("holdingKey", "endsAt");

-- CreateIndex
CREATE INDEX "Fleet_pilotId_status_idx" ON "Fleet"("pilotId", "status");

-- CreateIndex
CREATE INDEX "Fleet_holdingKey_status_idx" ON "Fleet"("holdingKey", "status");

-- CreateIndex
CREATE INDEX "Fleet_status_arrivesAt_idx" ON "Fleet"("status", "arrivesAt");

-- CreateIndex
CREATE INDEX "Fleet_status_battleAt_idx" ON "Fleet"("status", "battleAt");

-- CreateIndex
CREATE INDEX "FleetBattle_attackerId_happenedAt_idx" ON "FleetBattle"("attackerId", "happenedAt");

-- CreateIndex
CREATE INDEX "FleetBattle_defenderId_happenedAt_idx" ON "FleetBattle"("defenderId", "happenedAt");

-- CreateIndex
CREATE INDEX "FleetBattle_kind_happenedAt_idx" ON "FleetBattle"("kind", "happenedAt");

-- CreateIndex
CREATE UNIQUE INDEX "FleetLedger_uniqueKey_key" ON "FleetLedger"("uniqueKey");

-- CreateIndex
CREATE INDEX "FleetLedger_pilotId_createdAt_idx" ON "FleetLedger"("pilotId", "createdAt");

-- AddForeignKey
ALTER TABLE "Shipyard" ADD CONSTRAINT "Shipyard_pilotId_fkey" FOREIGN KEY ("pilotId") REFERENCES "PilotState"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HangarStack" ADD CONSTRAINT "HangarStack_pilotId_fkey" FOREIGN KEY ("pilotId") REFERENCES "PilotState"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ShipOrder" ADD CONSTRAINT "ShipOrder_pilotId_fkey" FOREIGN KEY ("pilotId") REFERENCES "PilotState"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Holding" ADD CONSTRAINT "Holding_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "PilotState"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LandTenure" ADD CONSTRAINT "LandTenure_pilotId_fkey" FOREIGN KEY ("pilotId") REFERENCES "PilotState"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Fleet" ADD CONSTRAINT "Fleet_pilotId_fkey" FOREIGN KEY ("pilotId") REFERENCES "PilotState"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FleetStack" ADD CONSTRAINT "FleetStack_fleetId_fkey" FOREIGN KEY ("fleetId") REFERENCES "Fleet"("id") ON DELETE CASCADE ON UPDATE CASCADE;


ALTER TABLE "Shipyard" ADD CONSTRAINT "Shipyard_nonnegative" CHECK ("alloy" >= 0 AND "capacity" >= 0 AND "capacityPart" >= 0 AND "dockLevel" >= 0);
ALTER TABLE "HangarStack" ADD CONSTRAINT "HangarStack_nonnegative" CHECK ("quantity" >= 0);
ALTER TABLE "FleetStack" ADD CONSTRAINT "FleetStack_nonnegative" CHECK ("quantity" >= 0);
ALTER TABLE "ShipOrder" ADD CONSTRAINT "ShipOrder_positive" CHECK ("quantity" > 0);
ALTER TABLE "Holding" ADD CONSTRAINT "Holding_hour" CHECK ("defenceHour" BETWEEN 0 AND 23);

COMMIT;
