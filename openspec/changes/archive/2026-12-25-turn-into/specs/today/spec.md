# Spec Delta

## ADDED Requirements

### Requirement: The title of an existing entry switches its kind
The sheet of an existing task, habit or day note SHALL offer `Task`, `Habit` and `Note` in its title and open the form of the chosen kind in place, filled in with what both kinds have. Source: `docs/design-reference.md`, Task sheet.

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

#### Scenario: The timer runs
- **GIVEN** a task with a running timer
- **WHEN** the switch is opened
- **THEN** the other kinds cannot be chosen

### Requirement: Nothing changes before Save
Choosing another kind SHALL NOT change any record until `Save`. Source: `docs/design-spec.md` 3.2.

#### Scenario: Cancelling
- **GIVEN** the sheet of a task with `Note` chosen
- **WHEN** `Cancel` is tapped
- **THEN** the task is as it was and there is no note

#### Scenario: Back to the first kind
- **GIVEN** the sheet of a task with `Habit` chosen
- **WHEN** `Task` is chosen
- **THEN** the form of the task is shown with its note

### Requirement: The new entry starts today
`Save` SHALL make the new entry on today, a day that starts at 04:00 in Finland, and take the old one off its list. Source: `docs/design-spec.md` 3.2.

#### Scenario: A habit becomes a task
- **WHEN** a habit is turned into a task
- **THEN** the task stands on today, and the habit is in the archive with its marks

#### Scenario: A note becomes a task
- **WHEN** a day note is turned into a task
- **THEN** the task stands on today and the note is gone from its day

### Requirement: The past stays
Records of past days SHALL keep their time and marks. Source: `docs/tech-spec.md` 3.3.

#### Scenario: A task with spent time
- **GIVEN** an open task with spent time
- **WHEN** it is turned into a habit
- **THEN** it leaves the lists and its minutes stay in the totals

#### Scenario: A repeating task
- **GIVEN** a repeating task without a mark or time today
- **WHEN** it is turned into another kind
- **THEN** it ends the day before and its earlier days are unchanged

#### Scenario: A completed task
- **WHEN** a completed task is turned into another kind
- **THEN** it stays completed on its day

### Requirement: Text that a habit cannot keep is announced
The habit form SHALL warn before `Save` when the entry has more text than a name. Source: `docs/design-reference.md`, Task sheet.

#### Scenario: A task with a note
- **WHEN** `Habit` is chosen for a task with a note
- **THEN** the form says that the rest of the text will not be kept

### Requirement: Turning an entry is one step
Both records SHALL be written together or not at all, and `Undo` SHALL bring the old entry back and remove the new one. Source: `docs/tech-spec.md` 3.3.

#### Scenario: Undo
- **GIVEN** a task just turned into a note
- **WHEN** `Undo` is tapped
- **THEN** the task is back and the note is gone

#### Scenario: Changed on another device
- **GIVEN** a task that was changed on another device after its sheet was opened
- **WHEN** it is turned into a habit
- **THEN** nothing is written and the newer version is shown
