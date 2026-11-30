import { createClient } from "@/lib/supabase/server";
import { SiteHeaderClient } from "./site-header-client";

export async function SiteHeader() {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("site_notices")
    .select("title")
    .eq("is_active", true)
    .order("sort_order")
    .order("title");

  if (error && error.code !== "PGRST205" && error.code !== "42P01") {
    console.error("Could not load site notices", error.code);
  }

  return <SiteHeaderClient notices={data?.map(({ title }) => title) ?? []} />;
}
