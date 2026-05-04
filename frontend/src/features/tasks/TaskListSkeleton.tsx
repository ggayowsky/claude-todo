interface Props {
  count?: number;
}

export function TaskListSkeleton({ count = 5 }: Props) {
  return (
    <div
      className="task-list"
      role="status"
      aria-busy="true"
      aria-label="Loading tasks"
    >
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="task task-skeleton" aria-hidden="true">
          <div className="row between">
            <div className="row skeleton-row-leading">
              <span className="skeleton-block checkbox" />
              <span className="skeleton-block title-bar" />
            </div>
            <div className="row">
              <span className="skeleton-block icon" />
              <span className="skeleton-block icon" />
            </div>
          </div>
          <div className="meta">
            <span className="skeleton-block due" />
          </div>
          <div className="meta skeleton-tags">
            <span className="skeleton-block tag-pill short" />
            <span className="skeleton-block tag-pill long" />
          </div>
        </div>
      ))}
    </div>
  );
}
