## Purpose

How the summary panels of Today, Projects and Spheres, the bottom sheets and the menu of a sphere move and answer the finger.

## ADDED Requirements

### Requirement: One movement
The summary panels, the bottom sheets and the menu of a sphere SHALL open and close with the same movement, which starts without a jump and never passes its end. Source: `docs/design-reference.md`, Motion.

#### Scenario: Ways of different length
- **WHEN** a short and a tall sheet open after a tap
- **THEN** both start from rest and look finished after the same time

#### Scenario: Reduce Motion
- **GIVEN** Reduce Motion is on
- **WHEN** a sheet opens or closes
- **THEN** it changes at once and still follows the finger

### Requirement: The movement goes on with the speed of the finger
A panel or a sheet that is let go SHALL continue with the speed of the finger. A flick decides the direction, otherwise the place does. Source: `docs/design-reference.md`, Motion.

#### Scenario: A flick
- **WHEN** the handle of a sheet is pulled down fast and let go after a short way
- **THEN** the sheet closes, and sooner than after a tap

#### Scenario: A pull that stopped
- **WHEN** the handle is pulled down fast for a short way, held still and let go
- **THEN** the panel or the sheet returns to its place

#### Scenario: A flick back
- **GIVEN** a sheet pulled down far enough to close
- **WHEN** it is flicked up
- **THEN** it stays open

### Requirement: A sheet answers the finger at any moment
A sheet SHALL follow the finger from the place where it is, also while it comes in, and its backdrop SHALL lighten with its way. Source: `docs/design-reference.md`, Motion.

#### Scenario: Caught while it comes in
- **WHEN** the handle is pulled before the sheet has arrived
- **THEN** the sheet stops under the finger and, let go, continues to its place from there

#### Scenario: Pulled up
- **WHEN** an open sheet is pulled up
- **THEN** its top edge rises a little and its lower edge stays

#### Scenario: Backdrop
- **WHEN** a sheet is pulled down and held
- **THEN** the backdrop is lighter than under the open sheet
