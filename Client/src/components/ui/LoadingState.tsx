export function LoadingState({ label = 'Məlumatlar yüklənir…' }: { label?: string }) {
  return <div className="loading-state" role="status"><span className="spinner" aria-hidden="true" />{label}<span className="skeleton" aria-hidden="true" /></div>
}
