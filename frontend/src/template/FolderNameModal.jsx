import { useId, useState } from 'react';

function FolderNameModal({ title, submitLabel, pendingLabel, initialName = '', onSubmit, onClose }) {
  const titleId = useId();
  const [folderName, setFolderName] = useState(initialName);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(event) {
    event.preventDefault();

    const name = folderName.trim();
    if (!name || isSaving) return;

    setIsSaving(true);
    setError('');

    try {
      await onSubmit(name);
      onClose();
    } catch (error) {
      setError(error.message || 'Could not save folder.');
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <div className="auth-overlay">
      <div className="auth-modal add-folder-modal" role="dialog" aria-modal="true" aria-labelledby={titleId}>
        <h2 id={titleId}>{title}</h2>

        <form onSubmit={handleSubmit}>
          <input type="text" className="form-control" placeholder="Folder name" aria-label="Folder name" value={folderName} onChange={(event) => setFolderName(event.target.value)} disabled={isSaving} />

          {error && <p className="text-danger mt-2 mb-0" role="alert">{error}</p>}

          <div className="add-folder-actions gap-2 mt-3">
            <button type="button" className="btn btn-secondary" onClick={onClose} disabled={isSaving}>
              Cancel
            </button>

            <button type="submit" className="btn btn-danger" disabled={!folderName.trim() || isSaving}>
              {isSaving ? pendingLabel : submitLabel}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default FolderNameModal;