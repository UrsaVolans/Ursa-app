# Design

## Context

The summary panel is moved by a script frame by frame, because the caption, the landscape and the bent edge of the glass follow its place. The sheets were moved by CSS animations of a fixed duration, which cannot take the speed of a finger and cannot be caught.

## Goals / Non-Goals

**Goals:** the same way takes the same time everywhere; no jump of speed at a tap, at a release and at a turn.

**Non-Goals:** no overshoot, no new library, no change of what a gesture opens.

## Decisions

- **A critically damped spring, computed in `lib/glide.ts`**, instead of a duration with an easing: only a spring can start with a given speed. It never passes its goal, because under a sheet a gap would open; a throw that is too fast for the rest of the way makes it stiffer.
- **Response 300 ms:** a full way looks finished after about 320 ms, the approved time of the sheets and of Spheres.
- **The sheets run the spring as keyframes of the Web Animations API.** Released Safari keeps the CSS easing `linear()` on the main thread (WebKit bug 312407), and that bug does not concern keyframes with even steps. This follows from the report; it was not measured on a phone.
- **The panel stays a script:** the same function gives its place in every frame. Sizes are read before anything is written.
- **A sheet stays mounted by its own state while it leaves**, instead of the end of a CSS animation that Radix waits for.
- **The panel does not stretch past its ends:** below the summary a seam of the landscape would show.

## Risks / Trade-offs

- [The feeling of a gesture cannot be judged with a mouse] → the owner tries it on a phone before the merge; the spring is one constant.
- [A sheet leaves a little later than before] → it is out of sight after about 230 ms, the backdrop fades with it.
