# Spec Delta

## MODIFIED Requirements

### Requirement: The title of an existing entry switches its kind
The sheet of an existing task, habit, day note or idea SHALL offer `Task`, `Habit`, `Note` and `Idea` in its title and open the form of the chosen kind in place, filled in with what both kinds have. Source: `docs/design-reference.md`, Task sheet.

#### Scenario: A new entry
- **WHEN** the editor of a new note is opened
- **THEN** its title has no switch

#### Scenario: Another kind
- **GIVEN** the sheet of a saved task with a note
- **WHEN** `Note` is chosen in the title
- **THEN** the note editor holds the title on the first line and the note below it

#### Scenario: A weekly task
- **GIVEN** a task that repeats every Monday and Thursday
- **WHEN** it is turned into a habit
- **THEN** the habit has the days Monday and Thursday

#### Scenario: A note becomes an idea
- **GIVEN** the editor of a saved day note
- **WHEN** `Idea` is chosen in the title and `Save` is tapped
- **THEN** the text is an idea of today and the note is gone from its day

#### Scenario: The timer runs
- **GIVEN** a task with a running timer
- **WHEN** the switch is opened
- **THEN** the other kinds cannot be chosen
