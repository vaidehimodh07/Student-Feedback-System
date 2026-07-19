import React from "react";
import "./Skeleton.css";

export const SkeletonBlock = ({ className = "" }) => (
  <div className={`skeleton-block ${className}`.trim()} aria-hidden="true" />
);

export const SkeletonText = ({ className = "" }) => (
  <div className={`skeleton-text ${className}`.trim()} aria-hidden="true" />
);

export const SkeletonCard = ({ lines = 3, className = "" }) => (
  <div className={`skeleton-card ${className}`.trim()} aria-hidden="true">
    <SkeletonBlock className="skeleton-card__media" />
    <div className="skeleton-card__content">
      <SkeletonText className="skeleton-card__title" />
      {Array.from({ length: lines }).map((_, index) => (
        <SkeletonText key={index} className={index === lines - 1 ? "skeleton-card__line skeleton-card__line--short" : "skeleton-card__line"} />
      ))}
    </div>
  </div>
);

export const SkeletonTableRows = ({ rows = 4, columns = 4, className = "" }) => (
  <div className={`skeleton-table ${className}`.trim()} aria-hidden="true">
    {Array.from({ length: rows }).map((_, rowIndex) => (
      <div key={rowIndex} className="skeleton-table__row">
        {Array.from({ length: columns }).map((__, columnIndex) => (
          <SkeletonText key={columnIndex} className="skeleton-table__cell" />
        ))}
      </div>
    ))}
  </div>
);
