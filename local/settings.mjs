// SPDX-License-Identifier: Apache-2.0
import { DEFAULTS } from "./reliability.mjs";
export function settings(env = {}) {
  const config = { ...DEFAULTS };
  for (const [key,name,min,max] of [
    ["latencyMs","ROBOSTEW_LATENCY_MS",100,1500],
    ["errorRatio","ROBOSTEW_ERROR_RATIO",0.01,0.5],
  ]) {
    if (env[name] === undefined) continue;
    const value = Number(env[name]);
    if (!Number.isFinite(value) || value < min || value > max) throw new Error("invalid_local_settings");
    config[key] = value;
  }
  return config;
}
