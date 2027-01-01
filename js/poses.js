// The poses behind the drawn demos. Each move has two or more poses that it goes through and back again.
//
// The picture is 390 wide; the floor is at y 216. Angles are in degrees: 0 points right, 90 down, -90 up.
//   h, s, k or f  where the hip, shoulder, knee or ankle is. The body hangs from the first one that `root` names (h if left out).
//   b             the way from hip to shoulder; hd turns the head from there
//   l or f        the leg nearest to you: two angles (thigh, shin) or where the ankle is; t is the way the foot points
//   a or w        the arm nearest to you: two angles (upper, lower) or where the hand is
//   k or e        with f or w, puts the knee or elbow at a point, for limbs that come toward you
//   L F T K, A W E  the same for the other leg and arm. Left out, they copy the near side (mirrored when facing forward).
//   bend, Bend    1 or -1: which side the elbows (near, other) go; knee, Knee: the same for the knees
// Hands and feet given as points stay exactly there, so whatever is planted stays planted.
// `front` faces the person to you. `scene` lists what is around them, drawn in figure.js.

const stand = { h: [195, 106], b: -90, f: [195, 206], t: 0, a: [92, 88] };
const squat = { h: [156, 160], b: -56, f: [198, 206], t: 0 };
const up = { ...stand, h: [198, 106], f: [198, 206] };
const hinge = { h: [158, 117], b: -14, f: [194, 206], t: 0 };
const bent = { h: [158, 118], b: -20, f: [194, 206], t: 0 };
const long = { h: [186, 118], b: -90, f: [232, 206], t: 0, F: [140, 193], T: 95 };
const low = { ...long, h: [184, 155], b: -88 };
const all4 = { h: [170, 156], b: -10, f: [120, 206], t: 180, w: [227, 210] };
/* A straight body on hands and toes, `up` degrees off the floor. */
const plank = (up, w = [229, 209], f = [84, 193]) => ({ root: 'f', f, l: [180 - up, 180 - up], b: -up, t: 85, w });
const top = { h: [179.6, 163.8], b: -17, w: [229, 209], t: 85 };
const back = { h: [170, 201], b: 180 };
const bridge = { root: 's', s: [110, 201], b: 180, hd: 0, f: [220, 206], t: 0, w: [173, 207] };
const lifted = { ...bridge, b: 150, hd: 28 };
const thrust = { root: 's', s: [118, 141], b: 218, hd: -10, f: [226, 206], t: 0, a: [36, 44] };
const level = { ...thrust, b: 182, hd: 4, a: [0, 8] };
const onBench = { h: [190, 137], b: 180, f: [230, 206], t: 0 };
const sit = { h: [150, 146], b: -94, l: [4, 92], t: 0 };
const curled = { h: [170, 201], b: 200, a: [10, -78] };
const face = { h: [195, 106.7], b: -90, f: [217, 206] };
const seated = { h: [195, 150], b: -90, k: [214, 160], f: [216, 206] };
const hang = { h: [195, 135], b: -90, k: [209, 183], f: [209, 199], w: [233, 14] };
const over = { ...hang, h: [195, 87], k: [209, 136], f: [209, 156] };
const dip = { h: [143, 146], b: -98, f: [226, 206], t: -10, w: [130, 149] };
const dipped = { ...dip, h: [150, 178], b: -99 };
const leaning = (b, w) => ({ root: 'f', f: [240, 206], l: [180 + b, 180 + b], b, t: 0, w });
const wallUp = (b, t) => ({ root: 'f', f: [150, 206 - t / 3], l: [180 + b, 180 + b], b, t, w: [259, 68] });
const incline = { h: [186, 158], b: -135, f: [236, 206], t: 0 };
const row = { h: [130, 183], b: -88, f: [222, 187], t: -78 };
const heel = { root: 'k', k: [112, 205], t: 200, w: [204, 209] };
const tall = { h: [195, 106], b: -90, f: [195, 206], t: 0, w: [257, 66] };
const toes = { ...tall, h: [201, 94], f: [202, 194], t: 58, w: [257, 60] };
const tucked = { F: [155, 165], T: 160 };

const curl = [stand, { ...stand, a: [88, -58] }];
const press = [{ ...face, a: [62, -84] }, { ...face, a: [-76, -96] }];
const raise = [{ ...face, a: [80, 84] }, { ...face, a: [2, -3] }];
const splitSquat = (a, end = a) => [{ ...long, a }, { ...low, a: end }];
const rdl = [{ ...stand, h: [193, 106], f: [194, 206], w: [201, 112] }, { ...hinge, w: [206, 167] }];
const rowing = [{ ...bent, w: [212, 162] }, { ...bent, w: [184, 124] }];
const oneLeg = [{ ...stand, h: [190, 106], f: [190, 206], L: [90, 90] }, { h: [178, 111], b: -8, f: [190, 206], t: 0, L: [176, 177], a: [91, 91] }];
const march = (foot, d) => {
  const lift = { f: foot, t: 10 }, plant = { F: [195, 206], T: 0 }, fwd = [55, -d], bk = [118, 28];
  return [{ ...stand, F: lift.f, T: 10, a: fwd, A: bk }, { ...stand, a: [86, 0], A: [86, 0], ...plant }, { ...stand, ...lift, ...plant, a: bk, A: fwd }];
};
const triceps = [{ ...stand, a: [-84, 140] }, { ...stand, a: [-88, 270] }];
const chestPress = (sat) => [{ ...sat, a: [128, -10] }, { ...sat, a: [6, 2] }];
const sideStep = (x, X, h) => ({ h: [h, 126], b: -90, f: [x, 206], F: [X, 206], k: [x + 4, 164], K: [X - 4, 164], e: [h + 30, 98], w: [h + 6, 88] });

const BENCH = ['box', 62, 138, 162], LONG_BENCH = ['box', 74, 208, 158], CHAIR = ['chair', 108, 178, 180];

export const DEMOS = {
  'Bodyweight squat': { poses: [{ ...up, a: [70, 50] }, { ...squat, a: [0, -6] }] },
  'Chair squat': { scene: [CHAIR], poses: [{ ...up, h: [210, 106], f: [210, 206], a: [70, 50] }, { ...squat, h: [162, 159], f: [210, 206], a: [0, -6] }] },
  'Reverse lunge': { poses: [{ ...stand, h: [232, 106], f: [232, 206], F: [232, 206], T: 0, a: [120, 30] }, { ...long, h: [212, 118], F: [178, 186], T: 60, a: [120, 30] }, { ...low, a: [120, 30] }] },
  'Glute bridge': { scene: ['mat'], poses: [bridge, lifted] },
  'Bird dog': { scene: ['mat'], poses: [{ ...all4, L: [90, 180], T: 180, A: [90, 90] }, { ...all4, L: [176, 178], T: 172, A: [-10, -10] }] },
  'Dead bug': { scene: ['mat'], poses: [{ ...back, l: [-90, 0], a: [-90, -90], L: [-90, 0], A: [-90, -90] }, { ...back, l: [-90, 0], a: [-90, -90], L: [-12, -4], A: [-174, -176] }] },
  'Plank': { scene: ['mat'], poses: [{ ...plank(6), e: [241, 206], w: [272, 208] }, { ...plank(6.7), e: [241, 206], w: [272, 208] }] },
  'Superman': { scene: ['mat'], poses: [{ h: [170, 201], b: -1, l: [180, 180], t: 172, a: [2, 2] }, { h: [170, 201], b: -17, l: [191, 193], t: 190, a: [-14, -16] }] },
  'Wall push-up': { scene: [['wall', 287]], poses: [wallUp(-72, 0), wallUp(-62, 12)] },
  'Push-up': { scene: ['mat'], poses: [plank(17), plank(3)] },
  'Pike push-up': { scene: ['mat'], poses: [{ h: [149, 100.2], b: 60, f: [112, 193], t: 80, w: [210, 206] }, { h: [172, 113], b: 72, f: [112, 193], t: 80, w: [210, 206] }] },
  'Dead hang': { front: true, scene: ['bar'], poses: [{ ...hang, h: [193.5, 135] }, { ...hang, h: [196.5, 135] }] },
  'Pull-up': { front: true, scene: ['bar'], poses: [hang, over] },
  'High knees': { poses: march([241, 158], 55) },
  'Mountain climber': { scene: ['mat'], poses: [
    { ...top, f: [84, 193], F: [192, 188], T: 60 }, { ...top, h: [180, 146], b: -1, f: [136, 180], F: [140, 180], T: 85 }, { ...top, f: [192, 188], t: 60, F: [84, 193], T: 85 }] },
  'Goblet squat': { scene: ['dbUp'], poses: [{ ...up, a: [74, -42] }, { ...squat, a: [76, -30] }] },
  'Dumbbell curl': { scene: ['db'], poses: curl },
  'Shoulder press': { front: true, scene: ['db'], poses: press },
  'Bent-over row': { scene: ['db'], poses: rowing },
  'Romanian deadlift': { scene: ['db'], poses: rdl },
  'Dumbbell bench press': { scene: [LONG_BENCH, 'db'], poses: [{ ...onBench, a: [28, -86] }, { ...onBench, a: [-86, -90] }] },
  'Kettlebell deadlift': { scene: ['kb'], poses: [{ h: [156, 150], b: -32, f: [194, 206], t: 0, w: [206, 183] }, { ...stand, h: [194, 106], f: [194, 206], w: [200, 112] }] },
  'Kettlebell swing': { scene: ['kb'], poses: [{ ...bent, h: [154, 120], b: -24, f: [190, 206], a: [120, 128] }, { ...stand, h: [190, 106], f: [190, 206], a: [2, 0] }] },
  'Band row': { scene: ['mat', 'band'], poses: [{ h: [130, 201], b: -86, l: [1, 1], t: -88, a: [20, 12] }, { h: [130, 201], b: -92, l: [1, 1], t: -88, a: [136, 2] }] },
  'Band curl': { scene: ['bandfoot'], poses: curl },
  'Barbell deadlift': { scene: ['barbell'], poses: [{ h: [156, 147], b: -32, f: [194, 206], t: 0, w: [205, 180] }, { ...stand, h: [194, 106], f: [194, 206], w: [203, 112] }] },
  'Barbell back squat': { scene: ['backbar'], poses: [{ ...up, a: [118, -100] }, { ...squat, b: -58, a: [140, -72] }] },
  'Lat pulldown': { front: true, scene: ['pulldown', ['box', 168, 222, 170], 'thighpad'], poses: [{ ...seated, w: [243, 36] }, { ...seated, w: [243, 86] }] },
  'Leg press': { scene: ['press'], poses: [{ h: [120, 176], b: -128, f: [183, 140], t: -118, a: [70, 30] }, { h: [120, 176], b: -128, f: [207, 130], t: -118, a: [70, 30] }] },
  'Child’s pose': { scene: ['mat'], poses: [{ ...all4, hd: 0 }, { h: [141, 164], b: -1, hd: -4, f: [120, 206], t: 180, w: [236, 209] }, { h: [124, 187], b: 10, hd: -8, f: [120, 206], t: 180, w: [244, 209] }] },
  'Cobra stretch': { scene: ['mat'], poses: [{ h: [162, 201], b: -3, l: [180, 180], t: 178, w: [214, 209] }, { h: [162, 201], b: -44, hd: -10, l: [180, 180], t: 178, w: [214, 209] }] },
  'Seated forward fold': { scene: ['mat'], poses: [{ h: [130, 201], b: -88, l: [1, 1], t: -88, w: [180, 183] }, { h: [130, 201], b: -34, hd: 12, l: [1, 1], t: -88, w: [226, 187] }] },
  'Barbell bench press': { scene: [LONG_BENCH, 'barsmall'], poses: [{ ...onBench, a: [28, -86] }, { ...onBench, a: [-86, -90] }] },
  'Barbell row': { scene: ['barsmall'], poses: rowing },
  'Barbell overhead press': { front: true, scene: ['barfront'], poses: [{ ...face, w: [235, 54] }, { ...face, w: [235, -11] }] },
  'Machine chest press': { scene: ['seat', 'handle'], poses: chestPress(sit) },
  'Cable row': { scene: [['box', 96, 168, 205, 12], ['cable', 318, 130], 'footplate'], poses: [{ ...row, a: [14, 8] }, { ...row, b: -92, a: [136, 2] }] },
  'Triceps pushdown': { scene: ['cabletop'], poses: [{ ...stand, h: [178, 106], b: -86, f: [178, 206], a: [95, -30] }, { ...stand, h: [178, 106], b: -86, f: [178, 206], a: [95, 78] }] },
  'Leg extension': { scene: ['seat', 'pad'], poses: [{ ...sit, l: [4, 96], t: 6, w: [156, 150] }, { ...sit, l: [2, 4], t: -80, w: [156, 150] }] },
  'Leg curl': { scene: ['seat', 'padunder'], poses: [{ ...sit, l: [2, 6], t: -80, w: [156, 150] }, { ...sit, l: [4, 108], t: 18, w: [156, 150] }] },
  'Kneeling push-up': { scene: ['mat'], poses: [{ ...heel, l: [146, 195], b: -34 }, { ...heel, l: [169, 195], b: -11 }] },
  'Superman pull': { scene: ['mat'], poses: [{ h: [172, 201], b: -15, l: [188, 190], t: 186, e: [259, 177], w: [290, 169] }, { h: [172, 201], b: -17, l: [188, 190], t: 186, e: [198, 185], w: [229, 192] }] },
  'Reverse plank': { scene: ['mat'], poses: [{ h: [167.1, 201], b: 243, f: [267, 204], t: -80, w: [120, 209] }, { h: [174, 167], b: 201, f: [267, 204], t: -60, w: [120, 209] }] },
  'Inchworm': { scene: ['mat'], poses: [
    { h: [92, 106], b: 62, hd: 12, f: [100, 206], t: 0, w: [138, 209] }, { h: [146, 112], b: 50, f: [100, 197], t: 45, w: [194, 209] }, { h: [195, 163.5], b: -17, f: [100, 193], t: 85, w: [248, 209] }] },
  'March in place': { poses: march([230, 172], 30) },
  'Step back and reach': { poses: [{ ...stand, h: [215, 106], f: [215, 206], F: [215, 206], T: 0 }, { ...stand, h: [206, 109], f: [215, 206], F: [186, 192], T: 45, a: [10, -10] }, { ...stand, h: [194, 111], b: -88, f: [215, 206], F: [148, 193], T: 70, a: [-74, -78] }] },
  'Squat jump': { poses: [{ ...squat, a: [128, 124] }, { ...up, a: [40, 20] }, { ...up, h: [198, 86], f: [195, 180], t: 65, a: [-66, -74] }] },
  'Squat thrust': { scene: ['mat'], poses: [{ h: [174, 158], b: -14, f: [196, 196], t: 45, w: [232, 209] }, { h: [178, 145], b: 0, f: [140, 180], t: 80, w: [232, 209] }, { ...top, f: [84, 193] }] },
  'Squat to press': { scene: ['db'], poses: [{ ...squat, a: [62, -76] }, { ...up, a: [66, -80] }, { ...up, a: [-84, -88] }] },
  'The hundred': { scene: ['mat'], poses: [{ h: [165, 201], b: 200, l: [-38, -38], a: [-6, -6] }, { h: [165, 201], b: 200, l: [-38, -38], a: [14, 14] }] },
  'Roll-up': { scene: ['mat'], poses: [{ h: [175, 201], b: 180, l: [1, 1], t: -88, a: [180, 180] }, { h: [175, 201], b: 312, l: [1, 1], t: -88, a: [384, 384] }] },
  'Single-leg stretch': { scene: ['mat'], poses: [{ ...curled, l: [-30, -30], L: [-108, 8] }, { ...curled, l: [-108, 8], L: [-30, -30] }] },
  'Double-leg stretch': { scene: ['mat'], poses: [{ ...curled, l: [-108, 8] }, { ...curled, l: [-32, -32], a: [-150, -150] }] },
  'Leg circles': { scene: ['mat'], poses: [[184, 102], [200, 111], [184, 120], [150, 118], [146, 107], [166, 102], [184, 102]].map((f) => (
    { h: [165, 201], b: 180, k: [(165 + f[0]) / 2, (201 + f[1]) / 2], f, t: -105, L: [1, 1], a: [6, 6] })) },
  'Side leg lift': { front: true, scene: ['mat'], poses: [0, 1].map((n) => (
    { h: [182, 191], b: 180, l: n ? [-32, -32] : [1, 1], t: n ? -110 : -75, L: [3, 3], T: -75, a: [22, 60], A: [182, 182] })) },
  'Swimming': { scene: ['mat'], poses: [{ h: [172, 201], b: -13, l: [180, 181], t: 178, L: [191, 193], T: 190, a: [-22, -24], A: [0, 2] }, { h: [172, 201], b: -13, l: [191, 193], t: 190, L: [180, 181], T: 178, a: [0, 2], A: [-22, -24] }] },
  'Leg pull': { scene: ['mat'], poses: [{ ...top, l: [163, 163], t: 75, F: [84, 193], T: 85 }, { ...top, l: [185, 185], t: 105, F: [84, 193], T: 85 }] },
  'Teaser': { scene: ['mat'], poses: [{ h: [185, 201], b: 180, l: [1, 1], t: -80, a: [180, 180] }, { h: [185, 201], b: 234, l: [-42, -42], t: -70, a: [324, 324] }] },
  'Hand-resisted curl': { poses: [{ ...stand, a: [88, 52], W: [212, 97], Bend: 1 }, { ...stand, a: [88, -50], W: [220, 50], Bend: 1 }] },
  'Machine shoulder press': { front: true, scene: [['box', 168, 222, 170], 'backpad', 'levers'], poses: [{ ...seated, a: [58, -84] }, { ...seated, a: [-74, -96] }] },
  'Doorway row': { scene: [['wall', 287]], poses: [leaning(-105, [259, 76]), leaning(-92, [259, 76])] },
  'Split squat': { poses: splitSquat([120, 30]) },
  'Bulgarian split squat': { scene: [CHAIR], poses: [{ ...long, h: [218, 109], b: -86, f: [240, 206], F: [166, 163], T: 180 }, { ...long, h: [202, 153], b: -76, f: [240, 206], F: [166, 163], T: 180 }].map((p) => ({ ...p, a: [91, 88] })) },
  'Step-up': { scene: [['box', 218, 290, 193]], poses: [
    { h: [210, 112], b: -76, f: [250, 176], t: 0, F: [196, 206], T: 0, a: [100, 60] }, { h: [234, 92], b: -82, f: [250, 176], t: 0, F: [204, 172], T: 35, a: [95, 55] }, { h: [247, 76], b: -90, f: [250, 176], t: 0, F: [244, 176], T: 0, a: [92, 80] }] },
  'Wall sit': { scene: [['wall', 112]], poses: [{ h: [149, 154], b: -90, f: [199, 206], t: 0, w: [193, 134] }, { h: [149, 156], b: -90, f: [199, 206], t: 0, w: [193, 135] }] },
  'Single-leg glute bridge': { scene: ['mat'], poses: [{ ...bridge, L: [-42, -42] }, { ...lifted, L: [-20, -20] }] },
  'Hip thrust': { scene: [BENCH], poses: [thrust, level] },
  'Single-leg hip thrust': { scene: [BENCH], poses: [{ ...thrust, L: [-26, -26] }, { ...level, L: [-2, -2] }] },
  'Single-leg deadlift': { poses: oneLeg },
  'Calf raise': { scene: [['wall', 287]], poses: [tall, toes] },
  'Single-leg calf raise': { scene: [['wall', 287]], poses: [{ ...tall, ...tucked }, { ...toes, F: [161, 153], T: 160 }] },
  'Incline push-up': { scene: [['box', 232, 312, 160]], poses: [plank(39, [241, 147]), plank(24, [241, 147])] },
  'Decline push-up': { scene: [BENCH], poses: [plank(0, [256, 209], [98, 144]), plank(-15, [252, 209], [98, 144])] },
  'Close-grip push-up': { scene: ['mat'], poses: [plank(17, [226, 209]), plank(3, [226, 209])] },
  'Chair dip': { scene: [['chair', 72, 138, 162]], poses: [dip, dipped] },
  'One-arm doorway row': { scene: [['wall', 287]], poses: [{ ...leaning(-105, [259, 76]), A: [110, 40] }, { ...leaning(-92, [259, 76]), A: [118, 30] }] },
  'Side plank': { front: true, scene: ['mat'], poses: [
    { h: [183, 192], b: -36, L: [177, 177], l: [178, 178], t: 20, T: 20, A: [-90, -90], e: [240, 206], w: [252, 208] }, { h: [180, 171], b: -17, L: [164, 164], l: [166, 166], t: 20, T: 20, A: [-90, -90], e: [240, 206], w: [252, 208] }] },
  'Hollow hold': { scene: ['mat'], poses: [{ h: [190, 201], b: 197, l: [-17, -17], t: -60, a: [197, 197] }, { h: [190, 201], b: 199, l: [-19, -19], t: -60, a: [199, 199] }] },
  'Bicycle crunch': { scene: ['mat'], poses: [{ h: [190, 201], b: 202, l: [-16, -14], L: [-120, -10], a: [-60, 200] }, { h: [190, 201], b: 204, l: [-120, -10], L: [-16, -14], a: [-40, 210] }] },
  'Leg raise': { scene: ['mat'], poses: [{ h: [190, 201], b: 180, l: [-5, -5], a: [6, 6] }, { h: [190, 201], b: 180, l: [-88, -88], a: [6, 6] }] },
  'One-arm row': { scene: ['db', ['box', 232, 312, 160]], poses: rowing.map((p) => ({ ...p, W: [246, 148] })) },
  'Dumbbell floor press': { scene: ['mat', 'db'], poses: [{ h: [190, 201], b: 180, f: [240, 206], t: 0, a: [9, -88] }, { h: [190, 201], b: 180, f: [240, 206], t: 0, a: [-86, -90] }] },
  'Lateral raise': { front: true, scene: ['dbEnd'], poses: raise },
  'Reverse fly': { front: true, scene: ['dbEnd'], poses: [{ a: [94, 90] }, { a: [-8, -12] }].map((p) => ({ h: [195, 112], b: -90, tl: 22, nk: 6, k: [217, 160], f: [217, 206], ...p })) },
  'Hammer curl': { scene: ['dbTurn'], poses: curl },
  'Overhead triceps extension': { scene: ['dbUp'], poses: triceps },
  'Dumbbell split squat': { scene: ['db'], poses: splitSquat([90, 86]) },
  'Single-leg Romanian deadlift': { scene: ['db'], poses: oneLeg },
  'Incline dumbbell press': { scene: ['incline', 'db'], poses: [{ ...incline, a: [48, -88] }, { ...incline, a: [-86, -90] }] },
  'Band squat': { scene: ['bandfoot'], poses: [{ ...up, a: [70, -70] }, { ...squat, a: [78, -62] }] },
  'Band split squat': { scene: ['bandfoot'], poses: splitSquat([70, -70]) },
  'Band Romanian deadlift': { scene: ['bandfoot'], poses: rdl },
  'Band glute bridge': { scene: ['mat', 'bandthigh'], poses: [bridge, lifted] },
  'Band lateral walk': { front: true, scene: ['bandknees'], poses: [sideStep(188, 150, 169), { ...sideStep(214, 150, 176), f: [214, 196] }, sideStep(240, 150, 195), { ...sideStep(240, 178, 212), F: [178, 196] }, sideStep(240, 202, 221)] },
  'Band chest press': { scene: ['bandback'], poses: chestPress(stand) },
  'Band push-up': { scene: ['mat', 'bandback'], poses: [plank(17), plank(3)] },
  'Band overhead press': { front: true, scene: ['bandfeet'], poses: press },
  'Band lateral raise': { front: true, scene: ['bandfeet'], poses: raise },
  'Band pull-apart': { front: true, scene: ['bandhands'], poses: [{ ...face, e: [218, 62], w: [209, 62] }, { ...face, e: [248, 50], w: [280, 51] }] },
  'Band bent-over row': { scene: ['bandfoot'], poses: rowing },
  'Band pulldown': { scene: ['banddoor'], poses: [{ h: [176, 157], b: -86, f: [126, 206], t: 180, a: [-50, -50] }, { h: [176, 157], b: -92, f: [126, 206], t: 180, a: [72, -58] }] },
  'Band triceps extension': { scene: ['bandheel'], poses: triceps },
  'Assisted pull-up': { front: true, scene: ['bar', 'kneepad'], poses: [{ ...hang, f: [209, 186] }, { ...over, f: [209, 139] }] },
  'Machine calf raise': { scene: ['shoulderpad', ['box', 203, 236, 209, 12]], poses: [{ ...stand, h: [197, 100], f: [197, 200], t: -25, a: [60, -80] }, { ...stand, h: [203, 84], f: [203, 184], t: 45, a: [60, -80] }] },
  'Hip abduction machine': { front: true, scene: [['box', 160, 230, 170], 'backpad', 'sidepads'], poses: [{ ...seated, k: [209, 161], f: [209, 206], e: [226, 122], w: [222, 148] }, { ...seated, k: [240, 158], f: [240, 203], e: [226, 122], w: [222, 148] }] },
  'Pec fly machine': { front: true, scene: [['box', 168, 222, 170], 'backpad', 'grips'], poses: [{ ...seated, e: [247, 98], w: [278, 94] }, { ...seated, e: [229, 114], w: [204, 108] }] },
  'Face pull': { scene: ['rope'], poses: [{ ...stand, h: [170, 106], f: [170, 206], e: [201, 41], w: [232, 34] }, { ...stand, h: [170, 106], b: -92, f: [170, 206], e: [178, 47], w: [197, 24] }] },
  'Cable curl': { scene: [['cable', 318, 200]], poses: curl.map((p) => ({ ...p, h: [180, 106], f: [180, 206] })) },
  'Barbell Romanian deadlift': { scene: ['barbell'], poses: rdl },
  'Barbell hip thrust': { scene: [BENCH, 'barhip'], poses: [{ ...thrust, w: [166, 157] }, { ...level, w: [180, 122] }] },
  'Sumo squat': { front: true, scene: ['dbUp'], poses: [{ h: [195, 112], b: -90, k: [221, 159], f: [236, 206], w: [195.5, 108] }, { h: [195, 158], b: -90, k: [243, 168], f: [236, 206], w: [195.5, 155] }] },
  'Lateral lunge': { front: true, poses: [{ h: [195, 118], b: -90, k: [228, 162], f: [250, 206], F: [140, 206], a: [70, -150] }, { h: [232, 156], b: -90, k: [265, 168], f: [250, 206], F: [140, 206], a: [70, -150] }] },
  'Good morning': { scene: ['backbar'], poses: [{ ...up, h: [193, 106], f: [194, 206], a: [118, -100] }, { ...hinge, a: [194, -24] }] },
  'Hamstring walkout': { scene: ['mat'], poses: [lifted, { ...lifted, b: 154, hd: 26, f: [238, 200] }, { ...lifted, b: 161, hd: 19, f: [256, 206], t: -30 }] },
  'Donkey kick': { scene: ['mat'], poses: [{ ...all4, L: [90, 180], T: 180 }, { ...all4, L: [184, 272], T: 180 }] },
  'Clamshell': { front: true, scene: ['mat'], poses: [[217, 202], [222, 160]].map((k) => ({ h: [182, 191], b: 180, k, f: [242, 188], t: 10, K: [214, 206], F: [244, 196], T: 10, a: [22, 60], A: [182, 182] })) },
  'Seated calf raise': { scene: [CHAIR, 'db'], poses: [{ h: [150, 160], b: -90, f: [204, 206], t: 0, w: [184, 138] }, { h: [150, 160], b: -90, f: [205, 194], t: 48, w: [184, 129] }] },
  'Hip adduction machine': { front: true, scene: [['box', 160, 230, 170], 'backpad', 'innerpads'], poses: [{ ...seated, k: [240, 158], f: [240, 203], e: [226, 122], w: [222, 148] }, { ...seated, k: [217, 161], f: [217, 206], e: [226, 122], w: [222, 148] }] },
  'Farmer’s carry': { scene: ['db'], poses: march([224, 184], 0).map((p) => ({ ...p, a: [92, 88], A: [84, 86] })) },
  'Back extension': { scene: ['hippad'], poses: [{ h: [190, 122], b: 52, f: [120, 192], a: [172, 12] }, { h: [190, 122], b: -45, f: [120, 192], a: [75, -85] }] },
  'Straight-arm pulldown': { scene: ['cabletop'], poses: [{ ...stand, h: [178, 106], b: -80, f: [178, 206], a: [-22, -20] }, { ...stand, h: [178, 106], b: -80, f: [178, 206], a: [76, 80] }] },
  'Dumbbell pullover': { scene: [LONG_BENCH, 'dbUp'], poses: [{ ...onBench, a: [-90, -90] }, { ...onBench, a: [-164, -170] }] },
  'Shrug': { front: true, scene: ['db'], poses: [{ ...face, a: [84, 90] }, { ...face, tl: 66, nk: 23, a: [84, 90] }].map((p) => ({ tl: 58, nk: 29, ...p })) },
  'Upright row': { front: true, scene: ['db'], poses: [{ ...face, e: [225, 84], w: [209, 112] }, { ...face, e: [246, 46], w: [217, 62] }] },
  'Renegade row': { scene: ['mat', 'db'], poses: [{ ...plank(17), W: [233, 209] }, { ...plank(17), w: [208, 161], W: [233, 209] }] },
  'Front raise': { scene: ['dbEnd'], poses: [{ ...stand, a: [84, 80] }, { ...stand, a: [2, -2] }] },
  'Triceps kickback': { scene: ['dbTurn'], poses: [{ ...bent, a: [166, 86] }, { ...bent, a: [166, 168] }] },
  'Wall handstand': { scene: [['wall', 287]], poses: [0, 2].map((n) => ({ root: 's', s: [229, 149 - n], b: 101, hd: -8, l: [-79, -79], t: -105, w: [229, 209] })) },
  'Crunch': { scene: ['mat'], poses: [{ h: [190, 201], b: 180, f: [240, 206], t: 0, a: [-75, 165] }, { h: [190, 201], b: 205, f: [240, 206], t: 0, a: [-50, 196] }] },
  'Russian twist': { front: true, scene: ['mat'], poses: [{ h: [195, 190], b: -84, k: [224, 158], f: [216, 200], w: [250, 158], W: [232, 166] }, { h: [195, 190], b: -96, k: [224, 158], f: [216, 200], w: [158, 166], W: [140, 158] }] },
  'Flutter kicks': { scene: ['mat'], poses: [{ h: [190, 201], b: 180, l: [-32, -30], L: [-9, -9], a: [6, 6] }, { h: [190, 201], b: 180, l: [-9, -9], L: [-32, -30], a: [6, 6] }] },
  'Plank shoulder tap': { scene: ['mat'], poses: [{ ...plank(17), w: [240, 166], W: [233, 209] }, { ...plank(17), w: [229, 209], W: [233, 209] }, { ...plank(17), w: [229, 209], W: [240, 166] }] },
  'Bear plank': { scene: ['mat'], poses: [{ ...all4, f: [121, 193], t: 80 }, { ...all4, h: [171, 149], b: -5, f: [121, 193], t: 80 }] },
  'Hanging knee raise': { front: true, scene: ['bar'], poses: [hang, { ...hang, k: [212, 130], f: [211, 174] }] },
  'Cable crunch': { scene: ['cabletop'], poses: [{ h: [176, 157], b: -84, f: [126, 206], t: 180, w: [205, 80] }, { h: [176, 157], b: -22, hd: 20, f: [126, 206], t: 180, w: [252, 122] }] },
  'Band woodchop': { front: true, scene: ['banddoor'], poses: [
    { h: [195, 112], b: -90, k: [221, 159], f: [236, 206], e: [238, 48], w: [242, 22], E: [203, 40], W: [232, 27] }, { h: [195, 116], b: -92, k: [224, 160], f: [236, 206], e: [232, 72], w: [224, 92], E: [188, 82], W: [212, 96] }, { h: [195, 120], b: -94, k: [226, 161], f: [236, 206], e: [190, 84], w: [164, 106], E: [156, 86], W: [152, 112] }] },
  'Jumping jack': { front: true, poses: [{ h: [195, 106], b: -90, f: [207, 206], a: [80, 84] }, { h: [195, 97], b: -90, f: [224, 191], a: [10, 0] }, { h: [195, 111], b: -90, f: [236, 206], a: [-58, -76] }] },
  'Butt kick': { poses: [{ ...stand, f: [152, 146], t: 110, F: [195, 206], T: 0, a: [118, 28], A: [55, -40] }, { ...stand, F: [195, 206], T: 0, a: [86, 0], A: [86, 0] }, { ...stand, F: [152, 146], T: 110, a: [55, -40], A: [118, 28] }] },
  'Shadow boxing': { poses: [{ h: [186, 111], b: -82, f: [216, 206], t: 0, F: [152, 203], T: 20, a: [-4, -4], A: [72, -66] }, { h: [188, 111], b: -80, f: [216, 206], t: 0, F: [152, 203], T: 20, a: [72, -66], A: [-4, -4] }] },
  'Downward dog': { scene: ['mat'], poses: [{ ...all4, f: [121, 193], t: 80, w: [236, 209] }, { h: [160, 110], b: 51, hd: 6, f: [122, 200], t: 35, w: [236, 209] }] },
  'Hip flexor stretch': { scene: ['mat'], poses: [{ h: [180, 153], b: -90, f: [236, 206], t: 0, F: [136, 203], T: 180, a: [120, 30] }, { h: [200, 158], b: -94, f: [236, 206], t: 0, F: [136, 203], T: 180, a: [120, 30] }] },
  'Standing quad stretch': { scene: [['wall', 287]], poses: [{ ...stand, f: [158, 142], t: 130, F: [195, 206], T: 0, w: [172, 106], W: [257, 66] }, { ...stand, f: [166, 118], t: 150, F: [195, 206], T: 0, w: [168, 106], W: [257, 66] }] },
  'Wall calf stretch': { scene: [['wall', 287]], poses: [{ h: [194, 113], b: -76, f: [224, 206], t: 0, F: [160, 206], T: 0, w: [259, 78] }, { h: [205, 117], b: -74, f: [224, 206], t: 0, F: [160, 206], T: 0, w: [259, 78] }] },
  'Butterfly stretch': { front: true, scene: ['mat'], poses: [[236, 170], [248, 192]].map((k) => ({ h: [195, 190], b: -90, k, f: [206, 201], e: [232, 158], w: [208, 184] })) },
  'Standing side bend': { front: true, poses: [{ ...face, a: [-78, -92], A: [96, 92] }, { ...face, b: -112, a: [-108, -140], A: [100, 92] }] },
  'Overhead triceps stretch': { front: true, poses: [{ ...face, e: [232, 24], w: [212, 44], W: [218, 6], E: [188, 18] }, { ...face, e: [222, 18], w: [206, 42], W: [211, 0], E: [182, 15] }] },
  'Cross-body shoulder stretch': { front: true, poses: [{ ...face, e: [198, 72], w: [168, 80], E: [160, 76], W: [186, 70] }, { ...face, e: [188, 58], w: [157, 60], E: [158, 76], W: [180, 56] }] },
  'Knees-to-chest stretch': { scene: ['mat'], poses: [{ ...back, l: [-112, -2], a: [-52, -20], t: -70 }, { ...back, l: [-138, -14], a: [-70, -12], t: -80 }] },
  // Moves the library no longer has, which past workouts may still name.
  'Towel curl': { scene: ['bandfoot'], poses: [{ ...stand, f: [232, 192], F: [195, 206], T: 0, a: [88, 30] }, { ...stand, f: [240, 172], F: [195, 206], T: 0, a: [88, -40] }] },
  'Towel row': { scene: ['mat', 'band'], poses: [{ h: [130, 201], b: -86, f: [226, 202], t: -88, a: [20, 12] }, { h: [130, 201], b: -92, f: [206, 202], t: -88, a: [136, 2] }] },
};
/* A move someone made themselves has no demo, so the figure just stands there. */
export const NO_DEMO = { front: true, poses: [raise[0], raise[0]] };
