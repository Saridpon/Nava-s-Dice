import { PDFArray, PDFDict, PDFDocument, PDFHexString, PDFName, PDFString } from "pdf-lib";
import { ABILITIES, ABILITY_NAMES, AbilityKey, CharacterPreset, SkillEntry } from "./types";

const skills: [string, string, AbilityKey][] = [
  ["Acrobatics", "Acrobatics", "DEX"], ["Animal", "Animal Handling", "WIS"],
  ["Arcana", "Arcana", "INT"], ["Athletics", "Athletics", "STR"],
  ["Deception", "Deception", "CHA"], ["History", "History", "INT"],
  ["Insight", "Insight", "WIS"], ["Intimidation", "Intimidation", "CHA"],
  ["Investigation", "Investigation", "INT"], ["Medicine", "Medicine", "WIS"],
  ["Nature", "Nature", "INT"], ["Perception", "Perception", "WIS"],
  ["Performance", "Performance", "CHA"], ["Persuasion", "Persuasion", "CHA"],
  ["Religion", "Religion", "INT"], ["SleightofHand", "Sleight of Hand", "DEX"],
  ["Stealth", "Stealth", "DEX"], ["Survival", "Survival", "WIS"],
];

function text(value: unknown): string {
  if (value instanceof PDFString || value instanceof PDFHexString) return value.decodeText().trim();
  if (value instanceof PDFName) return value.decodeText().trim();
  return "";
}
function numeric(raw: string, fallback = 0): number {
  return /^[+-]?\d+$/.test(raw.trim()) ? Number(raw) : fallback;
}

/** D&D Beyond exports may have widget annotations without an AcroForm tree. */
export async function importDndBeyondPdf(file: File): Promise<CharacterPreset> {
  const pdf = await PDFDocument.load(await file.arrayBuffer());
  const fields: Record<string, string> = {};
  for (const page of pdf.getPages()) {
    const annots = page.node.lookupMaybe(PDFName.of("Annots"), PDFArray);
    if (!annots) continue;
    for (let i = 0; i < annots.size(); i++) {
      const widget = annots.lookupMaybe(i, PDFDict);
      if (!widget) continue;
      const name = text(widget.lookup(PDFName.of("T")));
      const value = text(widget.lookup(PDFName.of("V")));
      if (name && value) fields[name.trim().toLowerCase()] = value;
    }
  }
  const get = (name: string) => fields[name.toLowerCase()] || "";
  if (!get("CharacterName") || !get("STR") || !get("DEX")) throw new Error("This PDF does not contain readable D&D Beyond character fields. Export the sheet directly from D&D Beyond.");
  const classLevel = get("CLASS  LEVEL");
  const levelMatches = [...classLevel.matchAll(/\b(\d+)\b/g)];
  const level = levelMatches.reduce((sum, match) => sum + Number(match[1]), 0) || 1;
  const abilities = {} as CharacterPreset["abilities"];
  const savingThrows = {} as CharacterPreset["savingThrows"];
  for (const ability of ABILITIES) {
    const score = numeric(get(ability), 10);
    const modifier = numeric(get(`${ability}mod`), Math.floor((score - 10) / 2));
    abilities[ability] = { score, modifier };
    savingThrows[ability] = { bonus: numeric(get(`ST ${ABILITY_NAMES[ability]}`), modifier), proficient: Boolean(get(`${ability.slice(0, 1)}${ability.slice(1).toLowerCase()}Prof`)) };
  }
  const skillEntries: SkillEntry[] = skills.map(([key, name, fallbackAbility]) => {
    const ability = get(`${key}Mod`).toUpperCase() as AbilityKey;
    const profKey = key === "Animal" ? "AnimalHandling" : key;
    const proficiency = get(`${profKey}Prof`).toLowerCase();
    return { name, ability: ABILITIES.includes(ability) ? ability : fallbackAbility, bonus: numeric(get(key)), proficiency: proficiency === "e" || proficiency === "expertise" ? "expertise" : proficiency && proficiency !== "0" && proficiency !== "off" ? "proficient" : "none" };
  });
  const attacks: CharacterPreset["attacks"] = [];
  for (let i = 1; i <= 4; i++) {
    const name = get(i === 1 ? "Wpn Name" : `Wpn Name ${i}`);
    if (!name) continue;
    const rawDamage = get(`Wpn${i} Damage`);
    const damageMatch = rawDamage.match(/^(\d*d(?:4|6|8|10|12|20|100)(?:\s*[+-]\s*\d+)?|\d+)\s*(.*)$/i);
    attacks.push({ name, attackBonus: numeric(get(`Wpn${i} AtkBonus`)), damage: damageMatch?.[1].replace(/\s/g, "") || "", damageType: damageMatch?.[2] || "", notes: get(`Wpn Notes ${i}`) });
  }
  const spellAttacks = Object.keys(fields).filter(key => /^spellatkbonus\d+$/.test(key)).map(key => {
    const suffix = key.match(/\d+$/)![0];
    return { name: get(`spellCastingClass${suffix}`) || "Spell", bonus: numeric(fields[key]) };
  });
  return { id: `character-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, name: get("CharacterName"), className: classLevel, level, proficiencyBonus: numeric(get("ProfBonus"), Math.ceil(level / 4) + 1), abilities, savingThrows, skills: skillEntries, attacks, initiativeBonus: numeric(get("Init"), abilities.DEX.modifier), spellAttacks, importedFrom: "D&D Beyond PDF" };
}
