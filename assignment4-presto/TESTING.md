# UI Testing Plan

This project uses Vitest + Testing Library for UI tests.

Run from `frontend`:

```bash
npm run test
```

## Happy Path (admin)

Covered by `frontend/src/App.test.tsx` test:
`happy path: register, manage presentation, logout, login`

Flow tested:

1. Register successfully.
2. Create a new presentation successfully.
3. Update thumbnail and presentation name successfully.
4. Add multiple slides successfully.
5. Switch between slides successfully.
6. Delete a presentation successfully.
7. Logout successfully.
8. Login again successfully.

## Alternative Path

Covered by `frontend/src/App.test.tsx` test:
`alternative path: create/edit/delete text element on slide`

Flow tested:

1. Register and create a new presentation.
2. Add a text element on slide.
3. Double-click to edit the text element.
4. Right-click to delete the text element.

### Why this path?

The alternative path focuses on slide-element lifecycle interactions
(create, edit, delete), which is a different feature area from the
happy-path account/dashboard flow.
