## Summary

<!-- What was done and why. Keep it short and factual. -->

Closes #<number>  <!-- Use "Refs #<number>" if the task is only partly done. -->

## Not done

<!-- What was left out and why. Write "Nothing" if the task is complete. -->

## How to verify

<!-- Steps to check the change. For visual changes, attach screenshots at 390 px width. -->

## Checklist

- [ ] `bun run lint`, `bun run typecheck` and the relevant tests pass
- [ ] Sizes and colors come only from design tokens
- [ ] If behavior, UI, or schema changed, the relevant spec in `docs/` is updated in place (no duplicate facts, historical notes, or reference images)
- [ ] A feature or a change of documented behavior has its OpenSpec change with `x-issue`, archived in the last commit of this pull request, and `bun run check:specs:ci` passes (otherwise: not applicable)
- [ ] No secrets and no real personal data
- [ ] The issue label is set to `status: in review`
