export default function Feedback({ busy, error, onRetry }) {
  if (!busy && error)
    return (
      <div className="error-banner" role="alert">
        <span>{error}</span>
        <button type="button" className="text-button" onClick={onRetry}>
          Tentar novamente
        </button>
      </div>
    );
  return null;
}
