// The maths behind dragging the clock, kept apart from the page so it can be tested.
// Positions are saved as percentages: sideways as a share of the window's width, vertical as a share
// of the wallpaper's height (the same units applyClockX / applyClockTop use).

export const LEFT_RANGE = [-40, 40];
export const TOP_RANGE = [0, 80];
const clamp = (v, [lo, hi]) => Math.max(lo, Math.min(hi, v));

/** Keep a pointer offset (px) inside what the clock can be saved at, so it follows the pointer all the
    way to the edge and stops there instead of jumping when released. `cur` is where it sits now. */
export function limitDrag(dx, dy, cur) {
  const lr = [Math.min(LEFT_RANGE[0], cur.left), Math.max(LEFT_RANGE[1], cur.left)];
  const tr = [Math.min(TOP_RANGE[0], cur.top), Math.max(TOP_RANGE[1], cur.top)];
  return {
    dx: clamp(dx, [((lr[0] - cur.left) / 100) * cur.width, ((lr[1] - cur.left) / 100) * cur.width]),
    dy: clamp(dy, [((tr[0] - cur.top) / 100) * cur.wallH, ((tr[1] - cur.top) / 100) * cur.wallH]),
  };
}

/** The position to save after a drag. `drop` is where the clock's top-left is now, pointer offset
    already included. `snapped` is the top-left of the cell it will settle in, or null (free mode). */
export function dropPosition({ dx, dy, drop, snapped, cur }) {
  let mx = dx, my = dy;
  if (snapped && drop) { mx += snapped.x - drop.x; my += snapped.y - drop.y; }
  return {
    left: clamp(cur.left + (mx / cur.width) * 100, LEFT_RANGE),
    top: clamp(cur.top + (my / cur.wallH) * 100, TOP_RANGE),
  };
}
