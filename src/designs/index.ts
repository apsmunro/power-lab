import type { Design } from "../lib/design";
import { twoSampleT } from "./twoSampleT";
import { twoSampleTRaw } from "./twoSampleTRaw";
import { pairedT } from "./pairedT";
import { twoProportions } from "./twoProportions";
import { twoProportionsOR } from "./twoProportionsOR";
import { niProportions } from "./niProportions";
import { niProportionsOR } from "./niProportionsOR";
import { niMeans } from "./niMeans";
import { niMeansRaw } from "./niMeansRaw";
import { equivalenceMeans } from "./equivalenceMeans";
import { equivalenceMeansRaw } from "./equivalenceMeansRaw";
import { equivalenceProportions } from "./equivalenceProportions";
import { equivalenceProportionsOR } from "./equivalenceProportionsOR";
import { survival } from "./survival";
import { clusterContinuous } from "./clusterContinuous";
import { clusterBinary } from "./clusterBinary";
import { crossover } from "./crossover";
import { steppedWedge } from "./steppedWedge";
import { correlation } from "./correlation";
import { regression } from "./regression";
import { oneWayAnova } from "./oneWayAnova";

/**
 * The design picker groups by outcome family; everything else in the
 * app uses the flat `designs` list. A design lives in exactly one
 * family, chosen by its outcome type (a clustered binary design sits
 * with the clustered designs, not the rates).
 */
export const designFamilies: { label: string; designs: Design[] }[] = [
  {
    label: "Means",
    designs: [
      twoSampleT,
      twoSampleTRaw,
      pairedT,
      crossover,
      oneWayAnova,
      niMeans,
      niMeansRaw,
      equivalenceMeans,
      equivalenceMeansRaw,
    ],
  },
  {
    label: "Rates",
    designs: [
      twoProportions,
      twoProportionsOR,
      niProportions,
      niProportionsOR,
      equivalenceProportions,
      equivalenceProportionsOR,
    ],
  },
  { label: "Time to event", designs: [survival] },
  {
    label: "Clustered & stepped",
    designs: [clusterContinuous, clusterBinary, steppedWedge],
  },
  {
    label: "Correlation & regression",
    designs: [correlation, regression],
  },
];

export const designs: Design[] = designFamilies.flatMap((f) => f.designs);
