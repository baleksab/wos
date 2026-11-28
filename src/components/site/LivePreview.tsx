"use client";

import { RefreshRouteOnSave } from "@payloadcms/live-preview-react";
import { useRouter } from "next/navigation";

/** Refreshes the page when an editor saves a draft in the admin live preview. */
export function LivePreview() {
  const router = useRouter();

  return <RefreshRouteOnSave refresh={() => router.refresh()} serverURL={window.location.origin} />;
}
