interface CardGridSkeletonProps {
  label: string
  count?: number
  className: string
  imageClassName: string
}

/** Kerangka kartu saat data pertama dimuat, supaya tata letak tidak melompat. */
export function CardGridSkeleton({ label, count = 6, className, imageClassName }: CardGridSkeletonProps) {
  return (
    <div role="status">
      <span className="sr-only">{label}</span>
      <div aria-hidden="true" className={className}>
        {Array.from({ length: count }, (_, index) => (
          <div key={index} className="overflow-hidden rounded-2xl bg-surface-container-lowest shadow-sm">
            <div className={`skeleton w-full ${imageClassName}`} />
            <div className="flex flex-col gap-3 p-5">
              <div className="skeleton h-4 w-2/3 rounded" />
              <div className="skeleton h-3 w-full rounded" />
              <div className="skeleton h-3 w-4/5 rounded" />
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
