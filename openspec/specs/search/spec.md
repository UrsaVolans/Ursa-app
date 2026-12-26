# search Specification

## Purpose

Finding an entry by its words anywhere in the application and returning from it to the same results.

## Requirements

### Requirement: One field searches the whole application
Menu SHALL offer a search over tasks, habits, projects, project notes and day notes. Every word of the query SHALL be found in the name or the text of an entry, in any order. Source: `docs/design-spec.md` 2.

#### Scenario: Words in any order
- **GIVEN** a task `Buy wool` with the note `for the blue coat`
- **WHEN** `coat buy` is searched for
- **THEN** the task is found, and a task `Buy bread` is not

#### Scenario: Case and accents
- **WHEN** `kasityo` is searched for
- **THEN** an entry `Käsityöt` is found

#### Scenario: One letter
- **WHEN** a single letter is typed
- **THEN** nothing is searched for

#### Scenario: Nothing found
- **WHEN** no entry has the words
- **THEN** the screen says that nothing was found

### Requirement: Results stand by section
Results SHALL stand in sections by kind; in a section the current entries come before completed, archived and closed ones. Source: `docs/design-spec.md` 2.

#### Scenario: A long section
- **GIVEN** eight tasks with the word
- **WHEN** it is searched for
- **THEN** the first five are shown, and `Show all 8` shows the others

#### Scenario: A completed task
- **GIVEN** an open and a completed task with the word
- **WHEN** it is searched for
- **THEN** the open one stands first

### Requirement: A result leads to its entry and back
A task and a day note SHALL open their sheet over the results; a habit and a project SHALL open their page, and a project note `History` of its project. `Back` SHALL return to the same results. Source: `docs/design-spec.md` 2.

#### Scenario: A project note
- **WHEN** a project note is tapped and then `Back`
- **THEN** `History` of the project was open, and the results are shown again with the same query

#### Scenario: A task
- **WHEN** a task is tapped and its sheet is closed
- **THEN** the results are shown with the same query

#### Scenario: Opened anew
- **WHEN** the search is left with `Back` and opened from Menu again
- **THEN** the field is empty

### Requirement: Ideas are searched too
The search SHALL find ideas by their whole text in a section of their own and open a found one in its sheet over the results. A grown idea SHALL stand after those that wait. Source: `docs/design-spec.md` 2.

#### Scenario: An idea
- **GIVEN** an idea `Second reading corner`
- **WHEN** `corner second` is searched for and the result is tapped
- **THEN** the sheet of the idea is opened over the results
