import { useEffect, useState } from 'react';
import PropertiesModal from '../../template/PropertiesModal.jsx';
import { formatBytes } from '../../utils/formatBytes.js';

const uploadedOnFormatter = new Intl.DateTimeFormat('en-IN', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
  hour12: true,
});

const formats = {
  'image/jpeg': 'JPEG',
  'image/png': 'PNG',
  'image/webp': 'WebP',
};

function ImagePropertiesModal({ image, onClose }) {
  const [result, setResult] = useState(null);
  const [dimensions, setDimensions] = useState('Loading…');

  useEffect(() => {
    const controller = new AbortController();

    async function loadProperties() {
      try {
        const response = await fetch(`/api/media/${encodeURIComponent(image.id)}/properties`, {
          signal: controller.signal,
          cache: 'no-store',
        });
        const data = await response.json().catch(() => null);

        if (!response.ok || !data?.properties) {
          throw new Error(data?.message || 'Could not load image properties.');
        }

        if (!controller.signal.aborted) setResult({ properties: data.properties });
      } catch (error) {
        if (!controller.signal.aborted) setResult({ error: error.message });
      }
    }

    loadProperties();
    return () => controller.abort();
  }, [image.id]);

  // Read the original image dimensions, independent of the preview card's CSS.
  useEffect(() => {
    const preview = new Image();
    preview.onload = () => setDimensions(`${preview.naturalWidth} × ${preview.naturalHeight} px`);
    preview.onerror = () => setDimensions('Unavailable');
    preview.src = image.url;

    return () => {
      preview.onload = null;
      preview.onerror = null;
    };
  }, [image.url]);

  const info = result?.properties;
  const properties = info ? [
    { label: 'Name', value: info.name, stackOnMobile: true },
    { label: 'Location', value: info.location.join(' › '), stackOnMobile: true },
    { label: 'Format', value: formats[info.mimeType] ?? info.mimeType },
    { label: 'Dimensions', value: dimensions },
    { label: 'Size', value: formatBytes(info.sizeBytes) },
    { label: 'Uploaded On', value: uploadedOnFormatter.format(info.createdAt * 1000) },
  ] : [];

  return (
    <PropertiesModal title="Image Properties" properties={properties} isLoading={result === null} error={result?.error} onClose={onClose} />
  );
}

export default ImagePropertiesModal;
