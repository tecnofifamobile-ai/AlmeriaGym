"use client";

import { Fragment, useId, type CSSProperties, type ReactNode } from "react";
import Link from "next/link";
import type { Route } from "next";
import { DropdownMenu } from "radix-ui";
import { AppIcon } from "./AppIcon";
import { GlassButton } from "./glass-button";

export interface FloatingActionMenuItem {
  id: string;
  label: string;
  icon: ReactNode;
  tone?: "edit" | "archive" | "danger";
  href?: Route;
  onSelect?: () => void;
  disabled?: boolean;
}

interface Props {
  label: string;
  items: readonly FloatingActionMenuItem[];
  disabled?: boolean;
  onOpen?: () => void;
}

/** A menu anchored to its glass button, with viewport collision and focus handling. */
export function FloatingActionMenu({ label, items, disabled, onOpen }: Props) {
  const filterId = `action-glass-${useId().replace(/:/g, "")}`;
  return (
    <DropdownMenu.Root modal={false} onOpenChange={open => { if (open) onOpen?.(); }}>
      <DropdownMenu.Trigger asChild>
        <GlassButton size="icon" className="floating-action-trigger" aria-label={label} title={label} disabled={disabled}>
          <AppIcon name="more" className="h-5 w-5" strokeWidth={1.5} />
        </GlassButton>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          className="floating-action-menu"
          aria-label={label}
          side="bottom"
          align="end"
          sideOffset={8}
          collisionPadding={{ top: 88, bottom: 128, left: 12, right: 12 }}
          avoidCollisions
          sticky="always"
        >
          <span
            aria-hidden="true"
            className="floating-action-material"
            style={{ "--action-menu-refraction": `url("#${filterId}")` } as CSSProperties}
          />
          <svg aria-hidden="true" focusable="false" width="0" height="0" className="floating-action-filter">
            <defs>
              <filter id={filterId} primitiveUnits="objectBoundingBox" colorInterpolationFilters="sRGB">
                <feImage href="/animations/glass-displacement.webp" x="0" y="0" width="100%" height="100%" preserveAspectRatio="none" result="map" />
                <feGaussianBlur in="SourceGraphic" stdDeviation="0.004" result="softened" />
                <feDisplacementMap in="softened" in2="map" scale="0.055" xChannelSelector="R" yChannelSelector="G" />
              </filter>
            </defs>
          </svg>
          <div className="floating-action-menu-list">
          {items.map(item => (
            <Fragment key={item.id}>
              {item.tone === "danger" && <DropdownMenu.Separator className="floating-action-separator" />}
              <DropdownMenu.Item
                className="floating-action-item"
                data-tone={item.tone}
                disabled={item.disabled}
                onSelect={item.onSelect}
                asChild={Boolean(item.href)}
              >
                {item.href ? (
                  <Link href={item.href} prefetch={false}>
                    {item.icon}<span>{item.label}</span>
                  </Link>
                ) : (
                  <>{item.icon}<span>{item.label}</span></>
                )}
              </DropdownMenu.Item>
            </Fragment>
          ))}
          </div>
          <DropdownMenu.Arrow className="floating-action-arrow" width={12} height={6} />
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
