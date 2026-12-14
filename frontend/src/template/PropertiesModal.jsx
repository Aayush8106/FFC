import { useId } from 'react';

function PropertiesModal({ title, properties = [], isLoading = false, error = '', onClose }) {
  const titleId = useId();

  return (
    <div className="auth-overlay">
      <div className="auth-modal add-folder-modal" role="dialog" aria-modal="true" aria-labelledby={titleId} aria-busy={isLoading}>
        <h2 id={titleId}>{title}</h2>

        {isLoading && (
          <p className="text-muted mb-0" role="status">Loading properties…</p>
        )}

        {!isLoading && error && (
          <p className="text-danger mb-0" role="alert">{error}</p>
        )}

        {!isLoading && !error && (
          <dl className="mb-0">
            {properties.map(({ label, value, stackOnMobile }) => (
              <div key={label} className={`d-flex border-bottom py-2 ${stackOnMobile ? 'flex-column flex-sm-row justify-content-sm-between gap-1' : 'flex-wrap justify-content-between gap-2'}`}>
                <dt className="fw-normal text-muted">{label}</dt>
                <dd className={`mb-0 fw-semibold ${stackOnMobile ? 'text-sm-end' : 'text-end'}`} style={{ minWidth: 0, overflowWrap: 'anywhere' }}>
                  {value}
                </dd>
              </div>
            ))}
          </dl>
        )}

        <button type="button" className="btn btn-secondary w-100 mt-3" onClick={onClose}>
          Close
        </button>
      </div>
    </div>
  );
}

export default PropertiesModal;