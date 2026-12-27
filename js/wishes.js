// Reads what someone typed under "Anything else?" by looking for words it knows. Nothing is sent anywhere.
// It knows moves, muscles, kinds of training, equipment, sore spots, days off and light days. Whatever else is typed comes back in `unused`.
import { MOVES } from './data.js';

const named = (test) => MOVES.filter((m) => test.test(m.name)).map((m) => m.name);
const using = (...gear) => MOVES.filter((m) => m.gear.some((g) => gear.includes(g))).map((m) => m.name);
const TRUNK = ['abs', 'obliques', 'lower-back'];
const typeMoves = { Stretching: (m) => m.type === 'Stretch', Core: (m) => m.type === 'Core' || (m.main.length > 0 && m.main.every((x) => TRUNK.includes(x))) };

/* ---------- The words ---------- */
/* Each is [what it is called back, the words for it, what it stands for]. A longer match wins over a shorter one, and an earlier line over a later one. */
const move = (label, words, moves) => ({ kind: 'move', label, words, moves });
const muscle = (label, words, muscles) => ({ kind: 'muscle', label, words, muscles });
const type = (label, words, name) => ({ kind: 'type', label, words, name });
const plain = (name) => name.toLowerCase().replace(/’/g, "'").replace(/[- ]/g, '[- ]?');
const THINGS = [
  move('squats', 'squats?|squatting', named(/squat(?! thrust)/i)), move('lunges', 'lunges?|lunging', named(/lunge/i)), move('push-ups', 'push[- ]?ups?|press[- ]?ups?', named(/push-up/i)),
  move('pull-ups', '(?:pull|chin)[- ]?ups?', ['Pull-up', 'Assisted pull-up']), move('planks', 'planks?|planking', named(/plank/i)), move('deadlifts', 'dead[- ]?lifts?', named(/deadlift/i)), move('rows', 'rows', named(/ row$/i)),
  move('curls', 'curls|bicep curls?|biceps curls?', named(/(dumbbell|band|resisted|hammer|cable) curl/i)), move('bench presses', 'bench[- ]?press(?:es)?|chest press(?:es)?', named(/(bench|chest|floor|incline dumbbell) press/i)),
  move('shoulder presses', '(?:overhead|military) press(?:es)?', named(/(shoulder|overhead) press/i)), move('dips', 'dips?|tricep dips?', named(/ dip$/i)), move('bridges', 'bridges?|hip thrusts?', named(/bridge|hip thrust/i)),
  move('squat thrusts (the closest to burpees)', 'burpees?', ['Squat thrust']), move('jumping', 'jumping|jumps?|high[- ]impact|plyo\\w*', ['High knees', 'Squat jump', 'Squat thrust']),
  move('roll-ups (the closest to sit-ups)', 'sit[- ]?ups?|crunch(?:es)?', ['Roll-up', 'Bicycle crunch', 'Single-leg stretch', 'Teaser']), move('kettlebell swings', 'swings?', ['Kettlebell swing']),
  move('dumbbell moves', 'dumb+ells?', using('Dumbbells')), move('kettlebell moves', 'kettle ?bells?', using('Kettlebell')), move('band moves', '(?:resistance )?bands?', using('Band')), move('barbell moves', 'bar ?bells?', using('Barbell')), move('machines', 'machines?', using('Machine')), move('equipment', 'equipment|gear', MOVES.filter((m) => m.gear[0] !== 'No gear').map((m) => m.name)),
  { ...type('strength training', 'weights|lifting|weight ?lifting|weight ?training', 'Strength'), out: ['weights', using('Dumbbells', 'Kettlebell', 'Barbell', 'Machine')] },
  muscle('chest', 'chest|pecs?', ['chest']), muscle('shoulders', 'shoulders?|delts?', ['deltoids']), muscle('biceps', 'biceps?', ['biceps']), muscle('triceps', 'triceps?', ['triceps']), muscle('arms', 'arms?', ['biceps', 'triceps']),
  muscle('upper back', 'upper back|back|lats?', ['upper-back']), muscle('lower back', 'lower back', ['lower-back']), muscle('abs', 'abs|stomach|tummy|belly|six[- ]?pack', ['abs']), muscle('obliques', 'obliques?|waist', ['obliques']),
  muscle('glutes', 'glutes?|butt|bum|booty|behind', ['gluteal']), muscle('quads', 'quads?|quadriceps|thighs?', ['quadriceps']), muscle('inner thighs', 'inner thighs?|adductors?', ['adductors']), muscle('hamstrings', 'hamstrings?|hammies', ['hamstring']),
  muscle('calves', 'calves|calf', ['calves']), muscle('legs', 'legs?|lower body', ['quadriceps', 'gluteal', 'hamstring']), muscle('upper body', 'upper body', ['chest', 'deltoids', 'upper-back', 'biceps', 'triceps']),
  type('cardio', 'cardio|hiit|lose (?:some )?weight|burn (?:some )?(?:fat|calories)|fat burning', 'Cardio'), type('Pilates', 'pilates', 'Pilates'), type('stretching', 'stretch(?:es|ing)?|flexib\\w+|mobility', 'Stretching'), type('stretching (the closest to yoga)', 'yoga', 'Stretching'),
  type('calisthenics', 'calisthenics|body ?weight(?: exercises| moves)?', 'Calisthenics'), type('core', 'core', 'Core'), type('strength training', 'strength(?: training)?', 'Strength'),
  ...[['Knees', 'knees?'], ['Wrists', 'wrists?'], ['Hips', 'hips?'], ['Ankles', 'ankles?'], ['Neck', 'neck']].map(([label, words]) => ({ kind: 'spot', label, words, spot: label })),
  /* "Swimming" is a Pilates move here, but someone who types it means the pool. */
  ...MOVES.filter((m) => m.name !== 'Swimming').map((m) => move(m.name.toLowerCase(), `${plain(m.name)}(?:e?s)?`, [m.name])),
];
const SPOT_OF = { shoulders: 'Shoulders', 'upper back': 'Back', 'lower back': 'Back' };
const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'], DAY = '(?:mon|tu[es]+|we[dns][dnes]*|th[urs]+|fri|sat(?:[ue]r)?|sun)(?:days?)?';
const dayAt = (word) => DAYS.findIndex((d) => d.slice(0, 2).toLowerCase() === word.slice(0, 2));
const SPAN = `(?:${DAY} ?(?:to|-|through|thru|until) ?${DAY}|weekends?|week ?days|${DAY})`;
/* The weekdays in some words: "Mon to Wed", "weekends", "Fridays". */
const daysIn = (text) => [...new Set((text.match(new RegExp(`(?<![\\w'-])${SPAN}(?![\\w'])`, 'g')) || []).flatMap((t) => {
  if (/^weekend/.test(t)) return [5, 6];
  if (/^week/.test(t)) return [0, 1, 2, 3, 4];
  const ends = t.split(/ ?(?:to|-|through|thru|until) ?/);
  if (ends.length < 2) return [dayAt(t)];
  const [a, b] = ends.map(dayAt);
  return Array.from({ length: (b - a + 7) % 7 + 1 }, (_, i) => (a + i) % 7);
}))];
/* ---------- Light days ---------- */
const COUNTS = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5 }, countOf = (word) => COUNTS[word] || +word;
const EASY = '(?:light|lite|lighter|easy|easier|recovery|active (?:rest|recovery)|low[- ]intensity|chill|relaxed)', KIND = '(?:[- ]?(?:days?|workouts?|sessions?|ones?|training))', MANY = '(?:(?<n>\\d|one|two|three|four|five) )?';
/* A day that is said to be off isn't part of a list of light ones. */
const ONE = `${SPAN}(?![\\w'])(?! ?(?:is |are |as |= ?)?(?:off|free|rest|busy))`, LIST = `${ONE}(?:(?: ?, ?(?:and )?| and | ?& ?| ?/ ?| ?\\+ ?| or | )(?:on |every )?${ONE})*`;
const whole = (words) => new RegExp(`(?<![\\w'-])(?:${words})(?![\\w'])`);
const NOT_ANY = "(?:no|not|never|without|don't want|do not want) (?:any |my |a )?", BE = '(?: (?:should|to|must|can|could|would))?(?: only)?(?: (?:be|are|is|go|fall|happen))?';
const LIGHT_ON = whole(`(?<no>${NOT_ANY})?(?:(?:an?|my|the|all|both) )*${MANY}(?:my |the )?${EASY}${KIND}?(?: (?:a|per|each|every) week)?${BE} ?[,:=-]? ?(?:(?:only )?(?:on|for|every|each) )?(?:the |my |both )?(?<days>${LIST})`);
const DAYS_LIGHT = whole(`(?<!\\b(?:rest|off|free|busy) (?:on |every )?)(?<days>${LIST})(?: (?:should|to|must|can|could|would))?(?<no> not| never| isn't| aren't)?(?: (?:be|are|is|as))? ?[:=(-]? ?(?<no2>not )?(?:(?:my|the|an?|\\d|one|two|three) )*${EASY}${KIND}?`);
/* "After leg day": the areas each word is about. */
const AREA_WORDS = [['legs?', 'leg', ['quads', 'glutes', 'lower']], ['lower(?: body)?', 'lower body', ['quads', 'glutes', 'lower']], ['upper(?: body)?', 'upper body', ['push', 'pull', 'arms', 'upper']], ['push|chest', 'push', ['push', 'upper']], ['pull|back', 'pull', ['pull', 'upper']],
  ['arms?|shoulders?', 'arm', ['arms', 'upper']], ['quads?', 'quad', ['quads', 'lower']], ['glutes?|hamstrings?', 'glute', ['glutes', 'lower']], ['full(?: body)?', 'full body', ['full']], ['(?:every |each )?(?:hard|heavy|harder|regular|normal|other)', 'hard', null]];
const AREA = `(?:${AREA_WORDS.map((x) => x[0]).join('|')})(?: (?:days?|workouts?))?`, TO = "(?:[\\w']+ ){0,4}?";
const NEXT_TO = whole(`${MANY}(?:${EASY}${KIND}(?: (?:a|per|each|every) week)? ${TO}|${EASY} )(?<side>after|before|following)(?: (?:my|the|a|every|each))* (?<areas>${AREA}(?:(?: and | ?, ?| ?& ?)(?:my )?${AREA})*)`);
const PLACES = [[/^(?:every (?:other|second|2(?:nd)?|two)|alternat|(?:in )?between)/, { every: 2 }], [/^every (?:third|3(?:rd)?|three)/, { every: 3 }], [/^every (?:fourth|4(?:th)?|four)/, { every: 4 }]];
const PLACED = whole(`${MANY}(?:${EASY}${KIND}(?: (?:a|per|each|every) week)? ${TO}|${EASY} )(?<place>every (?:other|second|2(?:nd)?|two|third|3(?:rd)?|three|fourth|4(?:th)?|four)(?: (?:days?|workouts?))?|alternat\\w+(?: days?)?|(?:in )?between(?: (?:the|my|each|every|hard|harder|heavy|regular|normal|other|workout|days?|workouts?|ones))*)`);
const PART = whole(`${MANY}(?:${EASY}${KIND}(?: (?:a|per|each|every) week)? ${TO}|${EASY} )(?:(?:in|at|on) )?(?:the )?(?<part>middle|mid[- ]?week|start|beginning|first|end|last)(?: (?:day|workout))?(?: of (?:the|my|each|every) week)?`);
const APART = whole("(?:spread (?:them )?(?:out|apart)|apart|(?:not|never|don't be) (?:back to back|in a row|next to each other|together))");
const ALONE = whole(`(?<no>${NOT_ANY})?${MANY}${EASY}[- ]days?(?: (?:a|per|each|every) week)?`);
/* How long light days are: "make them 30 min". Minutes in a part about other workouts are not about light days. */
const TIME = whole('(?:(?:for|at|only|just|about|around|to|be|of) )*(?:(?<min>\\d+)[- ]?(?:min(?:ute)?s?)|(?<hour>\\d(?:\\.\\d)?|an|one|half an)[- ]?(?:hours?|hrs?|h))(?: (?:long|each))?(?:,? (?:instead of|not|rather than) (?:\\d+|an|one|half an)[- ]?(?:min(?:ute)?s?|hours?|hrs?))?');
/* Reads what is said about light days, and gives back the sentence with those words blanked out. */
function readLight(said, out) {
  let raw = said;
  /* "Light days: Wednesday. Sunday." */
  if (out.listing && new RegExp(`^\\s*(?:and )?${LIST}\\s*$`).test(raw.toLowerCase())) { out.light.push(...daysIn(raw.toLowerCase())); return ' '.repeat(raw.length); }
  out.listing = false;
  const cut = (m) => { raw = raw.slice(0, m.index) + ' '.repeat(m[0].length) + raw.slice(m.index + m[0].length); };
  const take = (test, use) => { for (let m; (m = test.exec(raw.toLowerCase()));) { cut(m); if (m.groups && m.groups.n) out.count = countOf(m.groups.n); use(m.groups || {}); } };
  /* A rest day with a time is a light one. */
  if (/\brest days?\b/i.test(raw) && TIME.test(raw.toLowerCase())) raw = raw.replace(/\b(?:light |easy )?rest( days?)/gi, 'light$1');
  raw = raw.replace(/\b(light|easy) rest( days?)/gi, '$1$2');
  const about = whole(`${EASY}${KIND}|${EASY}`);
  if (!about.test(raw.toLowerCase())) return raw;
  const parts = raw.toLowerCase().split(','), isLight = (t) => about.test(t), days = parts.some((t) => whole(`${EASY}${KIND}`).test(t) || LIGHT_ON.test(t) || DAYS_LIGHT.test(t));
  const timed = days && parts.findIndex((t) => TIME.test(t) && (isLight(t) || !/workout|session|day/.test(t)));
  if (days && timed >= 0) {
    const from = parts.slice(0, timed).join(',').length + (timed ? 1 : 0), m = TIME.exec(parts[timed]), { min, hour } = m.groups;
    out.lightMinutes = Math.min(120, Math.max(10, min ? +min : ({ an: 1, one: 1, 'half an': 0.5 }[hour] || +hour) * 60));
    cut({ index: from + m.index, 0: m[0] });
  }
  const before = out.light.length + out.hard.length;
  take(NEXT_TO, ({ side, areas }) => { const words = AREA_WORDS.filter(([w]) => whole(w).test(areas)); out.beside = { side: side === 'before' ? 'before' : 'after', label: words.map((x) => x[1]).join(' and '), areas: words.some((x) => !x[2]) ? null : words.flatMap((x) => x[2]) }; });
  take(PLACED, ({ place }) => { out.every = PLACES.find(([test]) => test.test(place))[1].every; });
  /* Whichever comes first, so "Monday light, Wednesday light" is read from the left. */
  for (;;) {
    const text = raw.toLowerCase(), found = [LIGHT_ON, DAYS_LIGHT].map((test) => test.exec(text)).filter(Boolean).sort((a, b) => a.index - b.index)[0];
    if (!found) break;
    const { no, no2, n, days: which } = found.groups;
    if (n) out.count = countOf(n);
    out[no || no2 ? 'hard' : 'light'].push(...daysIn(which)); out.listing = !(no || no2);
    cut(found);
  }
  take(PART, ({ part }) => { if (/^mid/.test(part)) out.light.push(2); else if (/^(start|begin|first)/.test(part)) out.light.push(0); else out.atEnd = true; });
  if (days) take(APART, () => { out.apart = true; });
  const known = () => out.light.length + out.hard.length > before || out.beside || out.every || out.atEnd || out.apart || out.count !== undefined || out.lightMinutes;
  for (let m; (m = ALONE.exec(raw.toLowerCase()));) { cut(m); if (m.groups.n) out.count = countOf(m.groups.n); else if (m.groups.no) out.count = 0; else if (!known()) out.vague = true; }
  return raw;
}

/* What the words before (or right after) a thing say about it. Earlier lines win. */
const NOT = "(?:do not|don't|dont|did not|didn't|not|never)", CAN = "(?:cannot|can not|can't|cant)";
const SAYS = [
  ['more', `${NOT} (?:skip|forget|leave out|remove)|not enough`], ['unsure', `${NOT} mind`],
  ['less', `not (?:too|so|as|that|a lot of)(?: much| many)?|less|fewer|cut (?:back|down) on|too (?:much|many)|than`],
  ['no', `${NOT}(?: \\w+ly)? (?:like|want|enjoy|love|have|do)(?: any| to do| doing)?|no more|${CAN}(?: do| stand| train| work ?out)?|no|not|none|don't|dont|never|without|avoid|skip|hates?|hated|dislike|remove|exclude|leave out|get rid of|instead of|replace|swap|sucks?|boring|too (?:hard|difficult)`],
  ['sore', "hurts?|hurting|sore|bad|injur\\w+|pain\\w*|ach(?:es?|y|ing)|weak|sprain\\w*|easy on|gentle (?:on|with)|careful (?:with|of)|protect"],
  ['only', 'only'], ['more', 'more|add|include|extra|loves?|likes?|enjoy|want|prefer|focus|bigger|stronger|strengthen|build|grow|tone|toned|work on|improve|lots of|a lot of'],
];
/* Things that have a setting of their own. */
const ASKED = '(?:\\d+|an?|one|two|three|half an)[- ]?(?:to |- ?)?\\d*[- ]?(?:min(?:ute)?s?|hours?|hrs?)\\b|(?:\\d|two|three|four|five|six|seven) (?:days?|times|x)(?: (?:a|per|each) week)?|every ?day|harder|easier|(?<!too )hard|intens\\w+|shorter|longer|beginner|advanced'
  + '|(?<!n\'t |not |dont |never )(?:have|own|got|bought) (?:a |an |some |my |only )?(?:pair of )?(?:[\\w.]+ ?(?:lb|lbs|kg|pound)s? )?(?:dumb+ells?|kettle ?bells?|(?:resistance )?bands?|bar ?bells?|bench|pull[- ]?up bar|weights)';
const FILLER = new Set(("a an the i i'm im i'd i've ive me my mine you your we it its it's is are am be been was to of in on at for with and or so if as also but because cause when while then this that these those there some any all really very too much many lot lots "
  + 'please pls thanks thank just go set schedule change assign only can could would will should do doing does have has get got give make put keep let like bit little kind maybe think feel try trying need needs exercise exercises move moves muscle muscles workout workouts work working out train training day days plan program week weekly every each '
  + 'hate from by into up them they or stuff things thing stay off rest free busy available know not no nothing ok okay hi hello hey both overall able especially mostly mainly right left two joint joints').split(' '));
const RESTING = /\b(rest(?:ing)?|off|free|busy|unavailable)\b/;

const all = (text, words) => [...text.matchAll(new RegExp(`(?<![\\w'-])(?:${words})(?![\\w'])`, 'g'))].map((m) => ({ at: m.index, to: m.index + m[0].length, text: m[0] }));
const longest = (list) => { const kept = []; list.sort((a, b) => (b.to - b.at) - (a.to - a.at)).forEach((x) => { if (!kept.some((y) => x.at < y.to && y.at < x.to)) kept.push(x); }); return kept.sort((a, b) => a.at - b.at); };
const sayings = (text) => { const found = []; SAYS.forEach(([says, words]) => all(text, words).forEach((x) => { if (!found.some((y) => x.at < y.to && y.at < x.to)) found.push({ ...x, says }); })); return found.sort((a, b) => a.at - b.at); };

function readSentence(said, out) {
  const raw = readLight(said, out);
  const text = raw.toLowerCase(), asked = all(text, ASKED), clear = (list, from) => list.reduce((t, x) => t.slice(0, x.at) + ' '.repeat(x.to - x.at) + t.slice(x.to), from);
  const rest = clear(asked, text), things = longest(THINGS.flatMap((thing) => all(rest, thing.words).map((x) => ({ ...x, thing })))), says = sayings(clear(things, rest));
  const days = all(rest, SPAN), used = [...asked, ...says], unused = [], swapping = /\b(swap|replace)\b/.exec(rest);
  const comma = (x) => { const from = rest.lastIndexOf(',', x.at) + 1, to = rest.indexOf(',', x.at); return [from, to < 0 ? rest.length : to]; };
  const about = (x) => {
    const before = says.filter((y) => y.at < x.at).pop(), after = says.find((y) => y.at >= x.to && y.at < comma(x)[1]);
    if (swapping && before && before.says === 'no' && /\b(for|with)\b/.test(rest.slice(before.to, x.at))) return 'more';
    return before ? before.says : after && ['no', 'sore', 'less', 'only'].includes(after.says) ? after.says : '';
  };
  asked.forEach((x) => out.asked.push({ label: raw.slice(x.at, x.to).trim(), where: /min|hour|hr|short|long/.test(x.text) ? 'Workout length' : /day|times|\dx/.test(x.text) ? 'Days a week' : /hard|eas|intens|begin|advanced/.test(x.text) ? 'Intensity' : 'Equipment' }));
  if (days.length) {
    const shared = things.some((x) => days.some((d) => comma(d)[0] === comma(x)[0]));
    const which = [...new Set(days.flatMap((d) => daysIn(d.text)))];
    const how = about(days[0]), off = shared ? null : how === 'only' || (/\bonly\b/.test(rest) && how !== 'no') ? DAYS.map((_, i) => i).filter((i) => !which.includes(i)) : how === 'no' || RESTING.test(rest) ? which : null;
    if (off && off.length < 7) { out.off.push(...off); used.push(...days); }
    else {
      /* A muscle or move for one day of the week can't be done, so nothing is read into it. */
      const spans = [...new Set(days.map((d) => comma(d).join()))].map((s) => s.split(',').map(Number));
      spans.forEach(([from, to]) => { unused.push(raw.slice(from, to).trim()); used.push({ at: from, to }); });
      things.splice(0, things.length, ...things.filter((x) => !spans.some(([from, to]) => x.at >= from && x.at < to)));
    }
  }
  const hurts = says.some((x) => x.says === 'sore');
  things.forEach((x) => {
    const { thing } = x, how = about(x), spot = thing.spot || (hurts && how !== 'more' && how !== 'only' && SPOT_OF[thing.label]);
    if (spot) { if (hurts || how === 'no' || how === 'less') { out.care.push(spot); used.push(x); } return; }
    if (how === 'unsure') return;
    used.push(x);
    const { kind, label, muscles } = thing, is = { move: (m) => thing.moves.includes(m.name), muscle: (m) => m.type !== 'Stretch' && m.main.some((y) => muscles.includes(y)), type: typeMoves[thing.name] || ((m) => m.type === thing.name) }[kind];
    const moves = MOVES.filter(is).map((m) => m.name);
    if (how === 'no' || how === 'sore') { const [name, list] = thing.out || [label, moves]; out.avoid.push({ label: name, moves: list, muscles: muscles || [] }); }
    else if (how === 'less') out.less.push({ label, moves });
    else if (kind === 'move') out.want.push({ label, moves });
    else if (kind === 'muscle') out.focus.push({ label, muscles, moves });
    /* Only bodyweight means no equipment. */
    else if (how === 'only' && thing.name === 'Calisthenics') { const { label: name, moves: list } = THINGS.find((y) => y.label === 'equipment'); out.avoid.push({ label: name, moves: list, muscles: [] }); }
    else out.types.push({ label, name: thing.name, moves, only: how === 'only' });
  });
  /* What is left once everything it knows and the small words are gone. Words next to each other stay together. */
  let run = null;
  const flush = () => { if (run) unused.push(raw.slice(run.at, run.to)); run = null; }, left = clear(used, text);
  [...left.matchAll(/[^\s,"()]+/g)].forEach((m) => {
    if (!/[a-z0-9]/.test(m[0]) || FILLER.has(m[0])) return;
    if (run && (/,/.test(text.slice(run.to, m.index)) || used.some((x) => x.at >= run.to && x.at < m.index))) flush();
    run = { at: run ? run.at : m.index, to: m.index + m[0].length };
  });
  flush();
  out.unused.push(...unused);
}
const once = (list) => list.filter((x, i) => list.findIndex((y) => y.label === x.label) === i);
let last = null;
/* { avoid, less, want, focus, types } are lists of { label, moves }. `care` holds sore spots, `off` days of the week with no workout (0 is Monday), `light` the ones that should be light and `hard` the ones that shouldn't,
   `count`, `lightMinutes`, `beside`, `every` and `atEnd` say more about light days, `asked` is what has its own setting, and `unused` whatever it could not read. Leaving something out wins over adding it. */
export function readWishes(text = '') {
  if (last && last.text === text) return last.out;
  const out = { avoid: [], less: [], want: [], focus: [], types: [], care: [], off: [], light: [], hard: [], asked: [], unused: [] };
  text.replace(/[‘’]/g, "'").split(/[.!?;\n]+(?=\s|$)|\bbut\b/i).filter((s) => s.trim()).forEach((s) => readSentence(s, out));
  ['avoid', 'less', 'want', 'focus', 'types'].forEach((key) => { out[key] = once(out[key]); });
  const not = out.avoid.map((x) => x.label);
  ['less', 'want', 'focus', 'types'].forEach((key) => { out[key] = out[key].filter((x) => !not.includes(x.label)); });
  out.asked = once(out.asked);
  ['care', 'off', 'unused'].forEach((key) => { out[key] = [...new Set(out[key])]; });
  if (out.off.length > 6) out.off = [];
  out.off.sort();
  /* No workout wins over a light one, and a light day over one that shouldn't be. */
  out.light = [...new Set(out.light)].filter((d) => !out.off.includes(d)).sort();
  out.hard = [...new Set(out.hard)].filter((d) => !out.off.includes(d) && !out.light.includes(d)).sort();
  last = { text, out };
  return out;
}
const join = (list) => list.length < 2 ? list.join('') : `${list.slice(0, -1).join(', ')} and ${list[list.length - 1]}`;
export const dayNames = (off) => join(off.map((d) => `${DAYS[d]}s`));
export const spotNames = (care) => join(care.map((c) => c.toLowerCase()));
/* What was said about light days, in short lines. */
export function lightLines(w) {
  const day = w.count === 0 ? ['No light days'] : w.count && w.count !== w.light.length ? [`${w.count} light ${w.count === 1 ? 'day' : 'days'}`] : [];
  return [...day, ...(w.light.length ? [`Light on ${dayNames(w.light)}`] : []), ...(w.hard.length ? [`Not light on ${dayNames(w.hard)}`] : []), ...(w.beside ? [`Light ${w.beside.side} ${w.beside.label} days`] : []),
    ...(w.every ? [`Light every ${w.every === 2 ? 'other' : w.every === 3 ? 'third' : 'fourth'} workout`] : []), ...(w.atEnd ? ['Light at the end of the week'] : []), ...(w.apart ? ['Light days not in a row'] : []), ...(w.lightMinutes ? [`Light days of ${w.lightMinutes} min`] : [])];
}
export const settingLine = (x) => `Set “${x.label}” in ${x.where}`;
export const WHICH_DAYS = 'Say which days are light, like “light days on Friday”';
/* What was understood, in short lines, while someone types. `ok` is false for what can't be used. */
export function wishLines(text, typing = false) {
  const w = readWishes(text), unused = w.unused.filter((x) => !typing || !text.replace(/[‘’]/g, "'").endsWith(x));
  return [...w.avoid.map((x) => `No ${x.label}`), ...w.less.map((x) => `Less ${x.label}`), ...w.want.map((x) => `Add ${x.label}`), ...w.focus.concat(w.types).map((x) => `${x.only ? 'Only' : 'More'} ${x.label}`),
    ...(w.care.length ? [`Go easy on: ${spotNames(w.care)}`] : []), ...(w.off.length ? [`No workouts on ${dayNames(w.off)}`] : []), ...lightLines(w)].map((t) => ({ ok: true, t }))
    .concat(w.asked.map((x) => ({ ok: false, t: settingLine(x) })), (w.vague ? [WHICH_DAYS] : []).map((t) => ({ ok: false, t })), unused.map((x) => ({ ok: false, t: `Can’t use “${x}”` })));
}
