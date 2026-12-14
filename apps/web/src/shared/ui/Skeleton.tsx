import { type CSSProperties } from 'react';

export function Skeleton({
  width = '100%',
  height = 16,
  style,
}: {
  width?: CSSProperties['width'];
  height?: CSSProperties['height'];
  style?: CSSProperties;
}) {
  return <span className="skeleton" style={{ width, height, ...style }} aria-hidden="true" />;
}

export function SkeletonCards({ count = 6 }: { count?: number }) {
  return (
    <ul className="resource-grid" aria-busy="true" aria-label="Loading">
      {Array.from({ length: count }, (_, index) => (
        <li key={index} className="resource-card">
          <div className="resource-card-head">
            <Skeleton width={36} height={36} />
            <Skeleton width="50%" height={18} />
          </div>
          <Skeleton width="80%" />
          <Skeleton width="60%" />
        </li>
      ))}
    </ul>
  );
}

export function SkeletonRows({ count = 5, height = 56 }: { count?: number; height?: number }) {
  return (
    <div className="stack-sm" aria-busy="true" aria-label="Loading">
      {Array.from({ length: count }, (_, index) => (
        <Skeleton key={index} height={height} style={{ borderRadius: 'var(--radius-md)' }} />
      ))}
    </div>
  );
}

export function SkeletonSlots() {
  return (
    <div className="slot-grid" aria-busy="true" aria-label="Loading slots">
      {Array.from({ length: 6 }, (_, row) => (
        <div key={row} className="slot-row">
          <Skeleton width={36} height={12} />
          {Array.from({ length: 4 }, (_, cell) => (
            <Skeleton key={cell} height={40} />
          ))}
        </div>
      ))}
    </div>
  );
}
