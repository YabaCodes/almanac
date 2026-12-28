// The heavy half of the exercise demos: the 3D player and what each demo
// shows. Loaded only when a demo is first opened, so the app itself starts
// as fast as without it.
import { ExercisePlayer } from "./player";
import details from "./details.json";

// Where the files copied by scripts/demos.mjs are served from.
const DATA = import.meta.env.BASE_URL + "demos";

export const detailsOf = (id) => details[id] || null;

// A player drawing into the canvas, with the working muscles in `accent`.
export const createDemo = (canvas, accent) =>
  new ExercisePlayer(canvas, {
    data: DATA,
    background: null,
    ...(accent ? { accent } : {}),
  });
