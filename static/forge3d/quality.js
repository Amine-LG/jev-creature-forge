// Every number that differs between the picture qualities, and which one is in use. Nothing else lives here:
// who chooses a level, remembers it or measures the computer is the page's business.
// A level never changes the creature. The same phenotype goes in, and Jev is not asked again.
export const LEVELS = {
  light: {
    renderer: 'soft',            // soft: soft.js, on the processor. webgl: the graphics card
    detail: .46,                 // fineness of the body's mesh: corners sit U / 118 / detail apart
    texture: 1024,               // side of the painted skin, in points
    hairs: 3000,                 // most locks of hair or feathers
    scales: [1.5, 1, .87, .75, .64, .54, .46],          // picture sizes to choose from while it moves, finest first
    fps: 30,                     // wanted while it walks or dances
    slow: 14,                    // below this for a few seconds, suggest a lighter level
    place: [360, 640],           // width of the painted scenery: moving, still
    specks: 1,                   // how many fireflies, snowflakes or bubbles, as a share
    props: 1,                    // how many plants and stones, as a share
    shadow: { size: 96, soft: 0 },
  },
  medium: {
    renderer: 'soft', detail: .72, texture: 2048, hairs: 7000, scales: [1.5, 1.25, 1, .87, .75, .64], fps: 30, slow: 18, place: [480, 960], specks: 2, props: 1.6, shadow: { size: 192, soft: 1 },
  },
  high: {
    renderer: 'webgl', detail: 1, texture: 2048, hairs: 24000, scales: [2, 1.5, 1.25, 1], fps: 60, slow: 30, place: [1280, 1920], specks: 4, props: 3, shadow: { size: 2048, soft: 1 },
    shells: 24,                  // layers of short fur
    occlusion: true, focus: true, fog: true,          // ambient occlusion, depth of field, atmosphere
  },
};
export const ORDER = ['light', 'medium', 'high'];
let level = 'light', soft = 'light';
export const current = () => level;
// Whose numbers the processor draws with. While the graphics card has the picture the processor only keeps a Light creature
// ready underneath: with High's numbers it would paint a shadow of four million points and scenery for a cinema, and the page would stand still.
export const drawn = () => soft;
export const use = name => { if (LEVELS[name]) { level = name; soft = LEVELS[name].renderer === 'soft' ? name : 'light'; } return level; };
