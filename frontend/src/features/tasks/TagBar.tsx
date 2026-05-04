import { useLayoutEffect, useRef, useState } from 'react';

interface Props {
  tags: string[];
}

const GAP_PX = 4;

export function TagBar({ tags }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const measureRef = useRef<HTMLDivElement>(null);
  const [visibleCount, setVisibleCount] = useState(tags.length);

  useLayoutEffect(() => {
    const container = containerRef.current;
    const measure = measureRef.current;
    if (!container || !measure) return;

    function recalc() {
      if (!container || !measure) return;
      const width = container.clientWidth;
      const children = Array.from(measure.children) as HTMLElement[];
      const tagEls = children.slice(0, tags.length);
      const moreEl = children[tags.length];

      const tagWidths = tagEls.map((el) => el.offsetWidth);
      const totalTagWidth = tagWidths.reduce(
        (sum, w, i) => sum + w + (i > 0 ? GAP_PX : 0),
        0
      );

      if (width === 0 || tagWidths.every((w) => w === 0)) {
        setVisibleCount(tags.length);
        return;
      }
      if (totalTagWidth <= width) {
        setVisibleCount(tags.length);
        return;
      }

      const moreWidth = moreEl ? moreEl.offsetWidth : 0;
      let used = 0;
      let count = 0;
      for (let i = 0; i < tagEls.length; i++) {
        const next = used + (count > 0 ? GAP_PX : 0) + tagWidths[i];
        const reserve = moreWidth + GAP_PX;
        if (next + reserve <= width) {
          used = next;
          count++;
        } else {
          break;
        }
      }
      setVisibleCount(count);
    }

    recalc();
    const ro = new ResizeObserver(recalc);
    ro.observe(container);
    return () => ro.disconnect();
  }, [tags]);

  const hidden = tags.length - visibleCount;

  return (
    <div className="tag-bar">
      <div ref={measureRef} aria-hidden="true" className="tag-bar-measure">
        {tags.map((t) => (
          <span key={t} className="tag">{t}</span>
        ))}
        <span className="tag">+{tags.length}</span>
      </div>
      <div ref={containerRef} className="tag-bar-visible">
        {tags.slice(0, visibleCount).map((t) => (
          <span key={t} className="tag">{t}</span>
        ))}
        {hidden > 0 && (
          <span
            className="tag"
            title={tags.slice(visibleCount).join(', ')}
            aria-label={`${hidden} more tag${hidden === 1 ? '' : 's'}: ${tags.slice(visibleCount).join(', ')}`}
          >
            +{hidden}
          </span>
        )}
      </div>
    </div>
  );
}
