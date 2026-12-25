# Design

## Context

The application already loads whole collections and keeps them for all screens. Project notes are loaded per project on the project screen, but are a collection on the server.

## Goals / Non-Goals

**Goals:** results while typing, no new server code, the same words find Russian, Finnish and English text.

**Non-Goals:** no index in the database, no spelling corrections, no word forms.

## Decisions

- **Search in the browser over the loaded collections.** A search on the server was rejected: the records are few enough for one person, and typing would wait for the network.
- **Text is compared without case and accents**, so `kasityo` finds `Käsityö`. `й` and `и`, `ё` and `е` count as the same letters.
- **The query is kept by history entry**, as the places of the project screen, and is not written into the address: an address reaches server logs, and the query is private text.
- **A project note opens `History`** through the tab the next project screen starts with; the note is not opened itself, since its sheet belongs to that screen.

## Risks / Trade-offs

- [Very many records make typing slow] → results follow the field with a deferred value, and a section draws only its first results.
