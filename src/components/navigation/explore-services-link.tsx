"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode, MouseEvent } from "react";

export function scrollToExploreServices() {
  const target = document.getElementById("explore-services");
  if (!target) return;

  const prefersReducedMotion =
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  target.scrollIntoView({
    behavior: prefersReducedMotion ? "auto" : "smooth",
    block: "start",
  });

  if (typeof window !== "undefined") {
    if (window.location.hash !== "#explore-services") {
      window.history.replaceState(null, "", "/dashboard#explore-services");
    }
    window.dispatchEvent(new CustomEvent("fdf:explore-services"));
  }
}

export function ExploreServicesLink({
  className,
  children,
  onNavigate,
}: {
  className?: string;
  children: ReactNode;
  onNavigate?: () => void;
}) {
  const pathname = usePathname();

  function handleClick(e: MouseEvent<HTMLAnchorElement>) {
    onNavigate?.();
    if (pathname === "/dashboard") {
      e.preventDefault();
      scrollToExploreServices();
    }
  }

  return (
    <Link href="/dashboard#explore-services" onClick={handleClick} className={className}>
      {children}
    </Link>
  );
}
