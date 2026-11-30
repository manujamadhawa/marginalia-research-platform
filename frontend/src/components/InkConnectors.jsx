import { useEffect, useState, useCallback } from 'react';

const PIGMENTS = {
  Question: '#2A4D9B',
  Claim: '#C9A227',
  'Counter-evidence': '#9E3B2E',
  Method: '#2E5A44'
};

export default function InkConnectors({
  containerRef,
  annotations,
  activeId,
  hoveredId,
  layoutTick
}) {
  const [paths, setPaths] = useState([]);
  const [size, setSize] = useState({ width: 0, height: 0 });

  const recompute = useCallback(() => {
    const container = containerRef.current;
    if (!container) return;

    const cRect = container.getBoundingClientRect();
    setSize({ width: cRect.width, height: cRect.height });

    const nextPaths = [];
    for (const ann of annotations) {
      const markEl = container.querySelector(`[data-annotation-id="${ann.id}"]`);
      const cardEl = container.querySelector(`[data-card-id="${ann.id}"]`);
      if (!markEl || !cardEl) continue;

      const mRect = markEl.getBoundingClientRect();
      const dRect = cardEl.getBoundingClientRect();

      // Skip if either element is hidden (e.g., collapsed mobile/tablet layout)
      if (mRect.width === 0 || dRect.width === 0) continue;

      const isLeft = ann.side === 'left';
      const x1 = (isLeft ? mRect.left : mRect.right) - cRect.left;
      const y1 = mRect.top + mRect.height / 2 - cRect.top;

      const x2 = (isLeft ? dRect.right : dRect.left) - cRect.left;
      const y2 = dRect.top + Math.min(36, dRect.height / 2) - cRect.top;

      const dx = (x2 - x1) * 0.52;
      const d = `M ${x1.toFixed(1)} ${y1.toFixed(1)} C ${(x1 + dx).toFixed(1)} ${y1.toFixed(1)}, ${(x2 - dx).toFixed(1)} ${y2.toFixed(1)}, ${x2.toFixed(1)} ${y2.toFixed(1)}`;

      nextPaths.push({
        id: ann.id,
        noteType: ann.note_type,
        d,
        x1,
        y1,
        x2,
        y2
      });
    }

    setPaths(nextPaths);
  }, [containerRef, annotations]);

  useEffect(() => {
    let rafId = requestAnimationFrame(recompute);

    const container = containerRef.current;
    const resizeObs = container ? new ResizeObserver(() => {
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(recompute);
    }) : null;

    if (container && resizeObs) {
      resizeObs.observe(container);
    }

    const onScrollOrResize = () => {
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(recompute);
    };

    window.addEventListener('resize', onScrollOrResize);
    window.addEventListener('scroll', onScrollOrResize, { passive: true });

    return () => {
      cancelAnimationFrame(rafId);
      resizeObs?.disconnect();
      window.removeEventListener('resize', onScrollOrResize);
      window.removeEventListener('scroll', onScrollOrResize);
    };
  }, [recompute, containerRef, annotations, activeId, hoveredId, layoutTick]);

  if (paths.length === 0) return null;

  return (
    <svg
      width={size.width}
      height={size.height}
      className="pointer-events-none hidden lg:block absolute inset-0 z-10 overflow-visible"
      aria-hidden="true"
    >
      <defs>
        <filter id="ink-glow" x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="2.2" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      {paths.map((p) => {
        const isHighlighted = p.id === hoveredId || p.id === activeId;
        const pigment = PIGMENTS[p.noteType] || '#C9A227';

        return (
          <g key={p.id}>
            <path
              d={p.d}
              fill="none"
              stroke={isHighlighted ? pigment : '#2B2118'}
              strokeWidth={isHighlighted ? 2.4 : 1.35}
              strokeOpacity={isHighlighted ? 0.94 : 0.36}
              strokeDasharray={isHighlighted ? undefined : '4 2.5'}
              filter={isHighlighted ? 'url(#ink-glow)' : undefined}
              style={{ transition: 'stroke 180ms ease, stroke-opacity 180ms ease, stroke-width 180ms ease' }}
            />
            <circle
              cx={p.x1}
              cy={p.y1}
              r={isHighlighted ? 3.4 : 2.3}
              fill={isHighlighted ? pigment : '#2B2118'}
              fillOpacity={isHighlighted ? 0.95 : 0.45}
            />
            <circle
              cx={p.x2}
              cy={p.y2}
              r={isHighlighted ? 3.4 : 2.3}
              fill={isHighlighted ? pigment : '#2B2118'}
              fillOpacity={isHighlighted ? 0.95 : 0.45}
            />
          </g>
        );
      })}
    </svg>
  );
}
