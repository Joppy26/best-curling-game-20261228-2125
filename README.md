# Aurora Sheet — Night Curling

[![make.fun · best-curling-game-20261228-2125](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![rank](https://make.fun/badge/best-curling-game-20261228-2125/Joppy26/best-curling-game-20261228-2125/rank.svg)](https://make.fun/bounty/best-curling-game-20261228-2125/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![reward](https://make.fun/badge/best-curling-game-20261228-2125/Joppy26/best-curling-game-20261228-2125/reward.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)

A complete curling match under the northern lights: you skip the Amber stones
against the Teal AI over 4 ends, 6 stones per team per end. The hammer (last
stone) goes to the team that did not score; a blank end keeps the hammer.
Only one team scores per end — every stone closer to the button than the
opponent's best counts.

## How to play

- **Aim** with the mouse. The dotted preview bends with your chosen curl and
  the ring marks where the stone would stop with no contact.
- **Curl**: Q / A for in-turn, E / D for out-turn (or click the curl buttons).
- **Weight**: hold Space or the mouse button to charge the weight meter,
  release to deliver. Guard, draw, hit-and-roll and take-out weights are
  labelled on the meter.
- **Sweep**: while your stone slides, hold Space / mouse or wiggle the mouse.
  Sweeping extends the slide and straightens the curl — watch the brush trail.
- Stones that stop short of the far hog line, cross the back line, or leave
  the sheet are removed. Take-outs, raises and freezes all work through real
  stone-on-stone collisions.
- **F** fast-forwards, **P** pauses, **H** shows help, **R** restarts the match.

The AI reads the house: it draws behind guards, guards its shot stone, and
throws take-out weight at your counting stone when it is exposed.

## Run it

Static files, no build step, no network: serve `game/` with any static server
(`node serve.ts`, then open the printed local address) and play in Chrome.
