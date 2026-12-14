import { useEffect, useState } from 'react';
import PropertiesModal from '../../template/PropertiesModal.jsx';
import { formatBytes } from '../../utils/formatBytes.js';

const createdOnFormatter = new Intl.DateTimeFormat('en-IN', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
  hour12: true,
});

function FolderPropertiesModal({ folderId, onClose }) {
  const [result, setResult] = useState(null);

  useEffect(() => {
    const controller = new AbortController();

    async function loadProperties() {
      try {
        const response = await fetch(`/api/folders/${encodeURIComponent(folderId)}/properties`, {
          signal: controller.signal,
          cache: 'no-store',
        });

        const data = await response.json().catch(() => null);

        if (!response.ok || !data?.properties) {
          throw new Error(data?.message || 'Could not load folder properties.');
        }

        if (!controller.signal.aborted) {
          setResult({ properties: data.properties });
        }
      } catch (error) {
        if (!controller.signal.aborted) {
          setResult({ error: error.message });
        }
      }
    }

    loadProperties();
    return () => controller.abort();
  }, [folderId]);

  const folder = result?.properties;
  const properties = folder ? [
    { label: 'Name', value: folder.name },
    { label: 'Location', value: folder.location.join(' › '), stackOnMobile: true },
    { label: 'Created On', value: createdOnFormatter.format(folder.createdAt * 1000) },
    { label: 'Subfolders', value: folder.subfolderCount },
    { label: 'Storage Used', value: formatBytes(folder.storageUsed) },
  ] : [];

  return (
    <PropertiesModal title="Folder Properties" properties={properties} isLoading={result === null} error={result?.error} onClose={onClose} />
  );
}

export default FolderPropertiesModal;