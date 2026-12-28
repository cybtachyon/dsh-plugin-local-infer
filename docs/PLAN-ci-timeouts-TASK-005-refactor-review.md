# TASK-005: Refactor review

## Objective

Review the code changed by the fix tasks for structural risks introduced
or exposed by the timeout work, and resolve each risk found.

## Steps

Review the files touched by the previous 4 commits and identify the following code risks:
 - **Multiple Sources of Truth**: Same calculations done in multiple places.
 - **Duplicate Code**: Nearly-identical code in multiple methods.
 - **Bloaters**: Too many things done in a single method or class.
 - **Data Clumps**: Single variables that travel in a group for multiple methods.
 - **Shotgun Edits**: Commits with singular changes that touch multiple files.
 - **Feature Envy**: Method where over 50% of the code manipulates a different class.
 - **Magic Numbers**: Literals without context in method bodies.
 - **Overengineering**: Methods with single lines of code or slim classes.
Then address and resolve each risk.

## Definition of Done

- The review is recorded with a verdict per risk category.
- Each risk found is fixed in this task, or explicitly deferred with a
  reason in the task report.
- Tests for the touched files still pass after any refactor.
