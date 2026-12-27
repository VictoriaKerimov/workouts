# How the library is put together

Rules for the workouts and programs in `js/data.js`, from research read in December 2026. `tests/training.test.js` checks the ones marked with *.

- **Full body workout**: a leg move, a push and a pull.* [Iversen 2021](https://pmc.ncbi.nlm.nih.gov/articles/PMC8449772)
- **Order**: big lifts, then small ones like curls, then core and cardio, then stretches.* [Strength before cardio](https://pubmed.ncbi.nlm.nih.gov/28783467/)
- **Strength**: every big muscle at least twice a week, 2 to 4 sets a move. Aim for 4 or more weekly sets per muscle; the tests allow 3.* [ACSM 2026](https://acsm.org/resistance-training-guidelines-update-2026/), [Iversen 2021](https://pmc.ncbi.nlm.nih.gov/articles/PMC8449772)
- **Muscle building**: about 8 to 10 weekly sets or more per big muscle, for 6 weeks or more.* A muscle that only helps in a move counts half. [ACSM 2026](https://acsm.org/resistance-training-guidelines-update-2026/) aims for 10; with no bench there are too few chest moves to always get there. [Pelland, preprint](https://sportrxiv.org/index.php/server/preprint/download/460/967/908)
- **Few moves, more sets**: about 4 moves in 30 minutes, 6 in 45, 7 in an hour and 8 in 90 minutes, each with 3 to 5 sets, not a long list of easy ones.* A long workout gets longer rests between lifts instead of more moves. Published dumbbell plans look the same: [6 to 7 moves a day](https://www.muscleandstrength.com/workouts/dumbbell-only-upper-lower-workout-routine), [5 to 6 moves of 3 sets](https://www.boostcamp.app/coaches/r-fitness/dumbbell-p-p-l), [3 moves in 30 minutes](https://www.strengthlog.com/beginner-dumbbell-program/). With no equipment a long day needs a few more.
- **Rest**: 1 to 2 minutes, longer for heavy barbell lifts and in workouts of 75 minutes or more. [Singer 2024](https://www.frontiersin.org/articles/10.3389/fspor.2024.1429789/full)
- **Hard days**: outside a split of lifting days, never back to back and at most three a week.* A Medium workout over 35 minutes counts as hard; that line is our own. [NSCA](https://www.nsca.com/education/articles/kinetic-select/determination-of-resistance-training-frequency/), [ACE on intervals](https://www.acefitness.org/continuing-education/certified/june-2025/8891/ask-ace-how-to-maximize-your-high-intensity-interval-training-workouts/)
- **Fat burning**: 6 weeks or more, and at least 90 minutes a week (75 when hard).* The minutes are our own floor. [Review](https://pmc.ncbi.nlm.nih.gov/articles/PMC10048683/), [WHO](https://www.who.int/europe/news-room/fact-sheets/detail/physical-activity)
- **Pilates**: 2 or 3 full sessions a week is what most studies use; other days are lighter. [Review of adults over 55](https://pmc.ncbi.nlm.nih.gov/articles/PMC8574969)
- **Lighter weeks** are left out: the case for them is coaches' opinion about athletes, not trials. [Consensus](https://pmc.ncbi.nlm.nih.gov/articles/PMC10511399/)
- **No equipment means no towel either.** Rows use a door frame, and curls use the other hand to push down. In a small six-week study, curls with no weight grew the biceps about as much as heavy ones, but added less strength. [Counts 2016](https://egrove.olemiss.edu/etd/1305/)
- **Splits**: every program is split over the week, apart from the ones with Full Body or Total Body in the name and four with their own goal.* With the same number of sets, split and full body programs build about the same strength and muscle, so it comes down to taste. [Ramos-Campo 2024](https://pubmed.ncbi.nlm.nih.gov/38595233/)
- **No muscle works two days in a row** in a split program,* apart from core and easy cardio. That lets every lifting day be a hard one. 2 days are upper and lower body; 3 are push, legs, pull; 4 are push, quads, pull, glutes; 5 add shoulders and arms; 6 are push, pull and legs twice. Pilates, cardio and low-impact programs take upper body, lower body and core in turn.

## The custom plan

`js/custom.js` makes a plan from the setup answers and changes it after each workout. `tests/custom.test.js` checks the ones marked with *.

- **The week**: split the same way as the programs.* Light days only come when someone asks for them.* They are spread over the week, or go on the weekdays someone names.* A light day has only Easy moves, no lifts, and lasts 45 minutes at most.
- **Preferences**: chosen muscles come right after the two main lifts of their day and get an extra set.* Chosen kinds of training decide what fills the rest.
- **Intensity** is how much work: harder moves, more sets and shorter rests.* A lift never rests under a minute, and heavy barbell lifts keep three. [Singer 2024](https://www.frontiersin.org/articles/10.3389/fspor.2024.1429789/full)
- **Difficulty** is how hard a move is to get right, its `skill` from 1 to 5. Those numbers are our own judgement. A plan goes one step past the slider only when it runs out of simpler moves, or as someone grows.*
- **One of each kind**: a day has one move of a kind, such as one squat or one row, before it gets a second.
- **Heavy enough**: a dumbbell far lighter than a move needs, like 8 lb for squats, makes way for a band or a one-sided move.* What counts as too light is our own estimate.
- **Harder**: a few more reps, then more weight, once the reps are above the target; "Too easy" after a workout skips straight to the weight. [ACSM 2009](https://pubmed.ncbi.nlm.nih.gov/19204579/) says 2 to 10 percent more once someone can do 1 or 2 reps too many; home weights jump more, so the app waits for 4. Two bands used together count as a step up. With no heavier weight, a harder move replaces it at one and a half times the reps, and reps go no higher.* That number is our own. Push-ups made easier or harder to match a bench press built about the same strength and muscle in eight weeks. [Kikuchi 2017](https://pmc.ncbi.nlm.nih.gov/articles/PMC5812864)
- **Easier**: two workouts in a row that felt too hard bring an easier move back.* Adjusting to how someone does works about as well as a fixed plan. [2022 review](https://pmc.ncbi.nlm.nih.gov/articles/PMC8762534/)
- **Few changes**: at most two moves after a workout,* because switching moves too often may slow progress. [2022 review of varying exercises](https://pubmed.ncbi.nlm.nih.gov/35438660/)
- **Days**: after two full weeks of training more or fewer days than planned, Plan offers to match.*
- **"Anything else?"**: `js/wishes.js` looks for words it knows: moves, muscles, kinds of training, equipment, sore spots and free days.* Moves and muscles asked to be left out never come up.* A move asked for by name is added even when it is harder than the sliders, but never when it needs missing equipment or is hard on a sore spot.* The plan page lists what was done and what could not be.
- **Length**: a plan lasts as long as someone asked for.* The warm-up and cool-down come on top. When the moves run out, sets and then core or cardio fill the time. Only the easiest plans of 105 minutes or more with little equipment can still come out shorter.
- **Less time or another place** on a day keeps its main moves and cuts from the end.*
- **Older plans**: `js/upgrade.js` makes a plan from before December 27, 2026 again, once, with these rules. Names, days and logged workouts stay.*
- **One changed day** *: a shorter day keeps its first moves and its level, with fewer moves and sets, so it is as hard for the time it takes. It stays that way when the plan is made again, unless the new plan has something else on that day.

## Moves made harder

The "Too easy" button on a move is gone since December 26, 2026. What people made harder with it still counts and can be undone on the move's page. Rating a workout "Too easy" goes up in weight, as above.

`js/harder.js` makes one move harder everywhere, for good, with one tap. `tests/harder.test.js` checks it.

- **What changes**: the next weight someone has, or band, or two bands together; otherwise the next move on its ladder when it is at most one level and one step of skill harder; otherwise the same move, lowered for 3 seconds. Never just more reps, except for cardio and holds.* The order and step sizes are our own.
- **How long**: until they undo it. A workout that felt too hard only lowers the aim for next time, and two in a row can bring an easier move back in the custom plan.

## Swapping a move

"Swap" offers moves for the same muscle that someone has the equipment for. The new move takes the old one's place everywhere, until the old one is brought back in My plan or on its page.*

## Rest during a workout

A rest someone picks goes for the other moves of that workout, and for every lift in later ones. A rest picked for one move in My workout stays with that move.*
