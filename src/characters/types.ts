export type AbilityKey = "STR" | "DEX" | "CON" | "INT" | "WIS" | "CHA";
export type SkillEntry = { name: string; ability: AbilityKey; bonus: number; proficiency: "none" | "proficient" | "expertise" };
export type AttackEntry = { name: string; attackBonus: number; damage: string; damageType: string; notes?: string };
export type CharacterPreset = {
  id: string; name: string; className: string; level: number; proficiencyBonus: number;
  abilities: Record<AbilityKey, { score: number; modifier: number }>;
  savingThrows: Record<AbilityKey, { bonus: number; proficient: boolean }>;
  skills: SkillEntry[]; attacks: AttackEntry[]; initiativeBonus?: number; spellAttacks?: { name: string; bonus: number }[]; importedFrom?: string;
};
export type CustomRoll = { id: string; name: string; formula: string; icon: string; favorite: boolean; category: "custom" | "attack" | "damage" | "skill" | "save" | "ability"; characterId?: string; advantage?: "ADVANTAGE" | "DISADVANTAGE" | null; repeat?: number };
export const ABILITIES: AbilityKey[] = ["STR", "DEX", "CON", "INT", "WIS", "CHA"];
export const ABILITY_NAMES: Record<AbilityKey, string> = { STR: "Strength", DEX: "Dexterity", CON: "Constitution", INT: "Intelligence", WIS: "Wisdom", CHA: "Charisma" };
