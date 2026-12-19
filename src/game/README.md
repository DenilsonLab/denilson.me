# Globo de Feria

A 15-minute pixel-art adventure about building a balloon for a town fair. There is no
violence: the player explores, mixes elements, solves small physics puzzles and helps
neighbours. The game is served at `/juego` and `/en/game`. Its code is a separate chunk
that loads only after the visitor presses "Jugar" / "Play".

## Folders

| Folder       | Responsibility                                                                                                                 |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------ |
| `engine/`    | Fixed-timestep loop with accumulator, keyboard/pointer/touch input, FNV-1a hash and seeded PRNG.                               |
| `physics/`   | Position-based dynamics: circles and boxes, spatial hash, distance/rope/pressure constraints, friction, buoyancy, wind, sleep. |
| `world/`     | Zone definitions (one screen each) and the zone manager that keeps only the active zone in physics.                            |
| `alchemy/`   | Item catalogue with elemental tags, the mixer (recipes → tag rules → hash fallback) and balloon assembly.                      |
| `npcs/`      | The nine neighbours (routines, needs, trades, lines) and their simulation (relationships, memory, prices).                     |
| `narrative/` | Strings in both languages, the ending state encoder and the epilogue assembler.                                                |
| `render/`    | Procedural pixel-art sprites (sprite-sheet support included), palette and the canvas renderer, including the debug overlay.    |
| `game/`      | The `Game` orchestrator, the player controller and the soft-body balloon.                                                      |
| `ui/`        | React HUD, inventory, dialogs, mixing table, assembly bench, ending screen and debug panel.                                    |

The modules use relative imports with `.ts` extensions and avoid enums and parameter
properties. Node can therefore run them directly, and `tests/game.test.mjs` plays full
days headlessly.

## Loop and time

- The simulation advances in fixed 1/120 s steps from an accumulator, with at most 8 steps
  per frame. Rendering interpolates between the last two positions.
- The fair day runs from 08:00 to 20:00 in 15 real minutes, so one game hour lasts 75 s.
- Events:
  - 10:00 Michi steals something shiny.
  - 13:00 rain raises the creek.
  - 15:00 wind picks up on the hill.
  - 16:00 the stage stairs open and presentations become possible.
  - 18:00 friends walk to the hill.
  - 19:00 the exhibition.
- The game pauses while a dialog is open and when the tab is hidden.

## Zones and simulation levels

The five zones, from left to right, are huerta, arroyo, taller (the start), plaza and colina.

- **Active zone:** owns a `PhysicsWorld` with tiles, water and wind regions, loose items,
  the bridge, the trampolines and the balloon.
- **Other zones:** are stored as plain data: loose item positions, dispenser cooldowns and
  chaos. They are updated by `ZoneManager.tickAbstract`, where chaos relaxes towards an
  hour- and flag-dependent baseline.
- **NPCs in another zone:** hop one zone every 0.08 game hours. An NPC that arrives in the
  player's zone appears at the edge and walks in.

## Physics puzzles

| Obstacle               | Solutions                                                                                                                    |
| ---------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| Creek (strong current) | Mara's canoe (paid, free once she is fed). A rope bridge: 12 planks on distance constraints. A raft that floats by buoyancy. |
| Ceibo branch           | Lalo's ladder (once he gets a jar), or a trampoline built from an elastic item on the branch frame.                          |
| Hill wall (48 px)      | Tito's rope ladder, Don Aurelio's cart (after you bring him a light), the 16:00 stairs, or a trampoline.                     |

The balloon is a pressurised ring of particles with a basket on ropes, tethered to a stake.
Its lift, stiffness and wind response come from the assembled parts. The launch height is
measured by the simulation.

## NPC memory

- Talking (once per game hour), gifts, purchases, sales and rides are remembered and move
  the relationship.
- A heavy item crashing within about 64 px of an NPC is remembered as chaos (−3, at most
  once every 8 s). A chaos memory from the last 1.5 game hours earns a side-eye in the
  NPC's greeting.
- Mara only ferries people she trusts (relationship ≥ 15), and not in the rain unless you
  are close friends. Aurelio lends the cart after the light favour, or to close friends.

## Alchemy

1. **Explicit recipes**: an exact multiset of ingredients, for example `agua + brasa → vapor`.
2. **Tag rules**: the ingredients' tags (heat, wet, light, elastic, air, sweet, fiber,
   earth) are summed and the first matching rule wins, for example
   `heat ≥ 2 ∧ wet ≥ 2 → vapor denso`.
3. **Deterministic fallback**: `FNV-1a(sorted ingredients) mod |rare pool|` picks a rare
   curiosity. The same mix gives the same result on every run.

## Endings

`narrative/state.ts` encodes the state at the end of the day as a mixed-radix number.

| Axis                       | Values | Count |
| -------------------------- | ------ | ----- |
| Relationship tier × 9 NPCs | 3      | 3⁹    |
| Presented                  | 2      | 2     |
| Lift                       | 4      | 4     |
| Stability                  | 3      | 3     |
| Light                      | 3      | 3     |
| Colour                     | 5      | 5     |
| Chaos tier × 5 zones       | 3      | 3⁵    |
| Economy (buttons left)     | 3      | 3     |
| Style                      | 4      | 4     |
| Timing                     | 3      | 3     |

The number of combinations is:

```
N = 3⁹ · (2·4·3·3·5) · 3⁵ · 3 · 4 · 3
  = 19 683 · 360 · 243 · 36
  = 61 987 278 240
```

Each ending's index is

```
index = Σ dᵢ · Π_{j<i} rⱼ
```

where `dᵢ` is the value of axis `i` and `rⱼ` is the number of values of axis `j`.

The index is written as 8 Crockford base-32 symbols plus a weighted check symbol, for
example `GLB-0YF0-72JE-6`. `decodeEnding` reverses the process, and the tests check the
round trip. Some combinations cannot occur; for example, a balloon that was not presented
has no lift tier.

The epilogue does not use pre-written scenes. It is assembled from parts:

- **Title:** built from the balloon's lift, colour and light tiers.
- **Verdict:** combines the measured altitude with a score from the balloon's stats.
- **Causes:** the four heaviest logged decisions, each written as "Because X, Y".
- **Cameos:** the NPCs who are close friends or who reached the hill.
- **Chaos line:** describes how much chaos the town ended with.
- **Style:** the dominant score among ingenuity, community and improvisation, or balance
  when they are within 20 % of each other.

The endings a device has found are saved in `localStorage`.

## Mobile: arcade mode

On touch devices and screens up to 760 px wide the game opens as a full-viewport arcade
cabinet: the page scroll is locked, the screen scales to fill the space, the bag becomes an
8-column row and big touch buttons appear (walk, jump, use, grab, drop, recipes). In
landscape the movement pad sits left of the screen and the actions on the right. The X
button pauses the game and returns to the page; the full-screen button reopens the cabinet.

## Debug

Press <kbd>F3</kbd> or <kbd>`</kbd>, or use the bug button. The debug view shows:

- The spatial-hash cells, AABBs (awake, sleeping and static), contact normals and
  constraints.
- The water and wind regions.
- The NPCs' targets.
- A panel with FPS, step time, chaos per zone, which zones are simulated in physics and
  which abstractly, and each NPC's zone, relationship, tier, need and memory size.
- A "+1 hour" button to move the clock forward.

## Sprites

`render/sprites.ts` builds every sprite from character masks and adds the ink outline
automatically. `SpriteSheet` loads a real sheet (frames laid out left to right, then top to
bottom) and draws it with the same calls, so the placeholders can be replaced one at a time.
