# calendar Specification

## Purpose

The views of the Calendar opened from the date on Today, and what each of them shows of a day.

## Requirements

### Requirement: The Calendar shows a week
The Calendar SHALL offer `Week` beside `Month`: seven cards from Monday to Sunday, with controls for the previous and the next week. Source: `docs/design-spec.md` 3.3.

#### Scenario: The present week
- **WHEN** `Week` is chosen while today is selected
- **THEN** the seven days of the present week are shown, with today marked and selected; a new day starts at 04:00 in Finland

#### Scenario: Opened again
- **GIVEN** a day chosen in `Week`
- **WHEN** the Calendar is opened again
- **THEN** it shows `Week` with that day selected

#### Scenario: Back to the present week
- **GIVEN** another week is shown
- **WHEN** `Today` is tapped
- **THEN** the present week is shown and today is selected

### Requirement: A card shows the tasks and the load of its day
A card SHALL show the first tasks of the day in the order of its parts, those with a time first, the number of the others, and a line measured by the fullest day of the week. Source: `docs/design-spec.md` 3.3.

#### Scenario: Two days compared
- **GIVEN** one day with six tasks, the most of its week, and one with three
- **WHEN** the week is shown
- **THEN** the line of the second day is half as long, and the first card names three tasks and `+3 more`

#### Scenario: A repeating task
- **GIVEN** a task that repeats every Monday and Thursday
- **WHEN** the week is shown
- **THEN** it counts on both days

#### Scenario: An empty day
- **WHEN** a day has no tasks
- **THEN** its card says so and has no line

### Requirement: A card opens its day
A tap on a card SHALL close the Calendar and show that day on Today. Source: `docs/design-spec.md` 3.3.

#### Scenario: Opening a day
- **WHEN** a card is tapped
- **THEN** Today shows that day
