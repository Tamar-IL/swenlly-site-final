"use client";

import { usePathname } from "next/navigation";

/** Landing pages that stand alone: no site menu, no site footer, so the only
 *  way forward is the page's own call to action. */
const BARE = [/\/survey\/?$/];

export function SiteChrome({ children }: { children: React.ReactNode }) {
  const path = usePathname() || "";
  return BARE.some((r) => r.test(path)) ? null : <>{children}</>;
}
