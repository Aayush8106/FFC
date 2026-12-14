import FolderNameModal from '../../template/FolderNameModal.jsx';

function AddFolderModal({ onClose, parentFolderId, onCreated }) {
  async function handleAddFolder(name) {
    let response;
    let data;

    try {
      response = await fetch('/api/folders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, parentFolderId }),
      });

      data = await response.json();
    } catch {
      throw new Error('Could not reach the folder API. Try again.');
    }

    if (!response.ok) {
      throw new Error(data.message || 'Could not create folder.');
    }

    onCreated();
  }

  return (
    <FolderNameModal title="Add Folder" submitLabel="Add" pendingLabel="Adding…" onSubmit={handleAddFolder} onClose={onClose} />
  );
}

export default AddFolderModal;