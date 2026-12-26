# today Specification

## Purpose

The tasks of a day on Today: when each of them stands, which part of the day it belongs to and where Timeline shows it.

## Requirements

### Requirement: A task may have a time
The task sheet SHALL offer a time as the fifth segment of `Part of day`, after `Any time`; a tap on it opens the time picker of the phone. Source: `docs/design-reference.md`, Task sheet.

#### Scenario: Setting a time
- **GIVEN** a task of today in `Evening`
- **WHEN** the time 14:30 is chosen and the sheet is saved
- **THEN** the task has the time 14:30, and the reopened sheet shows `14:30` as the chosen segment under the heading `Day · 14:30`

#### Scenario: Cancelling
- **WHEN** a time is chosen and the sheet is closed with `Cancel`
- **THEN** the task has no time

### Requirement: The time chooses the part of the day
A task with a time SHALL belong to the part of the day of that time: Morning until 12:00, Day until 18:00, then Evening until the day ends at 04:00 in Finland. Source: `docs/design-spec.md` 3.1.

#### Scenario: Borders of the parts
- **WHEN** tasks get the times 11:59, 12:00, 17:59 and 18:00
- **THEN** they stand in `Morning`, `Day`, `Day` and `Evening`

#### Scenario: After midnight
- **WHEN** a task gets the time 01:00
- **THEN** it stands in `Evening` of its date, because a new day starts at 04:00 in Finland

### Requirement: Choosing a part clears the time
Choosing `Morning`, `Day`, `Evening` or `Any time` for a task with a time SHALL clear the time and set that part, in the sheet and by dragging the task to another part on Today. Source: `docs/design-spec.md` 3.2.

#### Scenario: Another segment
- **GIVEN** a task at 14:30
- **WHEN** `Evening` is chosen and the sheet is saved
- **THEN** the task stands in `Evening` and has no time

#### Scenario: Dragging to another part
- **GIVEN** a task at 14:30 in `Day`
- **WHEN** it is dropped in `Morning`
- **THEN** it has no time

#### Scenario: Dragging within the same part
- **GIVEN** a task at 14:30 in `Day`
- **WHEN** it is dropped at another place of `Day`
- **THEN** it keeps the time 14:30

### Requirement: A time needs a date
A task without a date SHALL have no time. Source: `docs/design-reference.md`, Task sheet.

#### Scenario: A time on an undated task
- **GIVEN** a task without a date
- **WHEN** a time is chosen in the sheet
- **THEN** the date becomes today

#### Scenario: Removing the date
- **GIVEN** a task at 14:30
- **WHEN** it is moved to Inbox or its date is removed
- **THEN** it has no time and keeps its part of the day

### Requirement: Carry-over drops the time
An unfinished task carried over to a new day SHALL keep its part of the day and lose its time. Source: `docs/tech-spec.md` 3.3, auto-carry-over.

#### Scenario: A missed appointment
- **GIVEN** an open task of yesterday at 14:30
- **WHEN** the application is opened after 04:00 in Finland
- **THEN** the task stands today in `Day` without a time

### Requirement: A series keeps its time
A repeating task SHALL have its time on every occurrence, and a changed time SHALL ask `Only this time` or `This and future`, as the other fields do. Source: `docs/design-spec.md` 3.2, Repeats.

#### Scenario: Only this time
- **GIVEN** a weekly task at 10:00
- **WHEN** one occurrence is moved to 11:00 with `Only this time`
- **THEN** that day has a task at 11:00 and the later occurrences stay at 10:00

#### Scenario: This and future
- **GIVEN** a weekly task at 10:00 with past occurrences
- **WHEN** the time becomes 11:00 with `This and future`
- **THEN** this and the later occurrences are at 11:00 and the past ones stay at 10:00

### Requirement: Timeline orders appointments by time
Timeline SHALL show an open task with a time on the thread with its time, in its part of the day, by time and ahead of the open rows without one. Source: `docs/design-reference.md`, Today, Timeline.

#### Scenario: Two appointments and a task
- **GIVEN** it is 09:00 and open tasks of `Day` are one without a time, one at 16:00 and one at 14:30
- **WHEN** Timeline is opened
- **THEN** under `Day` they stand in the order 14:30, 16:00, without a time

#### Scenario: Completed
- **WHEN** a task at 14:30 was completed at 15:10
- **THEN** it stands above `Now` at 15:10

### Requirement: A passed time stays ahead until done
On today, an open task whose time has passed SHALL stay below `Now` with its time. Source: `docs/design-spec.md` 3.1, Below "Now".

#### Scenario: An appointment not marked
- **GIVEN** it is 15:00 in Finland and an open task has the time 14:30
- **WHEN** Timeline is opened
- **THEN** the task stands below `Now` with the time 14:30

### Requirement: Timeline opens with the next appointment
On today, Timeline SHALL open with `Now` and, where the screen has room for both, the next appointment in view. Source: `docs/design-reference.md`, Today, Timeline.

#### Scenario: Opening in the middle of a day
- **GIVEN** it is 13:00 in Finland, rows stand above `Now` and an open task has the time 14:30
- **WHEN** Timeline is opened
- **THEN** `Now` and the task at 14:30 are both visible

### Requirement: The row names the time
The caption of a task with a time SHALL name the time in the place of the part of the day, in every grouping. Source: `docs/design-reference.md`, Today, Caption.

#### Scenario: Parts of the day
- **GIVEN** a task of the sphere `Home` at 14:30
- **WHEN** Today is grouped by parts of the day
- **THEN** its caption reads `Home · 14:30`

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
