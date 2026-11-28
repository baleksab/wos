import { revalidatePath } from "next/cache";

/**
 * Revalidates the whole site. Outside of a request (a scheduled job) Next.js refuses to
 * revalidate, which is fine because the pages are rendered per request in that case.
 */
export function revalidateSite(): void {
  try {
    revalidatePath("/", "layout");
  } catch {
    // Not inside a Next.js request, nothing to revalidate.
  }
}
