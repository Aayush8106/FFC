import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, FolderPlus, Upload } from 'lucide-react';
import { myMediaData } from '../../data/loggedIn/myMediaData.js';
import ConfirmationModal from '../../template/ConfirmationModal.jsx';
import FolderNameModal from '../../template/FolderNameModal.jsx';
import AddFolderModal from './AddFolderModal.jsx';
import FolderTile from './FolderTile.jsx';
import FolderPropertiesModal from "./FolderPropertiesModal.jsx";
import { formatBytes } from '../../utils/formatBytes.js';
import './css/MyMedia.css';

const actionIcons = {
  'add-folder': FolderPlus,
  'upload-media': Upload,
};

function MyMedia() {
  const [activeFilter, setActiveFilter] = useState('Media');
  const [isAddFolderOpen, setIsAddFolderOpen] = useState(false);
  const [folderToRename, setFolderToRename] = useState(null);
  const [folderToDelete, setFolderToDelete] = useState(null);
  const [deleteWarning, setDeleteWarning] = useState('');
  const [folderPath, setFolderPath] = useState([]);
  const [folderResult, setFolderResult] = useState(null);
  const [refreshCount, setRefreshCount] = useState(0);
  const [folderForProperties, setFolderForProperties] = useState(null);
  const [selectedUpload, setSelectedUpload] = useState(null);
  
  const fileInputRef = useRef(null);

  const actions = myMediaData.actionsBySection[activeFilter] ?? [];
  const parentFolderId = folderPath.at(-1)?.id ?? null;
  const isRoot = parentFolderId === null;
  const requestKey = JSON.stringify([parentFolderId, refreshCount]);
  const currentResult = folderResult?.key === requestKey ? folderResult : null;
  const usage = currentResult?.usage;
  const folderLimitReached = usage && usage.count >= usage.limit;
  const nestingLimitReached = usage && usage.level >= usage.maxLevel;

  useEffect(() => {
    const controller = new AbortController();
    const url = parentFolderId === null
      ? '/api/folders'
      : `/api/folders?parentFolderId=${encodeURIComponent(parentFolderId)}`;

    async function loadFolders() {
      try {
        const response = await fetch(url, { signal: controller.signal });
        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.message || 'Could not load folders.');
        }

        if (!controller.signal.aborted) {
          setFolderResult({
            key: requestKey,
            folders: data.folders,
            error: '',
            usage: {
              count: data.folderCount,
              limit: data.folderLimit,
              level: data.currentLevel,
              maxLevel: data.maxLevel,
            },
          });
        }
      } catch (error) {
        if (!controller.signal.aborted) {
          setFolderResult({ key: requestKey, folders: [], error: error.message });
        }
      }
    }

    loadFolders();
    return () => controller.abort();
  }, [parentFolderId, requestKey]);

  function openFolder(folder) {
    setFolderPath((path) => {
      if (path.at(-1)?.id === folder.id) return path;
      return [...path, folder];
    });
  }

  function closeAddFolder() {
    setIsAddFolderOpen(false);
  }

  function refreshFolders() {
    setRefreshCount((count) => count + 1);
  }

  function handleFolderAction(action, folder) {
    if (action === 'rename') {
      setFolderToRename(folder);
      return;
    }

    if (action === 'delete') {
      setFolderToDelete(folder);
      return;
    }

    if (action === 'properties') {
      setFolderForProperties(folder);
    }
  }

  async function handleRenameFolder(name) {
    const response = await fetch(`/api/folders/${encodeURIComponent(folderToRename.id)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name }),
    });

    const data = await response.json().catch(() => null);

    if (!response.ok || !data?.folder) {
      throw new Error(data?.message || 'Could not rename folder.');
    }

    refreshFolders();
  }

  async function handleDeleteFolder() {
    const response = await fetch(`/api/folders/${encodeURIComponent(folderToDelete.id)}`, {
      method: 'DELETE',
    });

    const data = await response.json().catch(() => null);

    if (!response.ok || !data?.message) {
      throw new Error(data?.message || 'Could not delete folder.');
    }

    setDeleteWarning(data.warning ?? '');
    refreshFolders();
  }

  function handleUploadConfirm() {
    const { file, folderId } = selectedUpload;
    const formData = new FormData();

    formData.append('file', file);

    if (folderId !== null) {
      formData.append('folderId', folderId);
    }

    console.log(Array.from(formData.entries()));
  }

  return (
    <main className="my-media-page">
      <section className="my-media-header d-flex flex-wrap align-items-center justify-content-between gap-3">
        <div>
          <h1>{myMediaData.hero.title}</h1>
          <p>{myMediaData.hero.description}</p>
        </div>

        {usage && (
          <div className="d-flex gap-2">
            <div className="order-2 order-lg-1 border rounded bg-white px-3 py-2">
              <div className="small text-muted">Folder Level</div>
              <strong>Level {usage.level} / {usage.maxLevel}</strong>
              <div className="progress mt-2" role="progressbar" aria-label="Folder level" aria-valuenow={Math.min(usage.level, usage.maxLevel)} aria-valuemin={0} aria-valuemax={usage.maxLevel} style={{ height: 6 }}>
                <div className="progress-bar bg-danger" style={{ width: `${Math.min(usage.level / usage.maxLevel, 1) * 100}%` }} />
              </div>
            </div>

            <div className="order-1 order-lg-2 border rounded bg-white px-3 py-2">
              <div className="small text-muted">Folder Usage</div>
              <strong>{usage.count} / {usage.limit} folders</strong>
              <div className="progress mt-2" role="progressbar" aria-label="Folder usage" aria-valuenow={Math.min(usage.count, usage.limit)} aria-valuemin={0} aria-valuemax={usage.limit} style={{ height: 6 }}>
                <div className="progress-bar bg-danger" style={{ width: `${Math.min(usage.count / usage.limit, 1) * 100}%` }} />
              </div>
            </div>
          </div>
        )}
      </section>

     <input ref={fileInputRef} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={(event) => {
        const input = event.currentTarget;
        const file = input.files?.[0];

        if (file) {
          setSelectedUpload({ file, folderId: parentFolderId });
        }

        input.value = '';
      }} />

      {selectedUpload && (
        <ConfirmationModal
          message={
            <>
              Do you want to upload “{selectedUpload.file.name}”?
              <span className="d-block mt-1 text-muted">
                Size: {formatBytes(selectedUpload.file.size)}
              </span>
            </>
          }
          onConfirm={handleUploadConfirm}
          onClose={() => setSelectedUpload(null)}
        />
      )}

      <section className="media-filters">
        {myMediaData.filters.map((filter) => (
          <button key={filter} type="button" className={`media-filter-btn${activeFilter === filter ? ' is-active' : ''}`} aria-pressed={activeFilter === filter} onClick={() => setActiveFilter(filter)}>
            {filter}
          </button>
        ))}
      </section>

      <section className="media-panel">
        <div className="media-toolbar">
          {isRoot ? (
            <h2 className="media-panel-title">Folders</h2>
          ) : (
            <nav aria-label="Current folder" className="folder-path">
              <button type="button" className="folder-back" aria-label="Go up one folder" onClick={() => setFolderPath((path) => path.slice(0, -1))}>
                <ChevronLeft size={20} aria-hidden="true" />
              </button>

              <button type="button" className="folder-path-link" onClick={() => setFolderPath([])}>
                Media
              </button>

              {folderPath.map((folder, index) => (
                <span key={folder.id} className="folder-path-item">
                  <ChevronRight size={14} aria-hidden="true" />
                  {index === folderPath.length - 1 ? (
                    <span aria-current="location">{folder.name}</span>
                  ) : (
                    <button type="button" className="folder-path-link" onClick={() => setFolderPath((path) => path.slice(0, index + 1))}>
                      {folder.name}
                    </button>
                  )}
                </span>
              ))}
            </nav>
          )}

          <div className="media-toolbar-actions d-flex flex-wrap gap-2">
            {actions.map((action) => {
              const Icon = actionIcons[action.id];
              const buttonStyle = action.id === 'upload-media' ? 'btn-danger' : 'btn-outline-danger';
              const isAddFolder = action.id === 'add-folder';

              return (
                <button key={action.id} type="button" className={`btn ${buttonStyle} d-inline-flex align-items-center gap-2`} disabled={isAddFolder && Boolean(folderLimitReached || nestingLimitReached)} onClick={isAddFolder ? () => setIsAddFolderOpen(true) : () => fileInputRef.current?.click()}>
                  {Icon && <Icon size={18} aria-hidden="true" />}
                  {action.label}
                </button>
              );
            })}
          </div>
        </div>

        {deleteWarning && (
          <p className="small text-danger px-3 pt-2 mb-0" role="alert">
            {deleteWarning}
          </p>
        )}

        {folderLimitReached && !nestingLimitReached && (
          <p className="small text-muted px-3 pt-2 mb-0" role="status">
            Folder limit reached
          </p>
        )}

        <div className={`media-grid${currentResult?.folders.length > 0 ? ' media-grid--scroll' : ''}`}>
          {!currentResult && <p className="media-empty" role="status">Loading folders…</p>}

          {currentResult?.error && (
            <p className="media-empty text-danger" role="alert">{currentResult.error}</p>
          )}

          {currentResult && !currentResult.error && currentResult.folders.length === 0 && (
            <p className="media-empty">
              {nestingLimitReached ? 'Maximum nesting reached' : 'No files or folders yet.'}
            </p>
          )}

          {currentResult?.folders.map((folder) => (
            <FolderTile key={folder.id} folder={folder} onOpen={openFolder} onAction={handleFolderAction} />
          ))}
        </div>
      </section>

      {isAddFolderOpen && (
        <AddFolderModal parentFolderId={parentFolderId} onClose={closeAddFolder} onCreated={refreshFolders} />
      )}

      {folderToRename && (
        <FolderNameModal title="Rename Folder" submitLabel="Rename" pendingLabel="Renaming…" initialName={folderToRename.name} onSubmit={handleRenameFolder} onClose={() => setFolderToRename(null)} />
      )}

      {folderToDelete && (
        <ConfirmationModal message={`Do you want to delete "${folderToDelete.name}" and everything inside it?`} onConfirm={handleDeleteFolder} onClose={() => setFolderToDelete(null)} />
      )}

      {folderForProperties && (
        <FolderPropertiesModal key={folderForProperties.id} folderId={folderForProperties.id} onClose={() => setFolderForProperties(null)} />
      )}
    </main>
  );
}

export default MyMedia;