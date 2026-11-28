import Image from "next/image";
import Link from "next/link";

interface BrandLogoProps {
  variant?: "horizontal" | "icon" | "stacked" | "auth" | "footer" | "sidebar";
  href?: string;
  className?: string;
  iconSize?: number;
  priority?: boolean;
  subtitle?: string;
}

export function BrandLogo({
  variant = "horizontal",
  href = "/",
  className = "",
  iconSize,
  priority = false,
  subtitle,
}: BrandLogoProps) {
  // Determine icon dimensions by variant
  let width = 36;
  let height = 48; // aspect ratio ~ 1 : 1.35
  let textClasses = "text-xl font-black tracking-tight text-[var(--navy)]";
  let subtitleClasses = "text-[10px] font-bold tracking-[0.18em] text-[var(--primary-button)] uppercase";

  if (variant === "icon") {
    width = iconSize || 36;
    height = Math.round(width * 1.35);
  } else if (variant === "auth") {
    width = iconSize || 48;
    height = Math.round(width * 1.35);
    textClasses = "text-2xl font-black tracking-tight text-white";
    subtitleClasses = "text-[10px] font-bold tracking-[0.18em] text-[#fecdd3] uppercase";
  } else if (variant === "footer") {
    width = iconSize || 32;
    height = Math.round(width * 1.35);
    textClasses = "text-lg font-black tracking-tight text-white";
    subtitleClasses = "text-[9px] font-bold tracking-[0.16em] text-[#fecdd3] uppercase";
  } else if (variant === "sidebar") {
    width = iconSize || 32;
    height = Math.round(width * 1.35);
    textClasses = "text-lg font-black tracking-tight text-[var(--navy)]";
  }

  const logoImg = (
    <div className="relative shrink-0 flex items-center justify-center">
      <Image
        src="/brand/fight-d-fear-logo.png"
        alt="Fight D Fear Official Flame Silhouette Brand Logo"
        width={width}
        height={height}
        className="object-contain drop-shadow-xs"
        priority={priority}
      />
    </div>
  );

  if (variant === "icon") {
    return href ? (
      <Link href={href} className={`inline-flex items-center ${className}`} aria-label="Fight D Fear Home">
        {logoImg}
      </Link>
    ) : (
      <div className={`inline-flex items-center ${className}`}>{logoImg}</div>
    );
  }

  const content = (
    <div className={`inline-flex items-center gap-3 ${className}`}>
      {logoImg}
      <div className="flex flex-col">
        <span className={textClasses}>
          Fight D Fear
        </span>
        <span className={subtitleClasses}>
          {subtitle || (variant === "sidebar" ? "Admin Console" : "Women Healthcare & Safety")}
        </span>
      </div>
    </div>
  );

  return href ? (
    <Link href={href} className="group inline-flex items-center transition opacity-95 hover:opacity-100" aria-label="Fight D Fear Home">
      {content}
    </Link>
  ) : (
    content
  );
}
