# Mining and energy per parish (0.16.0, 2026-12-25)

A collapsed section in the parish panel with what DGEG's register has inside the parish: mining concessions, prospecting
areas (both with status, minerals and hectares), wind turbines and solar plants (with or without an operating licence).

## Source and licence

DGEG's feature services, listed on dados.gov.pt as CC BY and stating "CC BY 4.0" in their own capabilities (`Fees`):

| Data | Service | Features, 2026-12-25 |
|---|---|---|
| [Concessões Mineiras](https://dados.gov.pt/pt/datasets/6543c38db801ee975665fca1/) | `CMDP` | 175 |
| [Prospeção e Pesquisa de Depósitos Minerais](https://dados.gov.pt/pt/datasets/6543c38d28db2f479565fca4/) | `PPDP` | 34 |
| [Centrais Eólicas](https://dados.gov.pt/pt/datasets/6543c38d72bf0d20fa65fca2/) (one per turbine) | `CE` | 2,886 |
| [Centrais Solares](https://dados.gov.pt/pt/datasets/6543c38dd776fc609a65fca4/) (one per block of panels) | `CS` | 751 |

`make energy-fetch` refreshes them. The fetch stops if the licence text changes or the number received differs from the
number announced. The services also name people (technical directors) and holders: those fields are dropped on arrival.

## How it is counted

- An area belongs to every parish it covers by half a hectare or more, in hectares and as a share of the parish.
- A turbine belongs to the parish its centre is in. 3 of 2,886 fall outside every parish of CAOP 2025.
- A solar plant is one licence process, whatever its number of blocks. Batteries, substations and turbines listed among
  the solar plants are left out. 15 blocks have self-crossing outlines, which are repaired.
- "With a production licence only" = DGEG lists a production licence and no operating licence. That doesn't mean "not built":
  of the 407 turbines in this group, 162 have production licences from 1998-2014, and farms that have run for years are among
  them. The note in the section says so. A record without a production licence stops the build.

Result: mining or prospecting in 321 parishes, turbines in 373, solar plants in 275; 817 of 3,049 parishes have something.
Checked against known places: the Barroso lithium mine (Covas do Barroso and Dornelas, Boticas) and the large solar plant
in Vaqueiros (Alcoutim).

## What it doesn't say

Whether anybody works in a mining area; what stands just across the parish border; quarries; power lines. The section says so.

## Not done

A layer on the map (areas and turbine points): the data has the geometry for it. RAN (agricultural reserve) is also CC BY on
dados.gov.pt. APA's flood maps still have no licence there ("notspecified").
