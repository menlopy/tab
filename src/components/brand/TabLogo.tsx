import React from "react";
import Image from "next/image";

interface TabLogoProps {
  variant?: "dark" | "light";
  size?: "sm" | "md" | "lg";
  className?: string;
}

const SIZE_DIMENSIONS = {
  sm: { width: 58, height: 30 },
  md: { width: 72, height: 37 },
  lg: { width: 96, height: 49 },
} as const;

export function TabLogo({
  size = "md",
  className = "",
}: TabLogoProps) {
  const dims = SIZE_DIMENSIONS[size];

  return (
    <span
      className={`inline-flex items-center select-none ${className}`}
      aria-label="tab."
    >
      <Image
        src="/brand/tab-logo.png"
        alt="tab."
        width={dims.width}
        height={dims.height}
        priority
        className="h-auto w-auto object-contain"
        style={{ height: dims.height, width: "auto" }}
      />
    </span>
  );
}
