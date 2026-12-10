"use client";

import { useSlidingIndicator } from "@/components/animations/useSlidingIndicator";

export function NavGlassIndicator({ pathname, mobile = false }: { pathname: string; mobile?: boolean }) {
  const indicatorRef = useSlidingIndicator(pathname, mobile ? '[aria-current="page"] .mobile-bottom-icon' : '[aria-current="page"]', "nav");
  return <span ref={indicatorRef} aria-hidden="true" className={`nav-glass-indicator ${mobile ? "nav-glass-mobile" : "nav-glass-sidebar"}`} />;
}
