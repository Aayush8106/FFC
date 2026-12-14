import { useId, useRef } from 'react';
import { Ellipsis, Folder, Info, Pencil, Trash2 } from 'lucide-react';

const folderActions = [
  { id: 'rename', label: 'Rename', Icon: Pencil },
  { id: 'delete', label: 'Delete', Icon: Trash2 },
  { id: 'properties', label: 'Properties', Icon: Info },
];

function FolderTile({ folder, onOpen, onAction }) {
  const optionsId = useId();
  const triggerRef = useRef(null);
  const optionsRef = useRef(null);

  function positionOptions(event) {
    const menu = event.currentTarget;
    const trigger = triggerRef.current;

    if (!trigger || !menu.matches(':popover-open')) return;

    const button = trigger.getBoundingClientRect();
    const grid = trigger.closest('.media-grid')?.getBoundingClientRect();
    const menuHeight = menu.offsetHeight + 4;
    const gridTop = Math.max(grid?.top ?? 0, 0);
    const gridBottom = Math.min(grid?.bottom ?? window.innerHeight, window.innerHeight);

    const fitsBelow = gridBottom - button.bottom >= menuHeight;
    const fitsAbove = button.top - gridTop >= menuHeight;

    menu.dataset.placement = !fitsBelow && fitsAbove ? 'above' : 'below';
  }

  return (
    <div className="folder-tile">
      <button type="button" className="media-folder-tile" onClick={() => onOpen(folder)}>
        <Folder size={20} aria-hidden="true" />
        <span>{folder.name}</span>
      </button>

      <button ref={triggerRef} type="button" className="folder-options-trigger" aria-label={`Options for ${folder.name}`} popoverTarget={optionsId}>
        <Ellipsis size={20} aria-hidden="true" />
      </button>

      <div ref={optionsRef} id={optionsId} popover="auto" className="folder-options-list" onToggle={positionOptions}>
        {folderActions.map(({ id, label, Icon }) => (
          <button key={id} type="button" className={id === 'delete' ? 'folder-option-delete' : undefined} onClick={() => {
            optionsRef.current?.hidePopover();
            onAction(id, folder);
          }}>
            <Icon size={16} aria-hidden="true" />
            {label}
          </button>
        ))}
      </div>
    </div>
  );
}

export default FolderTile;