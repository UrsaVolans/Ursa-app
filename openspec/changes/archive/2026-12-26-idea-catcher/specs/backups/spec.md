# Spec Delta

## ADDED Requirements

### Requirement: The backup file carries ideas
"Download backup" SHALL include every idea with what it has become, and "Upload from file" SHALL restore it. Source: `docs/tech-spec.md` 5.

#### Scenario: Round trip
- **GIVEN** an idea that has become a task
- **WHEN** the data is downloaded, erased and uploaded again
- **THEN** the idea is under `Grown` and leads to the task

#### Scenario: An older file
- **WHEN** a file without ideas is uploaded
- **THEN** its records are restored and the ideas in the application stay

#### Scenario: A broken idea
- **WHEN** an idea in the file has no text
- **THEN** it is skipped and the rest of the file is restored
