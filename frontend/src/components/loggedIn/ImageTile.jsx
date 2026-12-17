import { useId } from 'react';
import { Ellipsis, Info, Pencil, Share2, Trash2 } from 'lucide-react';

const imageActions = [
  { id: 'rename', label: 'Rename', Icon: Pencil },
  { id: 'delete', label: 'Delete', Icon: Trash2 },
  { id: 'share', label: 'Share', Icon: Share2 },
  { id: 'properties', label: 'Properties', Icon: Info },
];

function ImageTile({ image , onAction }) {
  const menuId = useId();

  return (
    <article className="media-file-card border rounded-3 bg-white">
      <div className="media-file-preview">
        <img src={image.url} alt={image.name} loading="lazy" />
      </div>

      <div className="media-file-info border-top d-flex align-items-center justify-content-between gap-2">
        <span className="text-truncate" title={image.name}>{image.name}</span>

        <button type="button" className="folder-options-trigger position-static flex-shrink-0" aria-label={`Options for ${image.name}`} popoverTarget={menuId}>
          <Ellipsis size={20} aria-hidden="true" />
        </button>

        <div id={menuId} popover="auto" className="folder-options-list" data-placement="above">
          {imageActions.map(({ id, label, Icon }) => (
            <button key={id} type="button" className={`w-100 text-start ${id === 'delete' ? 'folder-option-delete' : ''}`} onClick={(event) => {
              event.currentTarget.closest('[popover]')?.hidePopover();
              onAction?.(id, image);
            }}>
              <Icon size={16} aria-hidden="true" />
              <span>{label}</span>
            </button>
          ))}
        </div>
      </div>
    </article>
  );
}

export default ImageTile;