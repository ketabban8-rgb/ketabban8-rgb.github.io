import { isContentData, type ContentData } from "../types";
import { publicSupabase } from "./publicSupabase";

export async function loadPublicContent(fallback: ContentData): Promise<ContentData> {
  if (!publicSupabase) return fallback;

  try {
    const { data, error } = await publicSupabase
      .from("site_content")
      .select("content")
      .eq("id", 1)
      .limit(1)
      .maybeSingle();

    if (!error && isContentData(data?.content)) return data.content;
  } catch {
    // The static file remains the public site's safe fallback during outages.
  }

  return fallback;
}
