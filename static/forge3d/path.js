// The world stands still and the creature walks through it. Its place there follows from how far it has walked, and from nothing else:
// a wide round, so it stays near, comes past everything and is seen from every side. Every renderer draws the world with this one place.
const ROUND = 2.6;          // the radius of its round, in creature sizes
export const HOME = { x: 0, z: 0, yaw: 0 };
// travel: how far it has walked forward (+z of its own body), size: how big it is. The point p of its own space stands at x + cos(yaw) p.x + sin(yaw) p.z, z - sin(yaw) p.x + cos(yaw) p.z.
export function placeAt(travel, size) { if (!travel) return HOME; const R = ROUND * size, a = travel / R; return { x: R * (1 - Math.cos(a)), z: R * Math.sin(a), yaw: a }; }
// A point, or with w = 0 a direction, of the world as the creature has it before itself.
export const toOwn = (p, [x, y, z], w = 1) => { const c = Math.cos(p.yaw), s = Math.sin(p.yaw), dx = x - w * p.x, dz = z - w * p.z; return [c * dx - s * dz, y, s * dx + c * dz]; };
export const toWorld = (p, [x, y, z], w = 1) => { const c = Math.cos(p.yaw), s = Math.sin(p.yaw); return [c * x + s * z + w * p.x, y, -s * x + c * z + w * p.z]; };
