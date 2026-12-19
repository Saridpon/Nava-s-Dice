import { ABILITIES, ABILITY_NAMES, AbilityKey, AttackEntry, CharacterPreset, SkillEntry } from "./types.js";
import { readXlsxSheet } from "./xlsx.js";
import { importDndBeyondPdf } from "./dndBeyond.js";

function number(value: unknown, fallback = 0): number {
  const n = Number(String(value ?? "").replace(/[^0-9.+-]/g, "")); return Number.isFinite(n) ? n : fallback;
}
function value(cells: Record<string,string>, ref: string) { return (cells[ref] || "").trim(); }
function abilityFromLabel(label: string): AbilityKey {
  const found = ABILITIES.find(a => label.toLowerCase().includes(ABILITY_NAMES[a].toLowerCase()) || label.toUpperCase().includes(a));
  return found || "STR";
}
function cleanDamage(text: string) {
  const match = text.match(/([0-9]*d(?:4|6|8|10|12|20|100)(?:\s*[+-]\s*\d+)?|\d+)\s*\[([^\]]+)\]/i);
  return match ? { damage: match[1].replace(/\s/g, ""), damageType: match[2].trim() } : { damage: "", damageType: "" };
}
export function characterFromCells(cells: Record<string,string>, source = "XLSX / v2.1.9"): CharacterPreset {
  const name = value(cells,"C6") || "Imported Character";
  const className = `${value(cells,"AR6")} ${value(cells,"AS6")}`.trim() || value(cells,"T5");
  const level = number(value(cells,"AL6") || value(cells,"AT6"), 1);
  const proficiencyBonus = number(value(cells,"H14"), Math.ceil(level / 4) + 1);
  const abilityRows: Record<AbilityKey, number> = { STR: 15, DEX: 20, CON: 25, INT: 30, WIS: 35, CHA: 40 };
  const modifierRows: Record<AbilityKey, number> = { STR: 13, DEX: 18, CON: 23, INT: 28, WIS: 33, CHA: 38 };
  const abilities = {} as CharacterPreset["abilities"];
  const savingThrows = {} as CharacterPreset["savingThrows"];
  for (const ability of ABILITIES) {
    const score = number(value(cells,`C${abilityRows[ability]}`),10);
    const modifier = number(value(cells,`C${modifierRows[ability]}`),Math.floor((score-10)/2));
    abilities[ability] = { score, modifier };
    const saveRow = 17 + ABILITIES.indexOf(ability);
    const prof = value(cells,`H${saveRow}`);
    savingThrows[ability] = { bonus: number(value(cells,`I${saveRow}`), modifier), proficient: prof !== "" && prof !== "0" && prof !== "0.0" && prof.toLowerCase() !== "false" };
  }
  const skills: SkillEntry[] = [];
  for (let row = 25; row <= 42; row++) {
    const skillName = value(cells,`J${row}`); if (!skillName) continue;
    const abilityLabel = value(cells,`M${row}`) || value(cells,`L${row}`) || value(cells,`N${row}`);
    const proficiency = value(cells,`H${row}`).toLowerCase();
    skills.push({ name: skillName, ability: abilityFromLabel(abilityLabel), bonus: number(value(cells,`I${row}`)), proficiency: proficiency === "e" ? "expertise" : (number(proficiency) > 0 ? "proficient" : "none") });
  }
  const attacks: AttackEntry[] = [];
  for (let row = 32; row <= 36; row++) {
    const attackName = value(cells,`R${row}`); if (!attackName || attackName === "-") continue;
    const rawDamage = value(cells,`AC${row}`); const parsed = cleanDamage(rawDamage);
    attacks.push({ name: attackName, attackBonus: number(value(cells,`Y${row}`)), damage: parsed.damage, damageType: parsed.damageType, notes: rawDamage.replace(/\*+/g, " ").trim() });
  }
  const spellAttackValue = value(cells, "AI91");
  const spellAttacks = /^[+-]?\d+$/.test(spellAttackValue)
    ? [{ name: "Spell", bonus: Number(spellAttackValue) }]
    : [];
  return { id: `character-${Date.now()}`, name, className, level, proficiencyBonus, abilities, savingThrows, skills, attacks, spellAttacks, importedFrom: source };
}
function parseCsv(text: string): string[][] {
  const rows: string[][] = []; let row: string[] = []; let field = ""; let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') { field += '"'; i++; }
      else if (ch === '"') quoted = false;
      else field += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ',') { row.push(field); field = ""; }
    else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(field); rows.push(row); row = []; field = "";
    } else field += ch;
  }
  if (field.length || row.length) { row.push(field); rows.push(row); }
  return rows;
}
export async function importCharacterFile(file: File): Promise<CharacterPreset> {
  if (file.name.toLowerCase().endsWith(".pdf")) return importDndBeyondPdf(file);
  if (file.name.toLowerCase().endsWith(".xlsx")) return characterFromCells(await readXlsxSheet(file));
  if (file.name.toLowerCase().endsWith(".csv")) {
    const rows = parseCsv(await file.text());
    const cells: Record<string,string> = {};
    rows.forEach((row,r)=>row.forEach((v,c)=>{let n=c+1, col="";while(n){const rem=(n-1)%26;col=String.fromCharCode(65+rem)+col;n=Math.floor((n-1)/26);}cells[`${col}${r+1}`]=v;}));
    return characterFromCells(cells,"CSV");
  }
  const parsed = JSON.parse(await file.text());
  if (parsed?.character) return parsed.character as CharacterPreset;
  if (parsed?.abilities && parsed?.name) return parsed as CharacterPreset;
  throw new Error("Unsupported file. Import an .xlsx, .csv or exported character .json file.");
}
