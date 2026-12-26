# ideas Specification

## Purpose

Catching an idea that is not a task yet, finding it again and letting it grow into a task or a project.

## Requirements

### Requirement: An idea is caught with one button
Quick add SHALL save its text as an idea of today. On the screen of the Idea catcher this SHALL be the main button. Source: `docs/design-spec.md` 2.2.

#### Scenario: One idea of several lines
- **GIVEN** a text of two lines and the switch `One per line` off
- **WHEN** `Save idea` is tapped
- **THEN** there is one idea with both lines

#### Scenario: One idea per line
- **GIVEN** a text of two lines and the switch `One per line` on
- **WHEN** `2 ideas` is tapped
- **THEN** there are two ideas, and the first line stands above the second

### Requirement: Ideas stand by month
The Idea catcher SHALL list the ideas that wait by the month they were caught in, the newest first, with nothing to sort or count. Source: `docs/design-spec.md` 6.3.

#### Scenario: Two months
- **GIVEN** an idea of November and one of December
- **WHEN** the Idea catcher is opened
- **THEN** December stands above November, each with its idea

#### Scenario: No ideas
- **WHEN** there are no ideas
- **THEN** the screen says so and names `+`

### Requirement: One old idea a day comes back
Once a day the Idea catcher SHALL show one idea older than 30 days under `Remember this?`, the same on every device. An answer SHALL close the block until the next day, which starts at 04:00 in Finland. Source: `docs/design-spec.md` 6.3.

#### Scenario: Keep
- **GIVEN** an idea shown under `Remember this?`
- **WHEN** `Keep` is tapped
- **THEN** the idea stands in its month, no other is shown today, and it is not shown again for 30 days

#### Scenario: Only recent ideas
- **WHEN** every idea is younger than 30 days
- **THEN** there is no `Remember this?`

### Requirement: An idea becomes a task with one tap
`→ Task` SHALL make a task in Inbox with the first line as the title and the rest as the note, and SHALL offer `Undo`. Source: `docs/design-spec.md` 6.3.

#### Scenario: Text changed in the sheet
- **GIVEN** the sheet of an idea with a changed text
- **WHEN** `→ Task` is tapped
- **THEN** the task holds the changed text

#### Scenario: Undo
- **GIVEN** an idea just made into a task
- **WHEN** `Undo` is tapped
- **THEN** the idea waits in the list again and the task is gone

### Requirement: An idea becomes a project through its form
`→ Project` SHALL open New project with the first line as the name and the rest as the vision, and SHALL change nothing before `Create`. Source: `docs/design-spec.md` 6.3.

#### Scenario: Cancelled
- **GIVEN** New project opened from an idea
- **WHEN** `Cancel` is tapped
- **THEN** the idea waits in the list as before

#### Scenario: Created
- **GIVEN** New project opened from an idea
- **WHEN** `Create` is tapped
- **THEN** the project is opened and the idea stands under `Grown`

### Requirement: A grown idea leads to what it has become
An idea that has become something SHALL leave its month, stand under `Grown` and open the new entry. Source: `docs/design-spec.md` 6.3.

#### Scenario: A task
- **GIVEN** an idea that has become a task
- **WHEN** its row under `Grown` is tapped
- **THEN** the sheet of the task is opened

#### Scenario: The new entry was deleted
- **GIVEN** an idea whose task was deleted
- **WHEN** its row under `Grown` is tapped
- **THEN** the sheet of the idea is opened

### Requirement: A deleted idea can be brought back
`Delete idea` SHALL remove the idea at once and offer `Undo`. Source: `docs/design-reference.md`, Idea catcher.

#### Scenario: Undo
- **GIVEN** an idea just deleted
- **WHEN** `Undo` is tapped
- **THEN** the idea is back in its month with its text
