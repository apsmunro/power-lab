import type { Design } from "../lib/design";
import { twoSampleT } from "./twoSampleT";
import { pairedT } from "./pairedT";
import { twoProportions } from "./twoProportions";
import { correlation } from "./correlation";
import { oneWayAnova } from "./oneWayAnova";

export const designs: Design[] = [
  twoSampleT,
  pairedT,
  twoProportions,
  correlation,
  oneWayAnova,
];
