# Fleets, sectors and invasions (stage 2)

Binding rules for the fleet module. Numbers live in `src/lib/fleet/config.ts`; shapes in `src/lib/fleet/types.ts`.

## Ships
Clerk 1 ton, Swarm. Bailiff 5 tons, Screen. Inspector 20 tons, Lance.
Swarm beats Lance, Lance beats Screen, Screen beats Swarm. 1 alloy builds 10 tons, so ships are ordered in batches worth a whole number of alloy.

## Alloy and the yard
- Alloy starts at 0, is made from ore (1 to 1) or won from the biggest pirate raid, and is never sold, bought or passed on.
- Smelting uses yard capacity: 60 a day, plus 10 a day for each holding while it is held, accruing continuously, saved up to 560, a week for a pilot with two holdings. A new yard starts with 60.
- `LandTenure` records who held what and when. Capacity is worked out from it, so each period counts at its own rate however late a battle is settled. Parts of a unit are kept exactly, so reading often gains nothing.
- Building costs alloy plus credits and takes time. Orders run one after another, at most 3 open. A pilot's very first order takes at most 3 minutes if it uses 60 alloy or less, at the normal price. A larger first order takes its normal time and still counts as the first. It is the first when the pilot has no `ShipOrder` row, checked under the yard lock; order rows are never deleted or cancelled.
- Dock space counts every ship a pilot has: docked, being built, and away.
- The dock starts at 10,000 tons and grows in 8 steps of 2,500 to 30,000, at once, for alloy and credits that rise each time (`DOCK_UPGRADES`). Dock holdings add to that.
- Losing dock space never destroys ships. The yard only refuses new orders until they fit again.

## Pirate raids
Ships go out from the station and the battle settles at once. Losses are permanent. Three raids per HKT day, at most 3,000 tons each. A win pays credits and a little ore; the armada also pays 5 alloy. Targets: picket 60 tons, convoy 300, flotilla 1,000, squadron 2,000, armada 2,500. Winning one raid is required before taking land.

## Land
- 12 holdings in 4 inner sectors, each 1 hour away. Pirates hold all of them at first.
- A pilot can hold 2. Attacks under way count toward that limit at launch.
- Mine: 10 ore a day, up to 70 waiting. Dock: more dock space. Relay: faster travel for its owner. Refinery: cheaper building.
- At most 3,000 tons per side. Garrison plus reinforcements under way may not exceed it.
- Pirate land is fought over the moment a fleet arrives.
- Anyone can see, for land a pilot holds, the garrison's rough size (none, small, medium, large) and how many other pilots' fleets are besieging it or on their way. Never the ship mix, and never who the others are. A queue never blocks a launch: friends could fill it to shield land.

## Invading another pilot
1. Launch, with at least 100 tons. The defender sees who is coming, when, and a rough size, never the ship mix. Recall is possible until arrival.
2. On arrival the fleet lays siege and stays until its battle. One exception: a fleet that has been passed over at least once may leave (rule 4). The battle time is the first defence hour that is at least 8 hours after arrival and not before the holding's protection ends. Protection delays battles; it never blocks a launch.
3. The defender may reinforce until the battle. A garrison withdraws as a whole, never in part, and not once a siege has begun.
4. One battle per holding per defence hour. If several fleets are besieging, the one with the most tonnage fights (earlier arrival breaks a tie) and the rest are passed over and wait for the next defence hour. This stops a friendly token fleet from being used as a shield. A fleet that has been passed over at least once may be recalled by its owner; one that never was stays committed.
5. Attacker wins: takes the holding, survivors become its garrison, and surviving defenders fly home. Every other besieger stays, keeps its arrival order, and gets the first defence hour that is not before the new protection ends. That counts as being passed over, so it may leave. This stops a friend from taking the land to send real besiegers away. Another besieging fleet of the new owner joins the garrison, or flies home if it does not fit. Defender wins: surviving attackers fly home.
6. An empty garrison is taken without a fight.
7. Protection after a capture: 72 hours if the beaten garrison, pirates included, had at least 100 tons before the battle. Otherwise 24 hours.
8. Defence hour is an HKT hour, 20:00 at first. A change takes effect after 72 hours and does not move a battle already set.

To take any land: account at least 3 days old, one raid won, and a verified email when the site can send email.

Details:
- A pilot can have 12 fleets away at once, not counting garrisons, and one attack per holding.
- Abandoned land, and land whose owner deletes their account, returns to pirates at full strength. Besiegers already there fight the pirates at their set time.
- Land can be abandoned while an attack is still on its way, which saves the garrison and loses the land.
- Reinforcements that reach lost or full land fly home.
- A new owner starts with a 20:00 defence hour.
- Two docks give two bonuses. Extra relays or refineries add nothing.

## Pirates attacking back
1. Pirates attack every pilot's holding about once a week, at its defence hour: the first one at least 7 days after the land was taken from pirates or their last attack. Never under protection. Land taken from another player keeps its clock, so trading land does not put them off: they come at the first defence hour that is not before the old time or the end of the new protection, which gives the new owner at least a day. If that has gone by when the capture is settled, they come at least 24 hours after the settling. They are carried over when they are due on an earlier HKT day than a week after the capture; no column marks them.
2. The owner always sees the time on the holding. It joins the incoming attacks 48 hours ahead.
3. They bring 80% of the garrison's tonnage at the moment of battle, or half the land's usual pirate strength if that is more, and never over 3,000 tons. Reinforcements landing at that hour take part. An empty garrison loses the land without a fight.
4. Pirates win: the land is theirs again at its usual strength, and survivors fly home. Besiegers stay and fight the pirates at their set time. Pirates lose: the next attack is set.
5. If a siege is due at the same hour, pirates carried over from an earlier owner (rule 1) always go first, whatever the size of the siege, so nobody can keep trading land to avoid them. Once they have fought, or when they come a week or more after the capture, the larger force fights: the pirates, or the besieger whose turn it is. A tie goes to the pilot. The other side waits for the next defence hour, and a besieger who waited may leave. A token siege cannot hold pirates off.
6. They do not stop a garrison leaving or the land being abandoned.
7. A new defence hour moves the attack to that hour on the same day, unless it is already among the incoming attacks. On the day an hour change takes effect, an attack may keep the old hour.
8. At most one attack per holding is settled for any gap in settling. The next is always at least 24 hours after the moment of settling.

## Battles
Deterministic from a server-made seed. A side that has lost 35% of its tonnage breaks and loses; damage stops there. No home bonus. Alloy from wrecks: each owner gets back 15% of their own losses, the winner also gets 10% of everything destroyed. Rounded down.

## Season standings
Three boards, counted from `SEASON.STARTS_AT`. No end date yet. Top 20 and the viewer's own place; equal scores share a place.
- Days of land held, from `LandTenure`. Two places for a day count as two.
- Enemy tonnage destroyed in land battles against other pilots, attacking or defending. Each opponent counts once per HKT day, for the biggest loss dealt to them.
- Defences won. Each attacker counts once per HKT day, and pirates are one attacker.
- A battle counts only if the attacker brought at least 500 tons.
- Suspended and deleted pilots are left out. The result is shared and worked out again when it is over a minute old. The first viewer after a quiet spell still gets the old one, so it can be older; `updatedAt` says when it was made. It includes only battles already settled.

## Settling
Nothing depends on a timer. Each event stores its due time and is settled in time order by whoever next reads or acts.
- Reading fleet state settles due holdings, then the reader's builds and returning fleets. One read settles a bounded amount (`src/lib/fleet/server/limits.ts`); the next read carries on.
- A read never waits for a holding or yard that another request is working on. It moves on and may show the moment before the battle.
- Every command settles first, waits where it must, then checks its rules again under the lock.
- A holding that fails to settle is logged and left alone for a minute by that server. Everything else carries on, including its owner's yard and raids. Once something is overdue there the owner may have lost it, so it earns no smelting capacity from that moment until it is settled. If it is only busy with another request, smelting answers 503 and the owner tries again. Commands on that holding answer 503. Only missing tables stop settling for everyone.
- Lock order: `Holding` rows by id, then `Shipyard` rows by pilot id, then `PilotState`. Never take an earlier lock while holding a later one.
- Ship and alloy changes write `FleetLedger` rows in the same transaction. Unique keys make a repeat impossible.
- `requestKey` makes smelt, build, raid and launch safe to retry.

## Later stages
Middle and outer rings, shared syndicate land, allied reinforcements, scouts, bigger ships.
