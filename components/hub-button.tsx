"use client";

import { useHub } from "./hub";

type Kind = "sell" | "restock" | "adjust" | "edit" | "create";

export function HubButton({
  kind,
  id,
  className,
  children,
  label,
}: {
  kind: Kind;
  id?: number;
  className?: string;
  children: React.ReactNode;
  label?: string;
}) {
  const hub = useHub();
  return (
    <button
      type="button"
      aria-label={label}
      className={className}
      onClick={() => {
        if (kind === "create") hub.create();
        else if (kind === "sell") hub.sell(id);
        else if (id !== undefined) hub[kind](id);
      }}
    >
      {children}
    </button>
  );
}
