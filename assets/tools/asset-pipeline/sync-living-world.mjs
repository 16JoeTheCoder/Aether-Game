// Copies the third-party files the living world needs out of the read-only downloads. They stay out of git
// (see .gitignore); run this on a new checkout:  cd assets && node tools/asset-pipeline/sync-living-world.mjs
// Each builder adds one section: [folder under "fresh untouched assets", folder under aether/assets/packs, files].
import { copyFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const assets = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const source = join(assets, "fresh untouched assets");
const packs = join(assets, "..", "aether", "assets", "packs");
const bestiary = "3D Models/Bestiary - Dungeon Monsters Kit";
const races = "3D Models/Characters - Fantasy Races Kit";

const sections = [
  // Roaming animals and dinosaurs.
  ["ultimate animal pack", "animals", ["Alpaca", "Bull", "Cow", "Deer", "Donkey", "Fox", "Horse", "Horse_White", "Husky", "ShibaInu", "Stag", "Wolf"].map((n) => `${n}.gltf`)],
  ["dinosaur pack", "animals", ["Apatosaurus", "Parasaurolophus", "Stegosaurus", "Trex", "Triceratops", "Velociraptor"].map((n) => `${n}.fbx`)],
  // Spare skins the elite raiders wear.
  [`${bestiary}/Textures`, "mobs/variants", ["Imp", "Puglin"].flatMap((n) => [2, 3].map((i) => `T_${n}_BaseColor_${i}.png`))],
  [`${races}/Textures/Variations`, "mobs/variants", ["Elf_Female", "Elf_Male", "Orc_Female", "Orc_Male"].flatMap((n) => [2, 3].map((i) => `T_${n}_BaseColor_${i}.png`))],
  [bestiary, "mobs/variants", ["License_Standard.txt"]],
  // The human women of the villages (QAL).
  ["3D Models/Universal Base Characters/Base Characters/Godot - UE", "folk", ["gltf", "bin"].map((e) => `Superhero_Female_FullBody.${e}`).concat(["T_Hair_2_Normal", "T_Hair_2_BaseColor", ["T_Eye_Normal", "T_Eye_Normal_png"], "T_Eye_Brown", "T_Superhero_Female_Normal", "T_Superhero_Female_Dark_BaseColor", "T_Superhero_Female_Roughness"].map((n) => (Array.isArray(n) ? n.map((x) => `${x}.png`) : `${n}.png`)))],
  ["3D Models/Universal Base Characters", "folk", ["License_Standard.txt"]],
];

for (const [from, to, files] of sections) {
  mkdirSync(join(packs, to), { recursive: true });
  // An entry is a file name, or [name in the download, name the model file asks for].
  for (const file of files) copyFileSync(join(source, from, [file].flat()[0]), join(packs, to, [file].flat().at(-1)));
  console.log(`${files.length} -> packs/${to}`);
}
