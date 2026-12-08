"use client";

import React from "react";

type TactileSize = "sm" | "md" | "lg";

interface SharedProps {
  size?: TactileSize;
  className?: string;
  children: React.ReactNode;
}

type ButtonVariantProps = SharedProps &
  Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, keyof SharedProps> & {
    href?: undefined;
  };

type AnchorVariantProps = SharedProps &
  Omit<React.AnchorHTMLAttributes<HTMLAnchorElement>, keyof SharedProps> & {
    href: string;
  };

export type TactileButtonProps = ButtonVariantProps | AnchorVariantProps;

const SIZE_CLASSES: Record<TactileSize, string> = {
  sm: "h-9 px-3.5 text-[13px] rounded-[10px] gap-1.5",
  md: "h-10 px-4 text-[14px] rounded-[11px] gap-2",
  lg: "h-11 px-5 text-[14px] rounded-[12px] gap-2",
};

const BASE_CLASSES =
  "inline-flex items-center justify-center font-mono font-medium tracking-[-0.015em] text-[#f6f3f1] " +
  "border border-[#161616] bg-gradient-to-b from-[#343434] to-[#202020] " +
  "shadow-[0_2px_0_0_#111111,0_4px_10px_rgba(0,0,0,0.16),inset_0_1px_0_0_rgba(255,255,255,0.22)] " +
  "transition-all duration-150 select-none whitespace-nowrap " +
  "hover:from-[#3e3e3e] hover:to-[#262626] " +
  "active:translate-y-[1.5px] active:shadow-[0_0.5px_0_0_#111111,0_1px_4px_rgba(0,0,0,0.14),inset_0_1px_0_0_rgba(255,255,255,0.15)] " +
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2b59d1] " +
  "disabled:opacity-45 disabled:cursor-not-allowed disabled:active:translate-y-0";

export function TactileButton(props: TactileButtonProps) {
  const { size = "sm", className = "", children, ...rest } = props;
  const classes = `${BASE_CLASSES} ${SIZE_CLASSES[size]} ${className}`.trim();

  if ("href" in props && typeof props.href === "string") {
    const { href, ...anchorRest } = rest as Omit<
      AnchorVariantProps,
      keyof SharedProps
    > & { href: string };
    return (
      <a href={href} className={classes} {...anchorRest}>
        {children}
      </a>
    );
  }

  const { type = "button", ...buttonRest } = rest as Omit<
    ButtonVariantProps,
    keyof SharedProps
  >;
  return (
    <button type={type} className={classes} {...buttonRest}>
      {children}
    </button>
  );
}
