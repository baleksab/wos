import { draftMode } from "next/headers";
import { redirect } from "next/navigation";

import { getEnv } from "@/lib/env";

/** Turns on draft mode for the admin live preview, then redirects to the page that is being edited. */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const secret = getEnv().PREVIEW_SECRET;
  const path = searchParams.get("path") ?? "/";

  // Only same-site paths, never an open redirect.
  if (
    !secret ||
    searchParams.get("secret") !== secret ||
    !path.startsWith("/") ||
    path.startsWith("//")
  ) {
    return new Response("Invalid preview request", { status: 401 });
  }

  (await draftMode()).enable();
  redirect(path);
}
