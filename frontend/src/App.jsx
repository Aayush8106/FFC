import 'bootstrap/dist/css/bootstrap.min.css';
import './App.css';
import { useEffect, useState } from 'react';
import Navbar from './components/common/Navbar/Navbar';
import Footer from './components/common/Footer/Footer';
import Home from './components/loggedOut/Home';
import Features from './components/loggedOut/Features';
import API from './components/loggedOut/API';
import Dashboard from './components/loggedIn/Dashboard';
import MyMedia from './components/loggedIn/MyMedia';
import Login from './components/credentials/Login';
import Signup from './components/credentials/Signup';
import OtpVerification from './components/credentials/OtpVerification';
import UserProfile from './components/loggedIn/UserProfile';
import { getCurrentUser, logoutUser, verifyOtp } from './services/authApi';
import ConfirmationModal from './template/ConfirmationModal.jsx';

const EMPTY_MEDIA_STATS = {
  totalFiles: 0,
  storageUsed: 0,
  storageLimit: 1024 * 1024 * 1024,
  imageCount: 0,
  videoCount: 0,
};

function App() {
  const [isLoggedIn, setIsLoggedIn] = useState(true);
  const [isAuthLoading, setIsAuthLoading] = useState(true);
  const [currentUser, setCurrentUser] = useState(null);
  const [activeLink, setActiveLink] = useState('');
  const [authModal, setAuthModal] = useState(null);
  const [pendingSignupData, setPendingSignupData] = useState(null);
  const [statsResult, setStatsResult] = useState(null);
  const [mediaStatsVersion, setMediaStatsVersion] = useState(0);

  const userId = currentUser?.id;
  const mediaStats = statsResult && statsResult.userId === userId
    ? statsResult.data
    : EMPTY_MEDIA_STATS;

  const handleOtpSubmit = async (enteredOtp) => {
    const result = await verifyOtp(pendingSignupData, enteredOtp);

    if (result.success) {
      setCurrentUser(result.user);
      setIsLoggedIn(true);
      setAuthModal(null);
      setPendingSignupData(null);
    }
  };

  useEffect(() => {
    setActiveLink(isLoggedIn === false ? 'Home' : 'Dashboard');
  }, [isLoggedIn]);

  useEffect(() => {
    const restoreSession = async () => {
      try {
        const result = await getCurrentUser();

        if (result.success) {
          setCurrentUser(result.user);
          setIsLoggedIn(true);
        }
      } catch {
        setCurrentUser(null);
        setIsLoggedIn(false);
      } finally {
        setIsAuthLoading(false);
      }
    };

    restoreSession();
  }, []);

  useEffect(() => {
    if (!userId) return;

    const controller = new AbortController();

    async function loadMediaStats() {
      try {
        const response = await fetch('/api/media/stats', {
          signal: controller.signal,
          cache: 'no-store',
        });

        if (!response.ok) {
          throw new Error(`Could not load media stats (${response.status})`);
        }

        const data = await response.json();

        if (!controller.signal.aborted) {
          setStatsResult({ userId, data });
        }
      } catch (error) {
        if (!controller.signal.aborted) {
          console.error(error);
        }
      }
    }

    loadMediaStats();
    return () => controller.abort();
  }, [userId , mediaStatsVersion]);

  const handleLogout = async () => {
  const result = await logoutUser();

  if (!result.success) {
    throw new Error(result.message || 'Logout failed');
  }

  setAuthModal(null);
  setCurrentUser(null);
  setStatsResult(null);
  setIsLoggedIn(false);
};

  const pages = {
    Home: <Home />,
    Features: <Features />,
    'API Docs': <API />,
    Dashboard: <Dashboard {...mediaStats} />,
    'My Media': <MyMedia onMediaChanged={() => setMediaStatsVersion((version) => version + 1)} />,
  };

  if (isAuthLoading) {
    return (
      <div className="auth-loading-screen">
        <span className="auth-loading-spinner"></span>
        <p>Loading your account...</p>
      </div>
    );
  }

  return (
    <div>
      <Navbar isLoggedIn={isLoggedIn} currentUser={currentUser} activeLink={activeLink} setActiveLink={setActiveLink} setAuthModal={setAuthModal} />

      <main className="main-content">
        {pages[activeLink]}
      </main>

      {authModal && authModal !== 'Logout' && (
        <div className="auth-overlay">
          <div className={authModal === 'Profile' ? 'auth-modal profile-auth-modal' : 'auth-modal'}>
            {authModal === 'Login' && <Login setAuthModal={setAuthModal} setIsLoggedIn={setIsLoggedIn} onClose={() => setAuthModal(null)} setCurrentUser={setCurrentUser} />}
            {authModal === 'Signup' && <Signup setAuthModal={setAuthModal} setPendingSignupData={setPendingSignupData} onClose={() => setAuthModal(null)} />}
            {authModal === 'OTP' && <OtpVerification setAuthModal={setAuthModal} onSubmit={handleOtpSubmit} onClose={() => setAuthModal(null)} />}
            {authModal === 'Profile' && <UserProfile user={currentUser} {...mediaStats} onLogout={() => setAuthModal('Logout')} onClose={() => setAuthModal(null)} />}
          </div>
        </div>
      )}

      {authModal === 'Logout' && (
        <ConfirmationModal message="Do you want to log out?" onConfirm={handleLogout} onClose={() => setAuthModal((modal) => modal === 'Logout' ? 'Profile' : modal)} />
      )}

      <Footer />
    </div>
  );
}

export default App;