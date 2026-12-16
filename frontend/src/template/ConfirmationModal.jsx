import { useId, useState } from 'react';

function ConfirmationModal({ message, progress, onConfirm, onClose }) {
  const messageId = useId();
  const [isConfirming, setIsConfirming] = useState(false);
  const [error, setError] = useState('');

  async function handleConfirm() {
    if (isConfirming) return;

    setIsConfirming(true);
    setError('');

    try {
      await onConfirm();
      onClose();
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Something went wrong.');
    } finally {
      setIsConfirming(false);
    }
  }

  return (
    <div className="auth-overlay">
      <div className="auth-modal add-folder-modal" role="dialog" aria-modal="true" aria-labelledby={messageId} aria-busy={isConfirming}>
        <p id={messageId} className="mb-0">{message}</p>

        {progress}

        {error && <p className="text-danger mt-2 mb-0" role="alert">{error}</p>}

        {!progress && (
          <div className="add-folder-actions gap-2 mt-3">
            <button type="button" className="btn btn-secondary" onClick={onClose} disabled={isConfirming} autoFocus>
              No
            </button>

            <button type="button" className="btn btn-danger" onClick={handleConfirm} disabled={isConfirming}>
              Yes
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

export default ConfirmationModal;