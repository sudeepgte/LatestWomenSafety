import {
  BriefcaseBusiness,
  CalendarDays,
  Dumbbell,
  Scale,
  Shield,
  Sparkles,
  Stethoscope,
  TrendingUp,
  type LucideIcon,
} from "lucide-react";

const ICONS: Record<string, LucideIcon> = {
  DOCTORS: Stethoscope,
  LAWYERS: Scale,
  FITNESS: Dumbbell,
  GLOW_SPACE: Sparkles,
  MARTIAL_ARTS: Shield,
  EVENTS: CalendarDays,
  ENTREPRENEURS: BriefcaseBusiness,
  INVESTORS: TrendingUp,
};

export function ModuleIcon({ moduleKey, className = "h-6 w-6" }: { moduleKey: string; className?: string }) {
  const Icon = ICONS[moduleKey] ?? Sparkles;
  return <Icon className={className} aria-hidden="true" />;
}
