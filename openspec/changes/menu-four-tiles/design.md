# Design

## Context

The sheet sent a message to GitHub Issues through a server function with a token of its own.

## Goals / Non-Goals

**Goals:** nothing of the sheet stays in the code, the settings or the documents.

**Non-Goals:** no replacement inside the application.

## Decisions

- **The sheet goes with the tile.** Hiding only the tile was rejected: code that cannot be opened and a token that is not used would remain.
- **A hidden `Idea or bug` needs no migration.** The list of hidden items on a device ignores names it does not know.
- **`FormHead` loses `local`.** Only this sheet used it.

## Risks / Trade-offs

- [The token stays among the secrets of the server] → it has no effect; the owner is told that it can be deleted there and on GitHub.
