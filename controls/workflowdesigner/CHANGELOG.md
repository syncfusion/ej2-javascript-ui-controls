# Changelog

## [Unreleased]

## 36.1.28 (2026-12-17)

Initial preview release of the Workflow Designer component.

### Added

- Workflow creation using triggers, actions, conditions, loops, delays, approvals, notifications, and custom steps.
- Workflow import, export, validation, test execution, and execution monitoring.
- Property panel, expression editor, variable picker, automatic layout, undo, and redo support.
- AI-assisted workflow creation in Server and Direct modes.
- Scheduled execution with time-zone support.
- Credential resolution and request customization events.
- Keyboard navigation and screen-reader announcements.
- Getting-started, business workflow, and live-data demos.

### Fixed

- Preserved structured AI responses when no text response is returned.
- AI Assist now behaves as a conversational copilot: it answers questions in chat, asks at most three focused follow-up questions, and remembers confirmed requirements across messages.
- AI Assist validates every generated workflow against the public workflow JSON contract, silently corrects recoverable problems (at most two internal corrections), and imports only fully valid workflows, restoring the previous workflow if the import fails.
- AI-generated steps no longer carry invented sizes or appearance; the designer's normal defaults apply.
- AI Assist sends smaller prompts, asks for the fewest steps that satisfy the request, asks the model to lay generated workflows out left to right with separate lanes for branches, no longer cancels detailed requests after two minutes, and reports cancellation, timeout, CORS, network, authentication, rate-limit, invalid-response, validation and import failures with separate messages.
- Applied timeout handling to approval steps.
- Closed approval and form prompts when execution is stopped.
- Corrected inline credential validation.
- Improved step selection and property-panel functionality.
- Corrected toolbar and Run/Stop tooltips.

### Known Limitations

- The built-in runner is intended for design-time testing. Production workflow execution must be handled by the host application.
- Multiple designers on the same page share the currently active locale.
- AI Assist builds custom steps in the same structure the designer saves (field values in `props`, field schema in `customProps`), so imported custom steps get their property-panel fields. It also uses Condition, Switch, Approve and Formatter steps where the request calls for them.
