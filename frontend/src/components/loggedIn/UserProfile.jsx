import './css/UserProfile.css';
import { LogOut , HardDrive , Image , Video , Upload , FolderOpen , X} from 'lucide-react';
import { formatBytes } from '../../utils/formatBytes.js';

function formatCreatedDate(createdAt) {
  if (!createdAt) return 'Not available';

  const formattedValue = createdAt.includes('T')
    ? createdAt
    : `${createdAt.replace(' ', 'T')}Z`;

  return new Date(formattedValue).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  });
}

function UserDashboard({user, storageUsed = 0 , storageLimit = 1024 * 1024 * 1024 , imageCount = 0 , videoCount = 0 , onUpload, onManageFiles, onLogout , onClose}){
    const storagePercentage = storageLimit > 0 ? (Math.min((storageUsed / storageLimit) * 100 ,100)) : 0;
    return(
        <section className='user-dashboard'>
            <button type="button" className="profile-close-btn" onClick={onClose}>
               <X size={20} />
            </button>
             <div className="user-dashboard-header">
                <div className="user-dashboard-avatar">
                    {user?.name?.charAt(0).toUpperCase() || 'U'}
                </div>

                <div className="user-dashboard-identity">
                    <h2>{user?.name || 'User'}</h2>
                    <p>{user?.email || 'Email not available'}</p>
                </div>

                <button type="button" className="user-dashboard-logout" onClick={onLogout}>
                    <LogOut size={18} />
                        Logout
                </button>
            </div>
            <div className="user-dashboard-details">
                <div>
                    <span>User ID</span>
                    <strong>{user?.id || 'Not available'}</strong>
                </div>

                <div>
                    <span>Account created</span>
                    <strong>{formatCreatedDate(user?.createdAt)}</strong>
                </div>
            </div>
            <div className="user-dashboard-storage">
                <div className="user-dashboard-storage-heading">
                    <div>
                    <HardDrive size={21} />
                    <h3>Storage</h3>
                    </div>

                    <span>
                    {formatBytes(storageUsed)} / {formatBytes(storageLimit)}
                    </span>
                </div>
                <div className="user-dashboard-progress">
                    <div className="user-dashboard-progress-value" style={{ width: `${storagePercentage}%` }}/>                    
                </div>
                <p>{storagePercentage.toFixed(1)}% storage used</p>
            </div>
            <div className="user-dashboard-summary">
                <div className="user-dashboard-summary-card">
                    <div>
                    <span>Images</span>
                    <strong>{imageCount}</strong>
                    </div>

                    <Image size={24} />
                </div>

                <div className="user-dashboard-summary-card">
                    <div>
                    <span>Videos</span>
                    <strong>{videoCount}</strong>
                    </div>

                    <Video size={24} />
                </div>
            </div>
            <div className="user-dashboard-actions">
                <button type="button" className="user-dashboard-primary-btn" onClick={onUpload}>
                    <Upload size={19} />
                    Upload Media
                </button>

                <button type="button" className="user-dashboard-secondary-btn" onClick={onManageFiles}>
                    <FolderOpen size={19} />
                    Manage Files
                </button>
            </div>
        </section>
    );
};

export default UserDashboard;