import { formatBytes } from '../utils/formatBytes.js';

function UploadProgress({ uploadedBytes = 0, totalBytes, isSaving = false }) {
  const bytesSent = Math.min(uploadedBytes, totalBytes);
  const percent = totalBytes > 0
    ? Math.floor((bytesSent / totalBytes) * 100)
    : 0;

  return (
    <div className="mt-3">
      <div className="d-flex justify-content-between gap-2 small mb-2">
        <span>{bytesSent === 0 ? '0 B' : formatBytes(bytesSent)} / {formatBytes(totalBytes)}</span>
        <strong>{percent}%</strong>
      </div>

      <div className="progress" role="progressbar" aria-label="Upload progress" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100}>
        <div className="progress-bar bg-danger" style={{ width: `${percent}%` }} />
      </div>

      <p className="small text-muted mb-0 mt-2" role="status">
        {isSaving ? 'Saving image…' : 'Uploading image…'}
      </p>
    </div>
  );
}

export default UploadProgress;