"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Stethoscope,
  Scale,
  Dumbbell,
  Sparkles,
  Shield,
  CalendarDays,
  BriefcaseBusiness,
  ChartNoAxesCombined,
  ArrowRight,
  ShieldCheck,
  type LucideIcon,
} from "lucide-react";

interface NodeData {
  id: string;
  key: string;
  title: string;
  headline: string;
  angle: number; // in degrees for circular layout
  href: string;
  icon: LucideIcon;
  color: string;
}

const ECOSYSTEM_NODES: NodeData[] = [
  {
    id: "doctors",
    key: "DOCTORS",
    title: "Women Doctors",
    headline: "Healthcare You Can Trust",
    angle: 0,
    href: "/doctors",
    icon: Stethoscope,
    color: "#F43F5E",
  },
  {
    id: "lawyers",
    key: "LAWYERS",
    title: "Women Lawyers",
    headline: "Your Rights. Your Voice.",
    angle: 45,
    href: "/lawyers",
    icon: Scale,
    color: "#E11D48",
  },
  {
    id: "fitness",
    key: "FITNESS",
    title: "Fitness & Wellness",
    headline: "Stronger Every Day",
    angle: 90,
    href: "/fitness",
    icon: Dumbbell,
    color: "#F43F5E",
  },
  {
    id: "glow-space",
    key: "GLOW_SPACE",
    title: "Glow Space",
    headline: "Confidence Begins With You",
    angle: 135,
    href: "/salons",
    icon: Sparkles,
    color: "#FB7185",
  },
  {
    id: "martial-arts",
    key: "MARTIAL_ARTS",
    title: "Martial Arts",
    headline: "Strength Without Fear",
    angle: 180,
    href: "/centres",
    icon: Shield,
    color: "#E11D48",
  },
  {
    id: "events",
    key: "EVENTS",
    title: "Women Events",
    headline: "Connect. Inspire. Grow.",
    angle: 225,
    href: "/women-events",
    icon: CalendarDays,
    color: "#F43F5E",
  },
  {
    id: "entrepreneurs",
    key: "ENTREPRENEURS",
    title: "Entrepreneurs",
    headline: "Turn Ambition Into Action",
    angle: 270,
    href: "/women-entrepreneurs",
    icon: BriefcaseBusiness,
    color: "#FDA4AF",
  },
  {
    id: "investors",
    key: "INVESTORS",
    title: "Women Investors",
    headline: "Invest in Possibilities",
    angle: 315,
    href: "/women-investors",
    icon: ChartNoAxesCombined,
    color: "#E11D48",
  },
];

export function EcosystemVisual() {
  const [activeNode, setActiveNode] = useState<NodeData | null>(null);

  // Center coordinate for SVG viewBox 0 0 560 560
  const cx = 280;
  const cy = 280;
  const radius = 195;

  return (
    <div className="relative mx-auto flex w-full max-w-[580px] items-center justify-center p-4">
      {/* Ambient Pulsing Aura Behind Graphic */}
      <div className="pointer-events-none absolute inset-0 -z-10 flex items-center justify-center">
        <div className="h-72 w-72 rounded-full bg-gradient-to-tr from-rose-200/40 via-rose-100/20 to-transparent blur-3xl animate-pulse" />
      </div>

      {/* SVG Canvas for Rings, Radiating Connecting Lines, and Orbitals */}
      <svg
        className="w-full h-auto max-w-[540px] aspect-square overflow-visible select-none"
        viewBox="0 0 560 560"
        aria-hidden="true"
      >
        <defs>
          {/* Subtle Rose Gradients */}
          <radialGradient id="coreGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#FFF1F2" stopOpacity="0.9" />
            <stop offset="60%" stopColor="#FFE4E6" stopOpacity="0.5" />
            <stop offset="100%" stopColor="#FECDD3" stopOpacity="0" />
          </radialGradient>

          <linearGradient id="orbitStroke" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#FECDD3" stopOpacity="0.7" />
            <stop offset="50%" stopColor="#F43F5E" stopOpacity="0.3" />
            <stop offset="100%" stopColor="#E2E8F0" stopOpacity="0.5" />
          </linearGradient>

          <linearGradient id="connectorGlow" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#F43F5E" stopOpacity="0.6" />
            <stop offset="100%" stopColor="#FDA4AF" stopOpacity="0.2" />
          </linearGradient>

          {/* Core drop shadow filter */}
          <filter id="softShadow" x="-20%" y="-20%" width="140%" height="140%">
            <feDropShadow dx="0" dy="6" stdDeviation="12" floodColor="#F43F5E" floodOpacity="0.18" />
          </filter>
        </defs>

        {/* Outer subtle orbital ring */}
        <circle
          cx={cx}
          cy={cy}
          r={radius}
          fill="none"
          stroke="url(#orbitStroke)"
          strokeWidth="1.5"
          strokeDasharray="4 6"
          className="animate-[spin_90s_linear_infinite]"
          style={{ transformOrigin: "280px 280px" }}
        />

        {/* Middle orbital ring */}
        <circle
          cx={cx}
          cy={cy}
          r={radius - 55}
          fill="none"
          stroke="#FEE2E2"
          strokeWidth="1"
          strokeDasharray="2 4"
          className="animate-[spin_60s_linear_infinite_reverse]"
          style={{ transformOrigin: "280px 280px" }}
        />

        {/* Radiating connector rays from center to each node */}
        {ECOSYSTEM_NODES.map((node) => {
          const rad = (node.angle * Math.PI) / 180;
          const nx = cx + radius * Math.cos(rad);
          const ny = cy + radius * Math.sin(rad);
          const isActive = activeNode?.id === node.id;

          return (
            <line
              key={`line-${node.id}`}
              x1={cx}
              y1={cy}
              x2={nx}
              y2={ny}
              stroke={isActive ? "#F43F5E" : "#E2E8F0"}
              strokeWidth={isActive ? 2 : 1}
              strokeDasharray={isActive ? "none" : "3 3"}
              className="transition-colors duration-300"
            />
          );
        })}

        {/* Central Core Ambient Glow */}
        <circle cx={cx} cy={cy} r="95" fill="url(#coreGlow)" />

        {/* Central Fight D Fear Core Visual */}
        <g filter="url(#softShadow)">
          <circle
            cx={cx}
            cy={cy}
            r="62"
            fill="#FFFFFF"
            stroke="#FECDD3"
            strokeWidth="3"
            className="transition-transform duration-300 hover:scale-105"
          />
          <circle
            cx={cx}
            cy={cy}
            r="54"
            fill="#FFF1F2"
            stroke="#F43F5E"
            strokeWidth="1.5"
          />
        </g>
      </svg>

      {/* Central Interactive Content / Brand Hub */}
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none z-10">
        <div className="flex flex-col items-center justify-center max-w-[110px]">
          <span className="grid h-8 w-8 place-items-center rounded-xl bg-gradient-to-br from-[#F43F5E] to-[#E11D48] text-white shadow-xs">
            <ShieldCheck className="h-4 w-4" />
          </span>
          <span className="mt-1 font-black tracking-tight text-slate-900 text-xs uppercase leading-none">
            Fight D Fear
          </span>
          <span className="text-[9px] font-bold text-[var(--primary-button)] mt-0.5 tracking-wider uppercase">
            Ecosystem
          </span>
        </div>
      </div>

      {/* 8 Outer Interactive Service Node Cards */}
      <div className="absolute inset-0 pointer-events-none">
        {ECOSYSTEM_NODES.map((node) => {
          const rad = (node.angle * Math.PI) / 180;
          // Percentage coordinates inside container (center is 50%, 50%)
          const xPercent = 50 + 35 * Math.cos(rad);
          const yPercent = 50 + 35 * Math.sin(rad);
          const Icon = node.icon;
          const isActive = activeNode?.id === node.id;

          return (
            <div
              key={node.id}
              className="absolute -translate-x-1/2 -translate-y-1/2 pointer-events-auto transition-transform duration-200"
              style={{ left: `${xPercent}%`, top: `${yPercent}%` }}
              onMouseEnter={() => setActiveNode(node)}
              onMouseLeave={() => setActiveNode(null)}
            >
              <Link
                href={node.href}
                className={`group flex items-center gap-2 rounded-2xl border p-2 bg-white/95 backdrop-blur-md shadow-sm transition-all duration-300 hover:scale-110 hover:shadow-md hover:border-rose-300 ${
                  isActive
                    ? "border-[var(--primary-button)] ring-2 ring-rose-100 shadow-md scale-105"
                    : "border-slate-200/90 text-slate-700"
                }`}
                title={node.title}
              >
                <span
                  className={`grid h-8 w-8 place-items-center rounded-xl text-white transition-colors duration-200 shadow-2xs ${
                    isActive ? "bg-[var(--primary-button)]" : "bg-slate-900 group-hover:bg-[var(--primary-button)]"
                  }`}
                >
                  <Icon className="h-4 w-4" />
                </span>

                <span className="hidden sm:inline-block pr-1">
                  <span className="block text-[11px] font-bold text-slate-900 group-hover:text-[var(--primary-button)] transition-colors leading-tight whitespace-nowrap">
                    {node.title}
                  </span>
                  <span className="block text-[9px] text-slate-400 font-medium whitespace-nowrap">
                    Verified
                  </span>
                </span>
              </Link>
            </div>
          );
        })}
      </div>

      {/* Hover Info Banner when hovering a node */}
      {activeNode && (
        <div className="absolute -bottom-8 left-1/2 -translate-x-1/2 w-max max-w-xs rounded-full border border-rose-200 bg-white/95 px-4 py-1.5 shadow-md backdrop-blur-sm text-center animate-in fade-in slide-in-from-bottom-2 duration-150 z-20">
          <p className="text-xs font-bold text-slate-900 flex items-center justify-center gap-1.5">
            <span className="text-[var(--primary-button)]">{activeNode.title}</span>
            <span className="text-slate-300">·</span>
            <span className="text-slate-600 font-normal">{activeNode.headline}</span>
            <ArrowRight className="h-3 w-3 text-[var(--primary-button)]" />
          </p>
        </div>
      )}
    </div>
  );
}
