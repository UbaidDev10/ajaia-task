import type { ReactNode } from "react";
import "./EmptyState.css";

type Props = {
  title: string;
  description: string;
  action?: ReactNode;
  compact?: boolean;
};

export function EmptyState({ title, description, action, compact }: Props) {
  return (
    <div className={`empty-state${compact ? " is-compact" : ""}`}>
      <div className="empty-state-glow" aria-hidden="true" />
      <h3>{title}</h3>
      <p>{description}</p>
      {action ? <div className="empty-state-action">{action}</div> : null}
    </div>
  );
}
