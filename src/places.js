// The island, in metres, exactly as laid out in survival_island_map.glb. North is -Z, east is +X.
export const LIMIT = 246;
export const SPAWN = { x: 0, z: 34, yaw: -1.42 }; // the map's own spawn marker, looking along the beach: fire, palms, the sun coming up over the water
// from: where you arrive. look: what you face.
export const PLACES = [
  { id: 'camp', name: 'The camp', x: 6.5, z: 30.5, r: 12, from: [1.2, 36.4], look: [7.5, 29.5], note: 'A lean-to, a fire and whatever the tide brought in.' },
  { id: 'hut', name: 'Beach hut', x: 30, z: 16, r: 13, from: [25.6, 26.6], look: [30, 15], note: 'Build zone A. Somebody knew what they were doing.' },
  { id: 'falls', name: 'Hidden falls', x: -13, z: -21, r: 17, from: [-8.6, -10.6], look: [-15, -31], pitch: 0.16, note: 'The only fresh water on the island.' },
  { id: 'wreck', name: 'The shipwreck', x: -51, z: 64, r: 17, from: [-61.5, 50], look: [-50, 65], note: 'She came over the reef and never left.' },
  { id: 'lookout', name: 'The lookout', x: 52, z: -66, r: 12, from: [51.5, -51.6], look: [14, 90], pitch: -0.2, note: 'Build zone D. You can see the whole lagoon from here.' },
  { id: 'jungle', name: 'Jungle clearing', x: 38, z: -20, r: 13, from: [33.5, -11.5], look: [40, -26], note: 'Build zone B. Flat ground and good timber.' },
  { id: 'headland', name: 'East headland', x: 104, z: 48, r: 13, from: [97, 42.5], look: [112, 56], note: 'Build zone C. First to see the sun.' },
  { id: 'reef', name: 'The reef', x: 20, z: 134, r: 24, from: [20, 121], look: [22, 140], pitch: -0.2, swim: true, note: 'Look down and swim forward to dive.' },
  { id: 'islet', name: 'The islet', x: 18, z: 196, r: 15, from: [12.5, 200.5], look: [10, 100], note: 'Three hundred steps of sand and a long swim home.' },
];
export const P = Object.fromEntries(PLACES.map((p) => [p.id, p]));
// a line about each landmark, by kind or by name
export const SITE_WORDS = {
  cabin: 'Four walls, a stove and a bunk somebody left made.', stones: 'Nobody knows who stood them up. They hum when the wind drops.', arch: 'The wind took a million years over it.', temple: 'The steps are worn in the middle. A lot of people came here once.', cave: 'Mind your head. Mind what lives here, too.', oasis: 'Real water, and shade to drink it in.', tail: 'What’s left of a cargo flight. The boxes are still strapped down.', camp: 'Cold ashes and a tent. Whoever it was left in a hurry.', tower: 'Up the ladder and you can see for a mile.', mast: 'Dead air. The hut at the bottom is dry, at least.', light: 'The lamp still turns. Climb up and look out.', station: 'Six people wintered here. Their coats are gone.', hold: 'Walls, wire and men with orders to shoot. Don’t come alone.', hulk: 'She broke her back on the shore and rusted where she lay.', dock: 'Good fishing off the end.', cairn: 'Someone carried every one of these stones up here.', heli: 'It came down hard. Some of what it carried survived.', igloo: 'Warmer inside than you’d think.', vents: 'The ground boils here. Stay on the crust.', ruins: 'Walls up to your knee and a floor that was once a market.', farm: 'The corn seeds itself now.', forge: 'Somebody worked black glass here, with the mountain for a fire.', mine: 'The rails go in a long way. Bring a pick.', stilts: 'A village on legs. The water below isn’t empty.',
  mast0: 'The big one. If anything can still reach the outside, it’s this.', station0: 'Six people wintered here. Their radio still has its coil.', hulk0: 'The bridge lights flicker sometimes. There’s a battery down there somewhere.', cave0: 'The whole roof shines blue.', heli2: 'Black paint, no number. The antenna’s still on it.', stones1: 'Seven stones, and an eighth that fell over.', light0: 'The last light before open sea.',
};
