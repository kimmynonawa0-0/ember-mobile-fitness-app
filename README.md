# EMBER

A workout tracking app for logging exercises, sets, reps, and weights. Built with React Native and Expo, EMBER stores completed sessions locally and provides a searchable workout history.

**Status:** Functional prototype. No account or backend service is required.

## Features

- Start an empty workout or use a Push, Pull, Arms, or Legs template.
- Browse 48 exercises with muscle illustrations, equipment labels, search, and filters.
- Add or remove exercises and individual sets, adjust reps, and record optional weights in kilograms.
- Mark completed sets and save a session to History.
- Review session details, rename workouts, and search by workout or exercise name.
- Repeat a saved workout as a fresh draft with the same exercises and sets.
- Edit a saved workout's exercises, sets, reps, and weights without changing its original date or duration.
- Add an optional note to a workout, then read or search it in History.
- View total workouts, completed sets, and reps in Profile.
- See this week's activity, last week's workout count, and a weekly streak.

The interface uses a dark theme with EMBER branding and three bottom tabs: Workout, History, and Profile.

## Getting started

### Requirements

- Node.js 22.13 or newer and npm
- Expo Go compatible with Expo SDK 57 for testing on a phone
- A shared network connection between the computer and phone

Run these commands from the `daily-rep` directory:

```sh
npm install
npx expo start
```

Scan the QR code with Expo Go. To use the browser preview, press `w` in the terminal or run:

```sh
npm run web
```

For an Android emulator, run `npm run android`. The iOS simulator requires macOS and can be started with `npm run ios`. Emulator and simulator tooling must be installed separately.

## Logging a workout

1. Select **Start Empty Workout** or a routine template.
2. Add exercises, enter reps and optional weight for each set, remove sets you do not need, and add an optional workout note.
3. Check off the sets you complete.
4. Select **Finish & save workout** to save the session and open History.

Only checked sets are saved. Exercises without completed sets are omitted, and at least one completed set is required to save a workout.

The **Go back** button stays visible while scrolling. If no sets are checked, it closes the workout immediately, including any unchecked edits. If any sets are checked, it asks for confirmation before discarding the session.

Routine templates are editable starting points. They do not define a weekly training schedule.

## Repeating a workout

Open a session from History and select **Repeat workout** to start a new draft with the same exercises and number of sets. Reps and weights are prefilled for editing, while completion checkmarks are cleared so the new session starts fresh.

If another workout is already in progress, EMBER asks before replacing it. The repeated workout is saved only after you check off sets and select **Finish & save workout**.

## Editing a saved workout

Open a session from History and select **Edit workout** to load its completed sets into the workout editor. Change reps or weights, add or remove exercises and individual sets, or update the workout name and note, then select **Save changes**.

Edits update the existing session instead of creating a copy. Only checked sets are saved, and the original workout date and recorded duration are kept, so Profile totals and weekly activity stay consistent.

If another workout is already in progress, EMBER asks before replacing it. Leaving the editor with unsaved changes also asks for confirmation.

## Workout notes

Add an optional note in the workout editor to record how a session felt, what to focus on next time, or any other context. Notes are saved with the session, appear in History details, and are included in history search.

Notes are plain text up to 500 characters. Repeating a workout starts with a blank note so the new session does not inherit the previous session's comments.

## Weekly activity

The Profile screen shows the current week's workouts, completed sets, and reps alongside your all-time totals. Weeks start on Monday in the device's local time.

The weekly streak counts consecutive weeks with at least one saved workout. A week without a saved workout resets the streak, and the card also shows how many workouts were saved last week.

## Local storage

Completed sessions are stored as JSON using AsyncStorage under the key `daily-rep-v1`. Data loads when the app opens; a session appears in History after its storage write succeeds.

- Saved sessions remain available after restarting the app.
- Editing a saved workout updates the existing entry in the same local document.
- Workout notes are stored with their session in the same local document.
- An active workout draft is saved on this device. When the app opens again, choose to resume or discard the draft.
- Data is local to the device or browser and does not sync across devices.
- Clearing the app's storage or browser site data removes saved sessions.

The stored document retains a legacy name field for compatibility. Profile displays a fixed **Prototype User** identity; there is no name editor or authentication flow.

## Current limitations

- Editing a saved workout keeps its original date and recorded duration. The date and duration of a past session cannot be changed.
- Workout notes are plain text capped at 500 characters. They are stored on this device and are not synced or shared.
- Saved workouts cannot be reordered, and exercises within a workout cannot be rearranged.
- Exercises use reps and optional kilograms. Timed holds and distance-based activities are not supported.
- Session duration in History measures elapsed time from starting to saving, including breaks. It is rounded to minutes with a minimum of one minute; there is no live workout timer.
- Muscle illustrations identify representative targets, not exercise technique or every muscle involved.
- Expo Go displays its own initial loading UI before the EMBER intro. Native splash appearance must be verified in a standalone release build.

## Project structure

| File or directory | Purpose |
| --- | --- |
| `App.js` | Screens, navigation, shared state, and local storage integration |
| `src/exerciseCatalog.js` | Exercise names, equipment, and target muscle metadata |
| `src/ExercisePicker.js` | Exercise search, filters, and selection |
| `src/workouts.js` | Workout creation, validation, and summary calculations |
| `src/workouts.test.mjs` | Workout logic tests |
| `src/routines.js` | Push, Pull, Arms, and Legs templates |
| `src/RoutineIcon.js` | Vector routine illustrations |
| `src/MuscleThumbnail.js` | Target muscle thumbnails |
| `src/EmberBrand.js` | EMBER wordmark and launch intro |
| `assets/brand/` | Branding geometry, exported assets, and export script |
| `assets/muscles/` | Body illustration paths and license notices |
| `app.json` | Expo app configuration |

Application source is written in JavaScript and JSX. Files with the `.mjs` extension are JavaScript ES modules used for tests and asset generation.

## Development checks

Run the workout logic tests:

```sh
npm test
```

Check Expo dependency compatibility and generate a web build:

```sh
npx expo install --check
npx expo export --platform web
```

The web export is written to `dist/`. Generated bundles are build artifacts; make changes in the source files rather than editing bundled JavaScript.

Before a release, verify saving and reloading sessions, editing saved workouts and notes, navigating between tabs, exercise filtering, exit confirmation, keyboard behavior, and layout on a physical device.

## Assets and credits

EMBER's wordmark, emblem, and routine icons are project vector assets. See the [branding documentation](assets/brand/README.md) for asset exports and launch configuration.

Muscle illustrations are adapted from [react-native-body-highlighter](https://github.com/HichamELBSI/react-native-body-highlighter), copyright (c) 2022 ELABBASSI Hicham, under the MIT license. The [asset documentation](assets/muscles/README.md) records their source and modifications. Retain the accompanying [license notice](assets/muscles/LICENSE) when redistributing these assets.
