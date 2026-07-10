import type { Design } from "../lib/design";
import { twoSampleT } from "./twoSampleT";
import { pairedT } from "./pairedT";
import { twoProportions } from "./twoProportions";
import { niProportions } from "./niProportions";
import { niMeans } from "./niMeans";
import { survival } from "./survival";
import { clusterContinuous } from "./clusterContinuous";
import { correlation } from "./correlation";
import { oneWayAnova } from "./oneWayAnova";

export const designs: Design[] = [
  twoSampleT,
  pairedT,
  twoProportions,
  niProportions,
  niMeans,
  survival,
  clusterContinuous,
  correlation,
  oneWayAnova,
];
