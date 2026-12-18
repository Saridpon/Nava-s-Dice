export type ParsedDiceFormula = { counts: Record<string, number>; bonus: number };
/** Parse the supported tabletop dice subset, e.g. 1d20+6, 2d6+3 or 1d8-1. */
export function parseDiceFormula(formula: string): ParsedDiceFormula {
  const compact = formula.toLowerCase().replace(/\s+/g, "");
  if (!compact || !/^[+-]?(?:\d*d(?:4|6|8|10|12|20|100)|\d+)(?:[+-](?:\d*d(?:4|6|8|10|12|20|100)|\d+))*$/.test(compact)) {
    throw new Error("Use dice notation such as 1d20+5 or 2d6+3.");
  }
  const counts: Record<string, number> = { D4: 0, D6: 0, D8: 0, D10: 0, D12: 0, D20: 0, D100: 0 };
  let bonus = 0;
  const terms = compact.match(/[+-]?[^+-]+/g) || [];
  for (const term of terms) {
    const sign = term.startsWith("-") ? -1 : 1;
    const body = term.replace(/^[+-]/, "");
    const die = body.match(/^(\d*)d(4|6|8|10|12|20|100)$/);
    if (die) {
      const type = `D${die[2]}`;
      counts[type] = (counts[type] || 0) + sign * Number(die[1] || 1);
    } else bonus += sign * Number(body);
  }
  if (Object.values(counts).some(n => n < 0 || n > 100)) throw new Error("Dice count must be between 0 and 100.");
  return { counts, bonus };
}
