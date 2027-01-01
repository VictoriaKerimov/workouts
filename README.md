# Yum! - Workouts

A workout app for your phone: it plans your week, shows you each move, keeps track of what you did and shows your progress. No account. Everything you save stays on your phone, unless you connect the Calorie Tracker. It looks the same as Yum! and has the same 16 themes.

## What it does

- **Today's workout**, made to fit the time you have, your equipment and anything you want to go easy on, at home or at the gym.
- **148 moves** with a looping demo, steps, tips and the muscles they work. **113 workouts** from 10 minutes to 2 hours and **121 programs** of 1 to 10 weeks, most of them split by muscle area (with 277 workouts of their own), plus your own.
- **Light days on set weekdays:** type "light days on Wednesday and Sunday", "light day after leg day" or "2 light days, 30 min" under "Anything else?".
- **Changing a day:** any weekday of the custom plan can become another workout, another length or a rest day, for good. A shorter one keeps its main moves. The time shown includes the warm-up when it is on.
- **Doing a workout:** a warm-up of easy moves or your own cardio with a timer, then one move and one set at a time, with the whole list a tap away. Each set keeps its own weight or band and reps. Moves held for time have a timer, and the rest timer dings at 5, 2, 1 and 0 seconds. Swap a move and it stays swapped. Next time it suggests a little more, from what you did and how it felt.
- **Progress:** a body that gets redder where you train, a calendar, a chart for each move, week streaks and 20 badges.
- **Quick log** for walks, runs, classes and more, and workouts pasted from Apple Health.
- **Calorie Tracker** (Settings): enter its sync code and your workouts show up there with the calories they burned. They are encrypted on your phone before they are sent.

## Put it on your phone

Open the app's page in Safari, tap **Share**, then **Add to Home Screen**. On Android, open it in Chrome and tap **Install**. After the first time it also works without internet.

Your data lives on that one phone. Save a copy now and then with **Settings > Save a backup**.

## How it works

Plain HTML, CSS and JavaScript with no build step, so it runs straight from GitHub Pages.

| File | Job |
| --- | --- |
| `index.html` | Every screen |
| `js/screens.js` | The values each screen shows |
| `js/app.js` | What taps do, saving, the rest countdown |
| `js/training.js` | The coach: moves, weights, rest, programs, the plan |
| `js/history.js` | Muscles, streaks, records, badges |
| `js/data.js` | The library of moves, workouts and programs |
| `js/poses.js`, `js/figure.js` | The poses of every drawn demo, and how they are drawn |
| `js/custom.js` | The custom plan: makes it from the setup answers and changes it after each workout |
| `js/wishes.js` | Reads what someone typed under "Anything else?" |
| `js/harder.js` | Harder and swapped moves |
| `js/upgrade.js` | Brings plans made with older rules up to date, once |
| `js/names.js` | Library names that changed, so old plans carry on |
| `js/view.js` | Draws the screens |
| `js/store.js` | Saving on the phone, and backups |
| `js/connect.js` | Sends finished workouts to the Calorie Tracker |
| `js/sync.js` | Sync codes and encryption, the same as in the `plate` repo |
| `css/themes.css` | The colours of each theme |

Run it with `npm start` and open `http://localhost:8080`. Run the tests with `npm test`.

## Credits

Muscle drawings by [react-native-body-highlighter](https://github.com/HichamELBSI/react-native-body-highlighter), © 2022 ELABBASSI Hicham, MIT License (`LICENSE-BODY-ART.txt`). Nunito font, SIL Open Font License (`fonts/OFL.txt`).
