import type { SourceModule } from "../types";
import { game8jp } from "./game8jp";
import { github } from "./github";
import { gamewith } from "./gamewith";
import { gtabase } from "./gtabase";
import { ign } from "./ign";
import { keengamer } from "./keengamer";
import { powerpyx } from "./powerpyx";
import { vandal } from "./vandal";
import { vifieldguide } from "./vifieldguide";

/** In rank order: earlier sources run first. */
export const SOURCES: SourceModule[] = [
  vifieldguide,
  powerpyx,
  gtabase,
  ign,
  keengamer,
  game8jp,
  gamewith,
  vandal,
  github,
];
