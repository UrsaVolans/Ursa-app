# Spec Delta

## ADDED Requirements

### Requirement: Ideas are searched too
The search SHALL find ideas by their whole text in a section of their own and open a found one in its sheet over the results. A grown idea SHALL stand after those that wait. Source: `docs/design-spec.md` 2.

#### Scenario: An idea
- **GIVEN** an idea `Second reading corner`
- **WHEN** `corner second` is searched for and the result is tapped
- **THEN** the sheet of the idea is opened over the results
