"use client";

import Link from "next/link";
import { useState } from "react";
import { MODULES } from "@/config/modules";

export function ExploreMenu() {
  const [open, setOpen] = useState(false);
  return (
    <div className="relative" onMouseLeave={() => setOpen(false)}>
      <button
        type="button"
        className="text-sm"
        aria-expanded={open}
        aria-haspopup="true"
        onClick={() => setOpen((value) => !value)}
        onFocus={() => setOpen(true)}
      >
        Explore Services
      </button>
      {open ? (
        <div className="absolute left-0 mt-2 w-72 rounded-2xl border border-line bg-white p-2 shadow-lg" role="menu">
          {MODULES.map((module) => (
            <Link key={module.key} href={module.href} className="block rounded-xl px-3 py-2 hover:bg-canvas" role="menuitem">
              <span className="block font-medium">{module.title}</span>
              <span className="block text-xs text-muted">{module.description}</span>
            </Link>
          ))}
        </div>
      ) : null}
    </div>
  );
}
