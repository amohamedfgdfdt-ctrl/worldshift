// Shop and garage exteriors (procedural shells in the same vertex-coloured style as the other buildings).
// Product cues follow the user's reference photos (grocery with crates of produce, a cafe with an awning and tables,
// a feed store with sacks, a spice shop with open sacks and hanging goods). These are NOT copies of the photos.
// Real scanned props (Poly Haven, CC0) are used for the shop UI icons and the interior view; see assets/models/props/.
import { ModelBuilder, hex } from './geometry.js';

function shell(b, o) {
  const { w = 8, d = 7, h = 3.6, wall, trim = 0xf1ece0, roof = 0x8a8f94 } = o;
  b.box(w + 1.0, 0.3, d + 1.2, 0, 0, 0, hex(0x9a978f));                     // slab
  b.box(w, h, d, 0, 0.3, -0.2, hex(wall), { jitter: 0.05 });                 // body
  b.box(w + 0.5, 0.25, d + 0.5, 0, h + 0.3, -0.2, hex(roof));                // flat roof with a parapet lip
  b.box(w + 0.5, 0.6, 0.2, 0, h + 0.55, d / 2 - 0.15, hex(trim));
  // shop window and door on the front (+z)
  b.box(3.4, 1.7, 0.14, -1.6, 1.0, d / 2 - 0.1, hex(0x5f86a6));
  b.box(3.6, 0.12, 0.2, -1.6, 2.75, d / 2 - 0.1, hex(trim));
  b.box(1.1, 2.1, 0.16, 1.9, 0.3, d / 2 - 0.1, hex(0x4a3524));
  return { w, d, h };
}
function awning(b, x, y, z, w, d, c1, c2, n = 8) {
  const sw = w / n;
  for (let i = 0; i < n; i++) b.box(sw, 0.1, d, x - w / 2 + sw * (i + 0.5), y + 0.1, z, hex(i % 2 ? c1 : c2), { rx: 0.38 });   // striped canvas sloping down to the street
}
function crate(b, x, z, color, h = 0.5) { b.box(0.9, h, 0.7, x, 0.3, z, hex(0x8a6a43)); b.box(0.8, 0.14, 0.6, x, 0.3 + h, z, hex(color), { jitter: 0.2 }); }
function sack(b, x, z, color) { b.box(0.6, 0.8, 0.45, x, 0.3, z, hex(color), { jitter: 0.12 }); b.box(0.5, 0.14, 0.35, x, 1.1, z, hex(color)); }

export function shopGrocery() {
  const b = new ModelBuilder();
  const s = shell(b, { wall: 0xe8dcc0 });
  b.box(8.4, 0.9, 0.2, 0, 3.2, s.d / 2 + 0.05, hex(0x2f6b3c));              // green fascia
  awning(b, 0, 3.0, s.d / 2 + 0.9, 8.2, 1.8, 0x2f6b3c, 0xf1ece0);
  for (let i = 0; i < 4; i++) crate(b, -3.2 + i * 1.05, s.d / 2 + 0.9, [0xc9402b, 0xe0a82e, 0x6a9a3a, 0xd96b2b][i]);   // produce crates out front
  crate(b, 3.0, s.d / 2 + 0.9, 0x7fae3f);
  return b.build();
}
export function shopCafe() {
  const b = new ModelBuilder();
  const s = shell(b, { wall: 0xf3ece0, roof: 0x6b5b4b });
  b.box(8.4, 0.8, 0.2, 0, 3.25, s.d / 2 + 0.05, hex(0x3b2a20));
  awning(b, 0, 3.05, s.d / 2 + 1.0, 8.2, 2.0, 0xb23a2e, 0xf3ece0);
  for (let i = 0; i < 2; i++) {                                           // two tables with chairs on the pavement
    const x = -2.4 + i * 3.6, z = s.d / 2 + 1.6;
    b.cyl(0.55, 0.55, 0.08, x, 0.3 + 0.78, z, hex(0x6b4a2e), { seg: 12 });
    b.cyl(0.07, 0.07, 0.78, x, 0.3, z, hex(0x3b2a20), { seg: 6 });
    b.box(0.4, 0.45, 0.4, x - 0.95, 0.3, z, hex(0xb23a2e)); b.box(0.4, 0.45, 0.4, x + 0.95, 0.3, z, hex(0xb23a2e));
  }
  b.cyl(0.35, 0.35, 0.9, 3.4, 4.2, -2.5, hex(0x8a8f94), { seg: 8 });       // roof vent
  return b.build();
}
export function shopFeed() {
  const b = new ModelBuilder();
  const s = shell(b, { wall: 0xb89a6e, trim: 0xe6d9b8, roof: 0x7a5a3a, h: 4.0 });
  b.gable(8.8, 1.6, 7.8, 0, 4.4, -0.2, hex(0x7a5a3a), { jitter: 0.1 });
  b.box(2.6, 2.3, 0.2, -1.6, 0.3, s.d / 2 + 0.0, hex(0x5a3a22));          // wide loading door
  for (let i = 0; i < 6; i++) sack(b, 2.0 + (i % 3) * 0.75, s.d / 2 + 0.9 + Math.floor(i / 3) * 0.55, [0xd6c79a, 0xc9b27c, 0xe3d9b8][i % 3]);
  b.box(1.4, 1.1, 0.9, -3.6, 0.3, s.d / 2 + 0.9, hex(0x8a6a43));          // feed trough
  return b.build();
}
export function shopSpice() {
  const b = new ModelBuilder();
  const s = shell(b, { wall: 0xd7b98a, trim: 0xf1e3c0, roof: 0x8a6b4a });
  b.box(8.4, 0.9, 0.2, 0, 3.15, s.d / 2 + 0.05, hex(0x7a3f22));
  awning(b, 0, 3.0, s.d / 2 + 0.8, 8.2, 1.6, 0xc9822e, 0x7a3f22, 10);
  const cols = [0xc9402b, 0xe0a82e, 0x8a5a2b, 0x6a8a3a, 0xd96b2b, 0xb8832e];
  for (let i = 0; i < 6; i++) { b.cyl(0.42, 0.34, 0.5, -3.4 + i * 1.2, 0.3, s.d / 2 + 0.9, hex(0x8a6a43), { seg: 10 }); b.cyl(0.36, 0.36, 0.14, -3.4 + i * 1.2, 0.8, s.d / 2 + 0.9, hex(cols[i]), { seg: 10, jitter: 0.2 }); }
  for (let i = 0; i < 5; i++) b.box(0.12, 0.7, 0.12, -3.0 + i * 1.5, 2.3, s.d / 2 + 0.1, hex(cols[i]));   // hanging goods
  return b.build();
}
export function garage() {
  const b = new ModelBuilder();
  b.box(12.0, 0.3, 20.0, 0, 0, 0, hex(0x8f8d88));
  b.box(12.0, 4.0, 8.0, 0, 0.3, -0.4, hex(0xc4c0b6), { jitter: 0.04 });
  b.box(12.4, 0.3, 8.4, 0, 4.3, -0.4, hex(0x555a60));
  for (let i = 0; i < 4; i++) {                                             // four service bays with roller doors
    const x = -4.5 + i * 3.0;
    b.box(2.6, 3.0, 0.16, x, 0.3, 3.65, hex(0x3a3f45));
    for (let k = 0; k < 5; k++) b.box(2.4, 0.07, 0.2, x, 0.6 + k * 0.55, 3.68, hex(0x5a6068));
  }
  for (const x of [-6,-3,0,3,6]) b.box(.09,.025,5.1,x,.31,6.7,hex(0xe6dfbd));
  b.box(12.0, 0.7, 0.2, 0, 3.7, 3.7, hex(0x2d5f8a));                        // sign band
  b.cyl(0.12, 0.12, 2.2, 5.6, 0.3, 4.4, hex(0x555a60), { seg: 6 });         // fuel pump post
  b.box(0.7, 1.2, 0.5, 5.6, 0.8, 4.4, hex(0xb23a2e));
  return b.build();
}
