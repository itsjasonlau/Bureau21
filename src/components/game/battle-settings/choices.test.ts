import { expect, test } from "vitest";
import { isSameSettings, playedSettings, splitStep, splitStrength, waitChoices, type CombatSettings } from "./choices";

const settings: CombatSettings = { autoHerbs: false, hideBattleLogs: false, battleCooldown: 10, combatStimUse: "never", atkSplit: 50 };

test("brings older saves inside the limits the game uses", () => {
  expect(playedSettings({ ...settings, battleCooldown: 1, atkSplit: 100 })).toMatchObject({ battleCooldown: 5, atkSplit: 90 });
});

test("keeps an unusual saved wait as a choice, in order and once", () => {
  expect(waitChoices(7)).toEqual([5, 7, 10, 15, 20, 30]);
  expect(waitChoices(10)).toEqual([5, 10, 15, 20, 30]);
});

test("moves by one only from an in-between split", () => {
  expect(splitStep(45)).toBe(5);
  expect(splitStep(47)).toBe(1);
});

test("shares strength the way fights do, rounding down", () => {
  expect(splitStrength(64.57, 50)).toEqual({ attack: 32, defence: 32 });
  expect(splitStrength(100, 70)).toEqual({ attack: 70, defence: 30 });
});

test("notices any change", () => {
  expect(isSameSettings(settings, { ...settings })).toBe(true);
  expect(isSameSettings(settings, { ...settings, autoHerbs: true })).toBe(false);
});
