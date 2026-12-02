"use client";

import { supabase } from "./supabase/client";
import { repo } from "./store";
import type { CloudRepo } from "./store/cloud";

export interface HouseholdInfo {
  id: string;
  name: string;
  role: "owner" | "member";
  invite_code: string | null;
  members: { user_id: string; email: string; owner: boolean }[];
}

async function call(fn: string, args?: Record<string, unknown>): Promise<HouseholdInfo | null> {
  const { data, error } = await supabase().rpc(fn, args);
  if (error) throw new Error(error.message);
  return (data as HouseholdInfo | null) ?? null;
}

/** Po změně členství se mění „prostor“ s daty – obnovíme cache a načtená data. */
function spaceChanged() {
  (repo() as CloudRepo).resetSpace?.();
}

export const household = {
  info: () => call("household_info"),
  create: (name: string) => call("create_household", { p_name: name }),
  regenerate: () => call("regenerate_household_code"),
  join: async (code: string) => {
    const r = await call("join_household", { p_code: code });
    spaceChanged();
    return r;
  },
  leave: async () => {
    await call("leave_household");
    spaceChanged();
  },
  remove: (userId: string) => call("remove_household_member", { p_user: userId }),
  remove_all: async () => {
    await call("delete_household");
    spaceChanged();
  },
};
