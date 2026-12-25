import { isContentData, type ContentData } from "../types";
import { publicSupabase } from "./publicSupabase";

const PUBLIC_CONTENT_TIMEOUT_MS = 3500;

export async function loadPublicContent(fallback: ContentData): Promise<ContentData> {
  if (!publicSupabase) return fallback;

  let timeoutId: number | undefined;
  const timeout = new Promise<null>((resolve) => {
    timeoutId = window.setTimeout(() => resolve(null), PUBLIC_CONTENT_TIMEOUT_MS);
  });
  try {
    const query = publicSupabase
      .from("site_content")
      .select("content")
      .eq("id", 1)
      .limit(1)
      .maybeSingle();
    const result = await Promise.race([query, timeout]);

    if (result && !result.error && isContentData(result.data?.content)) return result.data.content;
  } catch {
    // The static file remains the public site's safe fallback during outages.
  } finally {
    if (timeoutId !== undefined) window.clearTimeout(timeoutId);
  }

  return fallback;
}
