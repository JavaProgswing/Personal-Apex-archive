import React from "react";

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
  children,
}) {
  return (
    <header className="product-page-header">
      <div className="product-page-copy">
        {eyebrow && <div className="product-eyebrow">{eyebrow}</div>}
        <h1>{title}</h1>
        {description && <p>{description}</p>}
      </div>
      {actions && <div className="product-page-actions">{actions}</div>}
      {children}
    </header>
  );
}

export function SegmentedTabs({ items, value, onChange, label }) {
  return (
    <div className="product-tabs" role="tablist" aria-label={label}>
      {items.map((item) => (
        <button
          key={item.key}
          type="button"
          role="tab"
          aria-selected={value === item.key}
          className={value === item.key ? "active" : ""}
          onClick={() => onChange(item.key)}
        >
          <span>{item.label}</span>
          {item.detail && <small>{item.detail}</small>}
        </button>
      ))}
    </div>
  );
}

export function MetricCard({ label, value, detail, tone = "neutral" }) {
  return (
    <article className={"product-metric tone-" + tone}>
      <span>{label}</span>
      <strong>{value}</strong>
      {detail && <small>{detail}</small>}
    </article>
  );
}

export function EmptyState({ title, detail, action }) {
  return (
    <div className="product-empty">
      <div className="product-empty-mark" aria-hidden>·</div>
      <strong>{title}</strong>
      {detail && <p>{detail}</p>}
      {action}
    </div>
  );
}

export function SectionHeading({ title, detail, action }) {
  return (
    <div className="product-section-heading">
      <div>
        <h2>{title}</h2>
        {detail && <p>{detail}</p>}
      </div>
      {action}
    </div>
  );
}
