# Yum! - Workouts

- The app is called "Yum! - Workouts" ("Yum! Workouts" under the Home Screen icon). The repository and saved-data keys keep the short name `workouts`.
- A home-screen web app, phone first: respect the safe areas, 44px taps, nothing that needs hover.
- No build step and no libraries. Text people read is plain and short: no slogans, few explanations, no mascot.
- It must match Yum! (repo `plate`): same themes, same floating bottom bar.
- Saved data is precious. `js/store.js` must keep loading what older versions saved; add new keys to `fresh()`.
- Coaching rules live in `js/training.js` and `js/history.js` as plain functions with tests. Run `npm test`.
- When a file is added or renamed, update `FILES` in `sw.js`.
- Never commit API keys or personal data.
- Workouts and programs follow `docs/training-rules.md`. Read it before adding or changing one.
