"use client";

import { useState } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";

type DoctorBioExpandableProps = {
  bio: string;
};

const COLLAPSE_THRESHOLD_CHARS = 320;
const COLLAPSE_THRESHOLD_LINES = 5;

export function DoctorBioExpandable({ bio }: DoctorBioExpandableProps) {
  const [expanded, setExpanded] = useState(false);

  const lineCount = bio.split(/\r?\n/).length;
  const isLong = bio.length > COLLAPSE_THRESHOLD_CHARS || lineCount > COLLAPSE_THRESHOLD_LINES;

  return (
    <div className="mt-3 min-w-0 max-w-full">
      <p
        className={`min-w-0 max-w-full whitespace-pre-wrap [overflow-wrap:anywhere] break-words text-sm leading-relaxed text-[var(--text-dark)] ${
          isLong && !expanded ? "line-clamp-5" : ""
        }`}
      >
        {bio}
      </p>
      {isLong ? (
        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          aria-expanded={expanded}
          className="mt-2.5 inline-flex items-center gap-1 text-xs font-bold text-[var(--primary-button)] hover:text-[var(--primary-button-hover)] hover:underline focus:outline-none"
        >
          <span>{expanded ? "Read Less" : "Read More"}</span>
          {expanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
        </button>
      ) : null}
    </div>
  );
}
