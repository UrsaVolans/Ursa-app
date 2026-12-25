# agent-access Specification

## Purpose

What an agent connected over MCP can read and change in the tasks of the owner, and under which rules.

## Requirements

### Requirement: Agents read the time of a task
A task returned to an agent SHALL carry its time when it has one. Source: `docs/tech-spec.md`, MCP.

#### Scenario: Reading a day
- **GIVEN** a task at 14:30
- **WHEN** an agent calls `get_day` for its date
- **THEN** the task has the time `14:30` and the part `Day`

### Requirement: Agents set and clear the time
`add_task` and `move_task` SHALL accept an optional time under the rules of the task sheet: the time chooses the part, a part without a time clears it. Source: `docs/tech-spec.md`, MCP.

#### Scenario: Setting
- **WHEN** an agent with write access adds a task with a date and the time 14:30
- **THEN** the task stands in `Day` at 14:30

#### Scenario: Clearing by a part
- **GIVEN** a task at 14:30
- **WHEN** an agent moves it to the part `evening`
- **THEN** it stands in `Evening` without a time

#### Scenario: Moving to another day
- **GIVEN** a task at 14:30
- **WHEN** an agent moves it to another date and names neither a part nor a time
- **THEN** it keeps the time 14:30

#### Scenario: Contradiction
- **WHEN** an agent passes a time together with a part that does not contain it, or a time for a task that has no date
- **THEN** the call is refused with an explanation and nothing changes
