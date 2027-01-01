# Garden notebook: facts and sources

Every page in the field notebook pairs a fact about plants on Earth with what the same idea does in the garden. The text is in `src/lib/garden/journal.ts`. Checked on 2027-01-01.

How each source was read:

- **Page**: the linked page itself was opened and says this.
- **Paper**: the linked site refuses automated readers, so the same paper was read through Europe PMC (abstract, and full text where noted).
- **Second source**: the linked page does not cover the whole sentence, and the rest was checked on the page named here.

| Notebook page | What was checked | Source | How |
|---|---|---|---|
| A seed wakes up by drinking | Seeds take in water to start; they need oxygen; waterlogged seeds swell but fail | University of Minnesota, Seed Physiology | Page |
| | Swelling breaks the coat and the root comes first. Rice can sprout without oxygen, so the text says "most seeds" | Wikipedia, Germination | Second source |
| Roots need air | Plant pillows of clay on the space station balance water and air at the roots | NASA, Growing Plants in Space | Page |
| Somebody has to visit the flowers | Three out of four crops with fruit or seeds depend at least partly on pollinators | FAO | Page |
| Plants measure the night | Chrysanthemums flower when nights are long, and the unbroken dark is what counts | Oregon State University Extension | Page |
| Water climbs up and floats away | Roots take water up and it evaporates from the leaves | NOAA, Water Cycle | Page |
| | Most of it leaves through pores called stomata | Wikipedia, Transpiration | Second source |
| Why space gardens glow pink | Plants reflect green and use more red and blue, so NASA's lamps look pink | NASA, Growing Plants in Space | Page |
| The green comes from the soil | Nitrogen is in chlorophyll; short of it, leaves turn pale or yellow | University of Georgia Extension (search summary only, the page refuses automated readers) and Wikipedia, Nitrogen deficiency | Second source |
| Corn used to be a wild grass | Mexican farmers began collecting teosinte seed nine thousand years ago | eLife 2015, 05861 | Paper, abstract |
| Six vegetables, one species | All six are *Brassica oleracea* | Mabry and others, 2021 | Paper, abstract |
| Mixed parents, bigger plants | Hybrid vigour in maize; Darwin recorded weaker self-pollinated and stronger crossed corn | eLife 2015, 05861 | Paper, full text |
| A vine can make a spring | A ribbon of cells shrinks unevenly and coils the cucumber tendril; pulling overwinds it | Harvey Mudd College | Page |
| The angle most plants agree on | New leaves at the shoot tip sit about 137.5 degrees apart in most vascular plants; the reason is not settled | Okabe, Scientific Reports 2015 | Paper, full text |

Before release, a person should open the University of Georgia page once by hand.

## What the garden side claims

The second half of each page describes the engine, so it has to match `src/lib/hydroponics/config.ts` and `engine.ts`. If the balance changes, change the sentence too:

| Sentence | Where it comes from |
|---|---|
| Lamp beds finish 15% sooner | indoor growth multiplier |
| Sunlit beds take 20% longer and give 25% more | outdoor growth and yield multipliers |
| Summer seeds finish soonest and give most, winter is slowest | season table, outdoor beds only |
| Sprinklers cut 5% a level | `irrigation`, 3 levels |
| Grow lamps improve quality odds | `grow_lights`, 3 levels, every bed in the dome |
| Rich soil adds 8% a level | `soil`, 3 levels |
| Hybrid Seeds adds 2 to the base harvest | research `gen4` |

Left out on purpose because the engine does nothing with them today: cameras, automation, the three security researches, `log3`, and the harvester and security roles. The garden does not sell them.
