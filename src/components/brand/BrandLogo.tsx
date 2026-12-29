import { cn } from "@/lib/utils";

interface BrandLogoProps {
  className?: string;
  /** Use "light" on dark/blue glass backgrounds (e.g. auth pages). */
  variant?: "default" | "light";
}

export function BrandLogo({ className, variant = "default" }: BrandLogoProps) {
  const isLight = variant === "light";

  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={cn("h-9 w-9 shrink-0", className)}
    >
      {/* Magnifying glass lens */}
      <circle
        cx="29"
        cy="29"
        r="24.5"
        stroke={isLight ? "#ffffff" : "#1d4ed8"}
        strokeWidth="4.8"
        className={isLight ? undefined : "dark:stroke-[#3b82f6]"}
      />

      {/* Short rounded pill handle */}
      <path
        d="M47.5 47.5L56.5 56.5"
        stroke={isLight ? "#ffffff" : "#1d4ed8"}
        strokeWidth="8"
        strokeLinecap="round"
        className={isLight ? undefined : "dark:stroke-[#3b82f6]"}
      />

      {/* 3J wordmark inside lens */}
      <text
        x="29"
        y="30.5"
        textAnchor="middle"
        fontSize="20"
        fontWeight="900"
        letterSpacing="-0.5"
        fontFamily="ui-sans-serif, system-ui, -apple-system, sans-serif"
        fill={isLight ? "#ffffff" : "#0f295c"}
        className={isLight ? undefined : "dark:fill-white"}
      >
        3J
      </text>

      {/* Three ascending bars */}
      <rect
        x="19.5"
        y="38.5"
        width="4.5"
        height="5"
        rx="1.3"
        fill={isLight ? "#dbeafe" : "#1d4ed8"}
        className={isLight ? undefined : "dark:fill-[#3b82f6]"}
      />
      <rect
        x="26.75"
        y="35.5"
        width="4.5"
        height="8"
        rx="1.3"
        fill={isLight ? "#dbeafe" : "#1d4ed8"}
        className={isLight ? undefined : "dark:fill-[#3b82f6]"}
      />
      <rect
        x="34"
        y="32.5"
        width="4.5"
        height="11"
        rx="1.3"
        fill={isLight ? "#dbeafe" : "#1d4ed8"}
        className={isLight ? undefined : "dark:fill-[#3b82f6]"}
      />
    </svg>
  );
}
