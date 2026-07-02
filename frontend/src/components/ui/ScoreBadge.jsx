import React from "react";
import { CheckCircle, Sparkles, Clock, AlertTriangle } from "lucide-react";
import { scoreThresholds } from "../../constants/themeConfig";

export default function ScoreBadge({ score, className = "" }) {
  // Normalize score to a decimal (0.0 - 1.0)
  const val = score > 1 ? score / 100 : score;
  const pct = Math.round(val * 100);

  let label = "Weak";
  let colorClass = "bg-danger/10 border-danger/30 text-danger";
  let Icon = AlertTriangle;

  if (val >= scoreThresholds.EXCELLENT) {
    label = "Excellent";
    colorClass = "bg-success/15 border-success/30 text-success shadow-[0_0_15px_rgba(16,185,129,0.1)]";
    Icon = CheckCircle;
  } else if (val >= scoreThresholds.STRONG) {
    label = "Strong";
    colorClass = "bg-primary/15 border-primary/30 text-primary-light shadow-[0_0_15px_rgba(37,99,235,0.1)]";
    Icon = Sparkles;
  } else if (val >= scoreThresholds.AVERAGE) {
    label = "Average";
    colorClass = "bg-warning/15 border-warning/30 text-warning";
    Icon = Clock;
  }

  return (
    <span 
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-xs font-bold tracking-wide ${colorClass} ${className}`}
    >
      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
      <span>{pct}% • {label}</span>
    </span>
  );
}
