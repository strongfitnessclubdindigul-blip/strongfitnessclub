"use client";

export function PrintButton({ label = "Print", className = "btn btn-secondary" }: { label?: string; className?: string }) {
  return (
    <button type="button" onClick={() => window.print()} className={className}>
      {label}
    </button>
  );
}
