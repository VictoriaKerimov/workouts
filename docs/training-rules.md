# How the library is put together

Rules for the workouts and programs in `js/data.js`, from research read in December 2026. `tests/training.test.js` checks the ones marked with *.

- **Full body workout**: a leg move, a push and a pull.* [Iversen 2021](https://pmc.ncbi.nlm.nih.gov/articles/PMC8449772)
- **Order**: big lifts, then small ones like curls, then core and cardio, then stretches.* [Strength before cardio](https://pubmed.ncbi.nlm.nih.gov/28783467/)
- **Strength**: every big muscle at least twice a week, 2 to 4 sets a move. Aim for 4 or more weekly sets per muscle; the tests allow 3.* [ACSM 2026](https://acsm.org/resistance-training-guidelines-update-2026/), [Iversen 2021](https://pmc.ncbi.nlm.nih.gov/articles/PMC8449772)
- **Muscle building**: about 10 weekly sets per muscle, for 6 weeks or more.* A muscle that only helps in a move counts half. [ACSM 2026](https://acsm.org/resistance-training-guidelines-update-2026/), [Pelland, preprint](https://sportrxiv.org/index.php/server/preprint/download/460/967/908)
- **Rest**: 1 to 2 minutes, longer for heavy barbell lifts. [Singer 2024](https://www.frontiersin.org/articles/10.3389/fspor.2024.1429789/full)
- **Hard days**: never back to back, at most three a week.* A Medium workout over 35 minutes counts as hard; that line is our own. [NSCA](https://www.nsca.com/education/articles/kinetic-select/determination-of-resistance-training-frequency/), [ACE on intervals](https://www.acefitness.org/continuing-education/certified/june-2025/8891/ask-ace-how-to-maximize-your-high-intensity-interval-training-workouts/)
- **Fat burning**: 6 weeks or more, and at least 90 minutes a week (75 when hard).* The minutes are our own floor. [Review](https://pmc.ncbi.nlm.nih.gov/articles/PMC10048683/), [WHO](https://www.who.int/europe/news-room/fact-sheets/detail/physical-activity)
- **Pilates**: 2 or 3 full sessions a week is what most studies use; other days are lighter. [Review of adults over 55](https://pmc.ncbi.nlm.nih.gov/articles/PMC8574969)
- **Lighter weeks** are left out: the case for them is coaches' opinion about athletes, not trials. [Consensus](https://pmc.ncbi.nlm.nih.gov/articles/PMC10511399/)
- **No equipment means no towel either.** Rows use a door frame, and curls use the other hand to push down. In a small six-week study, curls with no weight grew the biceps about as much as heavy ones, but added less strength. [Counts 2016](https://egrove.olemiss.edu/etd/1305/)
- **Splits**: programs are full body unless a split is asked for on purpose, marked `split: true`. A split one never works the same arm, chest, back or leg muscles two days in a row,* so its days can all be full effort.
