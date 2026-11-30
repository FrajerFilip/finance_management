"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { CLOUD_ENABLED, supabase } from "../supabase/client";
import { CloudRepo } from "./cloud";
import { indexedDbPersistence, LocalRepo, memoryPersistence } from "./local";
import type { Repo } from "./repo";

export type { Repo } from "./repo";

let instance: Repo | null = null;
let localInstance: LocalRepo | null = null;

/** Lokální úložiště v tomto prohlížeči (používá se i pro přenos dat do cloudu). */
export function localRepo(): LocalRepo {
  return (localInstance ??= new LocalRepo(typeof indexedDB === "undefined" ? memoryPersistence() : indexedDbPersistence()));
}

/** Aktivní úložiště: Supabase, pokud je nastavený, jinak data v prohlížeči. */
export function repo(): Repo {
  return (instance ??= CLOUD_ENABLED ? new CloudRepo(supabase()) : localRepo());
}

/** Při každé změně dat se zvýší – komponenty se podle toho znovu načtou. */
let version = 0;
const versionListeners = new Set<() => void>();
let wired = false;
function wire() {
  if (wired) return;
  wired = true;
  repo().subscribe(() => {
    version++;
    versionListeners.forEach((l) => l());
  });
}
function useDataVersion() {
  wire();
  return useSyncExternalStore(
    (cb) => (versionListeners.add(cb), () => versionListeners.delete(cb)),
    () => version,
    () => 0,
  );
}

export interface QueryResult<T> {
  data: T | undefined;
  error: Error | null;
  loading: boolean;
}

/** Načte data z úložiště a automaticky je obnoví po každé změně. */
export function useQuery<T>(fn: (r: Repo) => Promise<T>, deps: unknown[]): QueryResult<T> {
  const v = useDataVersion();
  const [state, setState] = useState<QueryResult<T>>({ data: undefined, error: null, loading: true });
  const fnRef = useRef(fn);
  fnRef.current = fn;
  const run = useCallback(() => {
    let cancelled = false;
    setState((s) => ({ ...s, loading: true }));
    fnRef
      .current(repo())
      .then((data) => !cancelled && setState({ data, error: null, loading: false }))
      .catch((error: Error) => !cancelled && setState((s) => ({ data: s.data, error, loading: false })));
    return () => {
      cancelled = true;
    };
  }, []);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(run, [v, run, ...deps]);
  return state;
}
