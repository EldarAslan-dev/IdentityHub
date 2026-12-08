import type { PropsWithChildren } from 'react'

export function Table({ caption, children }: PropsWithChildren<{ caption: string }>) {
  return <div className="table-scroll" tabIndex={0} role="region" aria-label={caption}>
    <table><caption className="sr-only">{caption}</caption>{children}</table>
  </div>
}
