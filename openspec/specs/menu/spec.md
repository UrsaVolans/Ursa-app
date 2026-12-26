# menu Specification

## Purpose

What stands in Menu, the door to the parts of the application that have no tab of their own, and what a tap on it does.

## Requirements

### Requirement: Working parts are tiles
Menu SHALL show each working part as a tile, `Habits`, `Inbox`, `Idea catcher` and `Notes`, and SHALL only name the planned ones. Source: `docs/design-reference.md`, Menu.

#### Scenario: Everything is shown
- **WHEN** Menu is opened with no item hidden
- **THEN** there are four tiles, and the planned parts stand below them without being buttons

### Requirement: A tile opens its part
A tap on `Habits`, `Idea catcher` or `Notes` SHALL open its screen, and on `Inbox` its sheet over Menu. Source: `docs/design-reference.md`, Menu.

#### Scenario: Habits
- **WHEN** `Habits` is tapped and then `Back`
- **THEN** all habits were open and Menu is shown again

#### Scenario: Inbox
- **WHEN** `Inbox` is tapped
- **THEN** its sheet opens over Menu

### Requirement: Hidden items leave Menu
An item switched off in Menu items SHALL NOT be shown in Menu, and its data SHALL stay. Source: `docs/design-reference.md`, Menu items.

#### Scenario: A hidden tile
- **GIVEN** `Inbox` is switched off
- **WHEN** Menu is opened
- **THEN** three tiles are shown without a gap

#### Scenario: Everything is hidden
- **GIVEN** every item is switched off
- **WHEN** Menu is opened
- **THEN** one card says so and leads to Settings
