import { useEffect } from "react";

import { getDiceToRoll, useDiceControlsStore } from "../controls/store";
import { useDiceRollStore } from "../dice/store";
import { parseDiceFormula } from "./formula";
import { getPluginId } from "../plugin/getPluginId";

type CharacterRollCommand = { formula: string; auto: boolean };

/** Receives quick-roll choices from the separate Character modal. */
export function CharacterRollReceiver() {
  const resetCounts = useDiceControlsStore((state) => state.resetDiceCounts);
  const changeDieCount = useDiceControlsStore((state) => state.changeDieCount);
  const setDiceBonus = useDiceControlsStore((state) => state.setDiceBonus);
  const setDiceAdvantage = useDiceControlsStore((state) => state.setDiceAdvantage);
  const clearRoll = useDiceRollStore((state) => state.clearRoll);
  const startRoll = useDiceRollStore((state) => state.startRoll);

  useEffect(() => {
    if (!window.BroadcastChannel) return;

    const channel = new BroadcastChannel(getPluginId("character-rolls"));
    channel.onmessage = ({ data }: MessageEvent<CharacterRollCommand>) => {
      try {
        const parsed = parseDiceFormula(data.formula);
        const controls = useDiceControlsStore.getState();
        const counts: Record<string, number> = {};
        for (const die of controls.diceSet.dice) counts[die.id] = 0;
        for (const [type, count] of Object.entries(parsed.counts)) {
          const die = controls.diceSet.dice.find((item) => item.type === type);
          if (die) counts[die.id] = count;
        }

        resetCounts();
        for (const [id, count] of Object.entries(counts)) changeDieCount(id, count);
        setDiceBonus(parsed.bonus);
        setDiceAdvantage(null);
        clearRoll();
        if (data.auto) startRoll({ dice: getDiceToRoll(counts, null, controls.diceById), bonus: parsed.bonus, hidden: false });
      } catch (error) {
        console.error("Unable to apply character quick roll", error);
      }
    };
    return () => channel.close();
  }, [changeDieCount, clearRoll, resetCounts, setDiceAdvantage, setDiceBonus, startRoll]);

  return null;
}
