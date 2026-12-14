export function formatBytes(bytes) {
  if (!bytes) return '0 MB';

  if (bytes < 1024) return `${bytes} B`;

  if (bytes < 1024 * 1024) {
    return `${Number((bytes / 1024).toFixed(1))} KiB`;
  }

  const megabytes = bytes / (1024 * 1024);

  return megabytes >= 1024
    ? `${(megabytes / 1024).toFixed(2)} GB`
    : `${megabytes.toFixed(1)} MB`;
}