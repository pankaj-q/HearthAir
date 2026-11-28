import type { ReactNode } from "react";
import { CheckCircle2, AlertTriangle, ShieldAlert, Info } from "lucide-react";
import type { AqiSeverity } from "@shared/types";

interface SeverityBadgeProps {
  severity: AqiSeverity;
  label: string;
}

const SEVERITY_STYLES: Record<
  AqiSeverity,
  { border: string; bg: string; text: string; Icon: typeof Info }
> = {
  good: {
    border: "border-[#245444]/30",
    bg: "bg-[#e8f0ec]",
    text: "text-[#1d4537]",
    Icon: CheckCircle2,
  },
  moderate: {
    border: "border-[#8f651d]/30",
    bg: "bg-[#f5efe2]",
    text: "text-[#6e4c12]",
    Icon: Info,
  },
  sensitive: {
    border: "border-[#a9432a]/30",
    bg: "bg-[#f8eae6]",
    text: "text-[#8a321d]",
    Icon: AlertTriangle,
  },
  unhealthy: {
    border: "border-[#a9432a]/45",
    bg: "bg-[#f4dfd9]",
    text: "text-[#7a2410]",
    Icon: ShieldAlert,
  },
};

export function SeverityBadge({ severity, label }: SeverityBadgeProps) {
  const { border, bg, text, Icon } = SEVERITY_STYLES[severity];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold ${border} ${bg} ${text}`}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}

export function TagPill({ children }: { children: ReactNode }) {
  return (
    <span className="inline-flex items-center rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2 py-0.5 text-xs font-medium text-[var(--ink-secondary)]">
      {children}
    </span>
  );
}
