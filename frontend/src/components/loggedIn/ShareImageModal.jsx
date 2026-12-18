import { useId, useRef, useState } from 'react';
import { Check, Copy, ExternalLink } from 'lucide-react';

function getShareLink(imageId) {
  const configured = import.meta.env.VITE_PUBLIC_BASE_URL?.trim();
  try {
    const base = new URL(configured || window.location.origin);
    if (base.protocol !== 'https:' && base.protocol !== 'http:') return null;
    if (base.username || base.password || base.pathname !== '/' || base.search || base.hash) return null;

    const local = /^(localhost|127\..*|0\.0\.0\.0|\[::1\]|10\..*|192\.168\..*|172\.(1[6-9]|2\d|3[01])\..*|.*\.local)$/i.test(base.hostname);
    return { url: new URL(`/media/${encodeURIComponent(imageId)}`, base.origin).href, local };
  } catch {
    return null;
  }
}

function ShareImageModal({ image, onClose }) {
  const titleId = useId();
  const inputId = useId();
  const inputRef = useRef(null);
  const [copyState, setCopyState] = useState('idle');
  const link = getShareLink(image.id);

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(link.url);
      setCopyState('copied');
    } catch {
      inputRef.current?.focus();
      inputRef.current?.select();
      setCopyState('manual');
    }
  }

  return (
    <div className="auth-overlay" onKeyDown={(event) => { if (event.key === 'Escape') onClose(); }}>
      <div className="auth-modal add-folder-modal" role="dialog" aria-modal="true" aria-labelledby={titleId}>
        <h2 id={titleId}>Share Image</h2>
        <div className="d-flex gap-3 align-items-center mb-3">
          <img src={image.url} alt="" width="56" height="56" className="rounded border object-fit-cover flex-shrink-0" />
          <span className="fw-semibold" style={{ minWidth: 0, overflowWrap: 'anywhere' }}>{image.name}</span>
        </div>

        {link ? (
          <>
            {link.local ? (
              <p className="small text-danger" role="alert">This link is local. To share outside your network, open FFC through its public HTTPS address.</p>
            ) : (
              <p className="small text-muted mb-3">Anyone with this link can view the image without signing in.</p>
            )}
            <div className="d-flex justify-content-between align-items-center mb-1">
              <label className="small fw-semibold" htmlFor={inputId}>Image link</label>
              <a className="small link-danger d-inline-flex align-items-center gap-1" href={link.url} target="_blank" rel="noopener noreferrer">
                Open image <ExternalLink size={14} aria-hidden="true" />
              </a>
            </div>
            <input ref={inputRef} id={inputId} className="form-control" readOnly value={link.url} onFocus={(event) => event.currentTarget.select()} />
            <div role="status" aria-live="polite">
              {copyState === 'manual' && <p className="small mt-2 mb-0">Link selected. Press Ctrl+C or long-press and choose Copy.</p>}
              {copyState === 'copied' && <span className="visually-hidden">Link copied.</span>}
            </div>
          </>
        ) : (
          <p className="small text-danger" role="alert">Check VITE_PUBLIC_BASE_URL. Enter just the site address, including https://.</p>
        )}

        <div className="add-folder-actions gap-2 mt-3">
          <button type="button" className="btn btn-secondary" onClick={onClose} autoFocus>Close</button>
          <button type="button" className="btn btn-danger d-inline-flex align-items-center justify-content-center gap-2" onClick={copyLink} disabled={!link}>
            {copyState === 'copied' ? <Check size={16} aria-hidden="true" /> : <Copy size={16} aria-hidden="true" />}
            {copyState === 'copied' ? 'Copied!' : 'Copy Link'}
          </button>
        </div>
      </div>
    </div>
  );
}

export default ShareImageModal;
