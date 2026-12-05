"use client";

import { Undo2 } from "lucide-react";
import { useHub } from "./hub";

export function CancelSaleButton({ id, label }: { id: number; label: string }) {
  const hub = useHub();
  return (
    <button onClick={() => hub.cancelSale(id, label)} className="btn-icon" aria-label="Cancel this sale" title="Cancel sale">
      <Undo2 className="size-4" />
    </button>
  );
}
