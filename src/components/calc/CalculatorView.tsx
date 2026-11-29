"use client";

import { OneRepMaxCalc, PlateCalc, StrengthLevelCalc, StrengthSymmetryCalc } from "./strength";
import { PowerliftingCalc } from "./powerlifting";
import { CalorieCalc, MacroCalc, ProteinCalc, WaterCalc } from "./nutrition";
import { BmiCalc, BodyFatCalc, IdealWeightCalc } from "./body";

const views: Record<string, () => React.ReactElement> = {
  "one-rep-max": () => <OneRepMaxCalc />,
  "strength-level": () => <StrengthLevelCalc />,
  "bench-press": () => <StrengthLevelCalc fixedLift="bench" />,
  "strength-symmetry": () => <StrengthSymmetryCalc />,
  "plate-calculator": () => <PlateCalc />,
  powerlifting: () => <PowerliftingCalc mode="total" />,
  dots: () => <PowerliftingCalc mode="dots" />,
  wilks: () => <PowerliftingCalc mode="wilks" />,
  "ipf-gl": () => <PowerliftingCalc mode="ipf-gl" />,
  calorie: () => <CalorieCalc />,
  macro: () => <MacroCalc />,
  protein: () => <ProteinCalc />,
  water: () => <WaterCalc />,
  bmi: () => <BmiCalc />,
  "body-fat": () => <BodyFatCalc />,
  "ideal-weight": () => <IdealWeightCalc />,
};

export function CalculatorView({ slug }: { slug: string }) {
  const View = views[slug];
  return View ? <View /> : null;
}
