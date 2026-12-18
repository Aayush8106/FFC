import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, FolderPlus, Upload } from 'lucide-react';
import { myMediaData } from '../../data/loggedIn/myMediaData.js';
import ConfirmationModal from '../../template/ConfirmationModal.jsx';
import FolderNameModal from '../../template/FolderNameModal.jsx';
import UploadProgress from '../../template/UploadProgress.jsx';
import { formatBytes } from '../../utils/formatBytes.js';
import AddFolderModal from './AddFolderModal.jsx';
import FolderTile from './FolderTile.jsx';
import FolderPropertiesModal from './FolderPropertiesModal.jsx';
import ImageTile from './ImageTile.jsx';
import ImagePropertiesModal from './ImagePropertiesModal.jsx';
import ShareImageModal from './ShareImageModal.jsx';
import './css/MyMedia.css';

const actionIcons = {
  'add-folder': FolderPlus,
  'upload-media': Upload,
};

function MyMedia({ onMediaChanged }) {
  const [activeFilter, setActiveFilter] = useState('Media');
  const [isAddFolderOpen, setIsAddFolderOpen] = useState(false);
  const [folderToRename, setFolderToRename] = useState(null);
  const [folderToDelete, setFolderToDelete] = useState(null);
  const [folderForProperties, setFolderForProperties] = useState(null);
  const [selectedUpload, setSelectedUpload] = useState(null);
  const [uploadProgress, setUploadProgress] = useState(null);
  const [deleteWarning, setDeleteWarning] = useState('');
  const [folderPath, setFolderPath] = useState([]);
  const [folderResult, setFolderResult] = useState(null);
  const [refreshCount, setRefreshCount] = useState(0);
  const [imageAction, setImageAction] = useState(null);
  const selectedImage = imageAction?.image;
  const fileInputRef = useRef(null);

  const actions = myMediaData.actionsBySection[activeFilter] ?? [];
  const parentFolderId = folderPath.at(-1)?.id ?? null;
  const isRoot = parentFolderId === null;
  const requestKey = JSON.stringify([parentFolderId, refreshCount]);
  const currentResult = folderResult?.key === requestKey ? folderResult : null;
  const folders = currentResult?.folders ?? [];
  const images = currentResult?.images ?? [];
  const usage = currentResult?.usage;
  const folderLimitReached = usage && usage.count >= usage.limit;
  const nestingLimitReached = usage && usage.level >= usage.maxLevel;

  useEffect(() => {
    const controller = new AbortController();

    const foldersUrl = parentFolderId === null
      ? '/api/folders'
      : `/api/folders?parentFolderId=${encodeURIComponent(parentFolderId)}`;

    const imagesUrl = parentFolderId === null
      ? '/api/media'
      : `/api/media?folderId=${encodeURIComponent(parentFolderId)}`;

    async function loadFolderContents() {
      try {
        const [foldersResponse, imagesResponse] = await Promise.all([
          fetch(foldersUrl, { signal: controller.signal }),
          fetch(imagesUrl, { signal: controller.signal }),
        ]);

        const [folderData, imageData] = await Promise.all([
          foldersResponse.json(),
          imagesResponse.json(),
        ]);

        if (!foldersResponse.ok) {
          throw new Error(folderData.message || 'Could not load folders.');
        }

        if (!imagesResponse.ok) {
          throw new Error(imageData.message || 'Could not load images.');
        }

        if (!controller.signal.aborted) {
          setFolderResult({
            key: requestKey,
            folders: folderData.folders,
            images: imageData.images,
            error: '',
            usage: {
              count: folderData.folderCount,
              limit: folderData.folderLimit,
              level: folderData.currentLevel,
              maxLevel: folderData.maxLevel,
            },
          });
        }
      } catch (error) {
        if (!controller.signal.aborted) {
          setFolderResult({
            key: requestKey,
            folders: [],
            images: [],
            error: error.message,
          });
        }
      }
    }

    loadFolderContents();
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

  function refreshMediaAndStats() {
    refreshFolders();
    onMediaChanged?.();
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

  function handleImageAction(action, image) {
    setImageAction({ action, image });
  }

  function closeImageAction() {
    setImageAction(null);
  }

  async function handleRenameImage(name) {
    const response = await fetch(`/api/media/${encodeURIComponent(selectedImage.id)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name }),
    });

    const data = await response.json().catch(() => null);

    if (!response.ok || !data?.success) {
      throw new Error(data?.message || 'Could not rename image.');
    }

    refreshFolders();
  }

  async function handleDeleteImage() {
    const response = await fetch(`/api/media/${encodeURIComponent(selectedImage.id)}`, {
      method: 'DELETE',
    });

    const data = await response.json().catch(() => null);

    if (!response.ok || !data?.success) {
      throw new Error(data?.message || 'Could not delete image.');
    }

    setDeleteWarning(data.warning ?? '');
    refreshMediaAndStats();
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
    refreshMediaAndStats();
  }

  function handleFileSelection(event) {
    const input = event.currentTarget;
    const file = input.files?.[0];

    if (file) {
      setSelectedUpload({ file, folderId: parentFolderId });
    }

    input.value = '';
  }

  async function handleUploadConfirm() {
    const { file, folderId } = selectedUpload;
    const formData = new FormData();

    formData.append('file', file);

    if (folderId !== null) {
      formData.append('folderId', folderId);
    }

    setUploadProgress({ uploadedBytes: 0, isSaving: false });

    try {
      await new Promise((resolve, reject) => {
        const request = new XMLHttpRequest();

        request.upload.addEventListener('progress', (event) => {
          if (!event.lengthComputable || event.total === 0) return;

          const progress = Math.min(event.loaded / event.total, 1);

          setUploadProgress({
            uploadedBytes: Math.floor(file.size * progress),
            isSaving: false,
          });
        });

        request.upload.addEventListener('load', () => {
          setUploadProgress({ uploadedBytes: file.size, isSaving: true });
        });

        request.addEventListener('load', () => {
          const data = request.response;

          if (request.status >= 200 && request.status < 300 && data?.success) {
            resolve();
            return;
          }

          reject(new Error(data?.message || 'Could not upload image.'));
        });

        request.addEventListener('error', () => {
          reject(new Error('Network error. Try uploading again.'));
        });

        request.addEventListener('abort', () => {
          reject(new Error('Upload interrupted.'));
        });

        request.open('POST', '/api/media/upload');
        request.responseType = 'json';
        request.send(formData);
      });

      refreshMediaAndStats();
    } finally {
      setUploadProgress(null);
    }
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

      <input ref={fileInputRef} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={handleFileSelection} />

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
          progress={uploadProgress && (
            <UploadProgress uploadedBytes={uploadProgress.uploadedBytes} totalBytes={selectedUpload.file.size} isSaving={uploadProgress.isSaving} />
          )}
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

      <div className="d-grid gap-3">
        <section className="media-panel media-browser-toolbar" aria-label="Media controls">
          <div className="media-toolbar">
            {!isRoot && (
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
                const isAddFolder = action.id === 'add-folder';
                const buttonStyle = isAddFolder ? 'btn-outline-danger' : 'btn-danger';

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
            <p className="small text-danger px-3 pb-3 mb-0" role="alert">{deleteWarning}</p>
          )}

          {(nestingLimitReached || folderLimitReached) && (
            <p className="small text-muted px-3 pb-3 mb-0" role="status">
              {nestingLimitReached ? 'Maximum nesting reached' : 'Folder limit reached'}
            </p>
          )}
        </section>

        {!currentResult && <p className="media-empty" role="status">Loading contents…</p>}

        {currentResult?.error && (
          <p className="media-empty text-danger" role="alert">{currentResult.error}</p>
        )}

        {currentResult && !currentResult.error && (
          <>
            {!nestingLimitReached && (
              <section className="media-panel" aria-labelledby="media-folders-heading">
                <h2 id="media-folders-heading" className="media-content-heading">Folders</h2>

                {folders.length === 0 ? (
                  <p className="media-empty">No folders yet.</p>
                ) : (
                  <div className="media-grid media-grid--scroll">
                    {folders.map((folder) => (
                      <FolderTile key={folder.id} folder={folder} onOpen={openFolder} onAction={handleFolderAction} />
                    ))}
                  </div>
                )}
              </section>
            )}

            <section className="media-panel" aria-labelledby="media-files-heading">
              <h2 id="media-files-heading" className="media-content-heading">Files</h2>

              {images.length === 0 ? (
                <p className="media-empty">No images yet.</p>
              ) : (
                <div className="media-grid media-grid--scroll media-files-grid">
                  {images.map((image) => (
                    <ImageTile key={image.id} image={image} onAction={handleImageAction} />
                  ))}
                </div>
              )}
            </section>
          </>
        )}
      </div>

      {isAddFolderOpen && (
        <AddFolderModal parentFolderId={parentFolderId} onClose={closeAddFolder} onCreated={refreshMediaAndStats} />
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

      {imageAction?.action === 'rename' && (
        <FolderNameModal title="Rename Image" submitLabel="Rename" pendingLabel="Renaming…" initialName={selectedImage.name.replace(/\.[^.]+$/, '')} onSubmit={handleRenameImage} onClose={closeImageAction} />
      )}

      {imageAction?.action === 'delete' && (
        <ConfirmationModal
          message={
            <>
              <img src={selectedImage.url} alt="" width="72" height="72" className="d-block object-fit-cover border rounded mb-3" />
              <span style={{ overflowWrap: 'anywhere' }}>Do you want to delete “{selectedImage.name}”?</span>
              <span className="d-block mt-2 small text-muted">This permanently deletes the image and stops its public link from working.</span>
            </>
          }
          onConfirm={handleDeleteImage}
          onClose={closeImageAction}
        />
      )}

      {imageAction?.action === 'share' && (
        <ShareImageModal key={selectedImage.id} image={selectedImage} onClose={closeImageAction} />
      )}

      {imageAction?.action === 'properties' && (
        <ImagePropertiesModal key={selectedImage.id} image={selectedImage} onClose={closeImageAction} />
      )}
    </main>
  );
}

export default MyMedia;
