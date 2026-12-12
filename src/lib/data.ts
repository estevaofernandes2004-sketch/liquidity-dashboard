import { useQuery } from "@tanstack/react-query";

import { DATA_FILES, type DataBundle } from "@/engine/types";

async function fetchAll(): Promise<DataBundle> {
  const entries = await Promise.all(
    Object.entries(DATA_FILES).map(async ([k, f]) => {
      const r = await fetch(`/data/${f}`);
      if (!r.ok) throw new Error(`could not load ${f} (${r.status})`);
      return [k, await r.json()] as const;
    }),
  );
  return Object.fromEntries(entries) as unknown as DataBundle;
}

/** All the data files, fetched once in the browser (static files in public/data/). */
export function useData() {
  return useQuery({
    queryKey: ["dashboard-data"],
    queryFn: fetchAll,
    staleTime: Infinity,
    gcTime: Infinity,
  });
}
