import { ColourMesh, writeColourGlb, meshBounds, HERE, GODOT_MODELS } from "./lib_gate.mjs";
import { addKit } from "./lib_megakit.mjs";
import path from "node:path";
const m = new ColourMesh();
const wallTop = 3.47; const floorY = 0.35;
// front wall two bays at z=3
addKit(m, "Wall_Plaster_Window_Wide_Round", { x:-1, y:floorY, z:3 });
addKit(m, "Wall_Plaster_Door_Round", { x:1, y:floorY, z:3 });
// right wall two bays at x=2
addKit(m, "Wall_Plaster_Straight", { x:2, y:floorY, z:2, rotY:90 });
addKit(m, "Wall_Plaster_Straight", { x:2, y:floorY, z:0, rotY:90 });
// back wall
addKit(m, "Wall_Plaster_Straight", { x:-1, y:floorY, z:-3, rotY:180 });
addKit(m, "Wall_Plaster_Window_Wide_Round", { x:1, y:floorY, z:-3, rotY:180 });
// roof
addKit(m, "Roof_RoundTiles_4x6", { x:0, y:wallTop, z:0 });
// gables
addKit(m, "Roof_Front_Brick4", { x:0, y:wallTop, z:3.0 });
addKit(m, "Roof_Front_Brick4", { x:0, y:wallTop, z:-3.0, rotY:180 });
// window frame + shutters
addKit(m, "Window_Wide_Round1", { x:-1, y:floorY, z:3 });
addKit(m, "WindowShutters_Wide_Round_Open", { x:-1, y:floorY, z:3 });
// door
addKit(m, "DoorFrame_Round_WoodDark", { x:1, y:floorY, z:3 });
addKit(m, "Door_4_Round", { x:1-0.555, y:floorY, z:3.0 });
// chimney
addKit(m, "Prop_Chimney", { x:-1.1, y:wallTop+1.1, z:-1.5 });
const b = meshBounds(m);
console.log("tris", m.tris.length, "bounds", b.min.map(v=>v.toFixed(2)), b.max.map(v=>v.toFixed(2)));
writeColourGlb(path.join(GODOT_MODELS, "house_01/_probe.glb"), "probe", [{ name: "probe", mesh: m }]);

