import type { Design } from "../lib/design";
import { twoSampleT } from "./twoSampleT";
import { pairedT } from "./pairedT";
import { twoProportions } from "./twoProportions";
import { niProportions } from "./niProportions";
import { niMeans } from "./niMeans";
import { equivalenceMeans } from "./equivalenceMeans";
import { equivalenceProportions } from "./equivalenceProportions";
import { survival } from "./survival";
import { clusterContinuous } from "./clusterContinuous";
import { clusterBinary } from "./clusterBinary";
import { crossover } from "./crossover";
import { steppedWedge } from "./steppedWedge";
import { correlation } from "./correlation";
import { regression } from "./regression";
import { oneWayAnova } from "./oneWayAnova";

export const designs: Design[] = [
  twoSampleT,
  pairedT,
  twoProportions,
  niProportions,
  niMeans,
  equivalenceMeans,
  equivalenceProportions,
  survival,
  clusterContinuous,
  clusterBinary,
  crossover,
  steppedWedge,
  correlation,
  regression,
  oneWayAnova,
];
