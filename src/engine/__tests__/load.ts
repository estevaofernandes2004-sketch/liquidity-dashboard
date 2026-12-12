import { readFileSync } from "node:fs";
import path from "node:path";

import { DATA_FILES, type DataBundle } from "../types";

let cache: DataBundle | undefined;

/** The files of public/data/, read from disk (the app fetches the same files). */
export function loadData(): DataBundle {
  if (cache) return cache;
  const dir = path.resolve(__dirname, "../../../public/data");
  const read = (f: string) => JSON.parse(readFileSync(path.join(dir, f), "utf-8"));
  cache = Object.fromEntries(
    Object.entries(DATA_FILES).map(([k, f]) => [k, read(f)]),
  ) as unknown as DataBundle;
  return cache;
}
