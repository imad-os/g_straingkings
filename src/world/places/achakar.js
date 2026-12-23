// (step 8 of docs/XBOX_TV_PLAN.md, item 3, group 6) Achakar beach: the camels that wait above the sand by the road from Cap Spartel to the Caves of Hercules (src/world/camel.js), a few straw parasols.
const things = [];
// two groups, beside the road, above the beach: standing and lying, all looking more or less at the sea
for (const [x, z] of [[-11061, 1150], [-11025, 1318]]) for (const [k, dx, dz, a] of [['m', 0, 0, 2.7], ['M', -4.6, 2.6, 3.0], ['m', -1.2, 5.4, 2.4], ['M', -6.4, 7.8, 2.9], ['m', -9.5, 1.4, 3.6]]) things.push([k, x + dx, z + dz, a]);
export default { id: 'achakar', box: [-11130, 1130, -11000, 1340], draw: {}, things };
