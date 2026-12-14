import { dashboardData } from '../../data/loggedIn/dashboardData.js';
import { formatBytes } from '../../utils/formatBytes.js';
import './css/Dashboard.css';

function Dashboard({ storageUsed, storageLimit, totalFiles, imageCount, videoCount }) {
  const storagePercentage = storageLimit > 0
    ? Math.min((storageUsed / storageLimit) * 100, 100)
    : 0;

  const statistics = [
    { title: 'Total Files', value: totalFiles },
    { title: 'Images', value: imageCount },
    { title: 'Videos', value: videoCount },
  ];

  return (
    <main className="dashboard-page">
      <section className="dashboard-header">
        <h1>{dashboardData.hero.title}</h1>
        <p>{dashboardData.hero.description}</p>
      </section>

      <section className="storage-card">
        <div className="storage-info">
          <h3>{dashboardData.storage.title}</h3>
          <span>{formatBytes(storageUsed)} / {formatBytes(storageLimit)}</span>
        </div>

        <div className="storage-progress">
          <div className="storage-progress-fill" style={{ width: `${storagePercentage}%` }} />
        </div>

        <p>{storagePercentage.toFixed(1)}% used</p>
      </section>

      <section className="dashboard-stats">
        {statistics.map(({ title, value }) => (
          <div className="stat-card" key={title}>
            <h3>{title}</h3>
            <h2>{value}</h2>
          </div>
        ))}
      </section>

      <section className="dashboard-actions">
        <h2>Quick Actions</h2>

        <div className="actions-grid">
          {dashboardData.quickActions.map((action) => (
            <div className="action-card" key={action.id}>
              <h3>{action.title}</h3>
              <p>{action.description}</p>
              <button className="btn btn-danger">{action.button}</button>
            </div>
          ))}
        </div>
      </section>

      <section className="recent-uploads">
        <div className="recent-uploads-header">
          <h2>{dashboardData.recentUploads.title}</h2>
          <button className="btn btn-outline-danger">
            {dashboardData.recentUploads.button}
          </button>
        </div>

        <div className="uploads-list">
          {dashboardData.recentUploads.items.map((file) => (
            <div className="upload-item" key={file.id}>
              <div>
                <h4>{file.name}</h4>
                <span>{file.type} · {file.size}</span>
              </div>
              <span>{file.date}</span>
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}

export default Dashboard;