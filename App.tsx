
import React, { useState, useEffect, createContext, useContext, useRef } from 'react';
import { Routes, Route, useNavigate, useLocation } from 'react-router-dom';
import { Home, Heart, Wallet, Video, User as UserIcon, Bell, Search, LogOut, Moon, Sun, PlusSquare, MessageCircle, Users, Building, X, Settings as SettingsIcon, Maximize2 } from 'lucide-react';
import { User, Post, Notification, Organization, ScheduledMeeting, MediaItem } from './types';
import Feed from './components/Feed';
import CrushSystem from './components/CrushSystem';
import WalletDashboard from './components/WalletDashboard';
import CommitteeRoom from './components/CommitteeRoom';
import Profile from './components/Profile';
import Messages from './components/Messages';
import FriendsList from './components/FriendsList';
import Organizations from './components/Organizations';
import CreatePostModal from './components/CreatePostModal';
import SearchOverlay from './components/SearchOverlay';
import Notifications from './components/Notifications';
import Settings from './components/Settings';
import Login from './components/Login';

// Firebase Imports
import { auth, db } from './firebase';
import { onAuthStateChanged, signOut as firebaseSignOut } from 'firebase/auth';
import { doc, getDoc, setDoc, collection, onSnapshot, query, orderBy, addDoc, updateDoc, deleteDoc, where, increment, arrayUnion, arrayRemove } from 'firebase/firestore';

interface AppContextType {
  currentUser: User | null;
  setCurrentUser: (user: User | null) => void;
  isDarkMode: boolean;
  setIsDarkMode: (val: boolean) => void;
  notifications: Notification[];
  deletedNotifications: Notification[];
  addNotification: (notif: Partial<Notification>) => void;
  markAllAsRead: () => void;
  markAsRead: (id: string, forceStatus?: boolean) => void;
  deleteNotification: (id: string) => void;
  restoreNotification: (id: string) => void;
  permanentlyDeleteNotification: (id: string) => void;
  wipeAllNotifications: () => void;
  emptyTrash: () => void;
  markNotificationsAsReadByType: (types: string[]) => void;
  mutedNotificationTypes: string[];
  toggleMuteType: (type: string) => void;
  clearMutedTypes: () => void;
  openCreateModal: (post?: Post) => void;
  openSearch: () => void;
  posts: Post[];
  setPosts: React.Dispatch<React.SetStateAction<Post[]>>;
  organizations: Organization[];
  setOrganizations: React.Dispatch<React.SetStateAction<Organization[]>>;
  scheduledMeetings: ScheduledMeeting[];
  setScheduledMeetings: React.Dispatch<React.SetStateAction<ScheduledMeeting[]>>;
  createPost: (content: string, mediaItems?: MediaItem[], locationName?: string) => void;
  updatePost: (postId: string, content: string, mediaItems?: MediaItem[], locationName?: string) => void;
  deletePost: (postId: string) => void;
  openLightbox: (url: string) => void;
  signOut: () => void;
  pendingFriendRequests: string[];
  setPendingFriendRequests: React.Dispatch<React.SetStateAction<string[]>>;
  pendingCrushRequests: string[];
  setPendingCrushRequests: React.Dispatch<React.SetStateAction<string[]>>;
  hasNewFriendRequests: boolean;
  setHasNewFriendRequests: (val: boolean) => void;
  hasNewCrushRequests: boolean;
  setHasNewCrushRequests: (val: boolean) => void;
  blockedUsers: string[];
  blockUser: (userId: string) => void;
  unblockUser: (userId: string) => void;
}

export const AppContext = createContext<AppContextType | undefined>(undefined);

export const useAppContext = () => {
  const context = useContext(AppContext);
  if (!context) throw new Error("useAppContext must be used within AppProvider");
  return context;
};

const App: React.FC = () => {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [isDarkMode, setIsDarkMode] = useState(false);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [deletedNotifications, setDeletedNotifications] = useState<Notification[]>([]);
  const [mutedNotificationTypes, setMutedNotificationTypes] = useState<string[]>([]);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [postToEdit, setPostToEdit] = useState<Post | undefined>(undefined);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [posts, setPosts] = useState<Post[]>([]);
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [scheduledMeetings, setScheduledMeetings] = useState<ScheduledMeeting[]>([]);
  const [lightboxImage, setLightboxImage] = useState<string | null>(null);
  const [blockedUsers, setBlockedUsers] = useState<string[]>([]);
  const [pendingFriendRequests, setPendingFriendRequests] = useState<string[]>([]);
  const [pendingCrushRequests, setPendingCrushRequests] = useState<string[]>([]);
  const [hasNewFriendRequests, setHasNewFriendRequests] = useState(false);
  const [hasNewCrushRequests, setHasNewCrushRequests] = useState(false);

  const navigate = useNavigate();
  const location = useLocation();

  // Auth & Profile Listener
  useEffect(() => {
    let unsubscribeProfile: (() => void) | undefined;

    const unsubscribeAuth = onAuthStateChanged(auth, async (user) => {
      if (user) {
        const userDocRef = doc(db, 'users', user.uid);
        
        // Initial check to ensure user doc exists
        const docSnap = await getDoc(userDocRef);
        if (!docSnap.exists()) {
          const newUser: User = {
            id: user.uid,
            name: user.displayName || 'Vibee Citizen',
            username: user.email?.split('@')[0] || `u_${user.uid.slice(0,5)}`,
            avatar: user.photoURL || `https://picsum.photos/seed/${user.uid}/400/400`,
            coverPhoto: 'https://picsum.photos/seed/vibee_cover/1200/400',
            bio: 'Synchronized with the Nexus ecosystem. 🚀',
            walletBalance: 0,
            friends: [],
            crushes: [],
            organizations: []
          };
          await setDoc(userDocRef, newUser);
          setCurrentUser(newUser);
        }

        // Setup real-time listener for profile changes
        unsubscribeProfile = onSnapshot(userDocRef, (snap) => {
          if (snap.exists()) {
            setCurrentUser(snap.data() as User);
          }
          setAuthLoading(false);
        });
      } else {
        if (unsubscribeProfile) unsubscribeProfile();
        // Clear everything on sign out
        setCurrentUser(null);
        setPosts([]);
        setNotifications([]);
        setAuthLoading(false);
      }
    });

    return () => {
      unsubscribeAuth();
      if (unsubscribeProfile) unsubscribeProfile();
    };
  }, []);

  // Real-time Feed Listener
  useEffect(() => {
    if (!currentUser) return;
    const q = query(collection(db, 'posts'), orderBy('timestamp', 'desc'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const fetchedPosts = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })) as Post[];
      setPosts(fetchedPosts);
    });
    return () => unsubscribe();
  }, [currentUser]);

  // Real-time Notifications Listener
  useEffect(() => {
    if (!currentUser) return;
    const q = query(collection(db, 'users', currentUser.id, 'notifications'), orderBy('timestamp', 'desc'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const fetchedNotifs = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })) as Notification[];
      setNotifications(fetchedNotifs);
    });
    return () => unsubscribe();
  }, [currentUser]);

  const addNotification = async (notif: Partial<Notification>) => {
    if (!currentUser) return;
    const newNotif = {
      userId: currentUser.id,
      type: notif.type || 'like',
      fromName: notif.fromName || 'System',
      message: notif.message || '',
      read: false,
      timestamp: Date.now(),
      targetId: notif.targetId || null,
      targetTab: notif.targetTab || null,
    };
    await addDoc(collection(db, 'users', currentUser.id, 'notifications'), newNotif);
  };

  const handleSignOut = async () => {
    if (window.confirm("Disconnect from the Vibee Nexus?")) {
      try {
        setAuthLoading(true);
        await firebaseSignOut(auth);
        navigate('/');
      } catch (error) {
        console.error("Sign out error", error);
        setAuthLoading(false);
      }
    }
  };

  const markAsRead = async (id: string, forceStatus?: boolean) => {
    if (!currentUser) return;
    const ref = doc(db, 'users', currentUser.id, 'notifications', id);
    await updateDoc(ref, { read: forceStatus !== undefined ? forceStatus : true });
  };

  const deleteNotification = async (id: string) => {
    if (!currentUser) return;
    const ref = doc(db, 'users', currentUser.id, 'notifications', id);
    await deleteDoc(ref);
  };

  const createPost = async (content: string, mediaItems?: MediaItem[], locationName?: string) => {
    if (!currentUser) return;
    const newPost = {
      authorId: currentUser.id,
      authorName: currentUser.name,
      authorAvatar: currentUser.avatar,
      content: locationName ? `${content}\n\n📍 ${locationName}` : content,
      mediaItems: mediaItems || [],
      likes: [],
      shares: 0,
      comments: [],
      timestamp: Date.now(),
      views: 0
    };
    await addDoc(collection(db, 'posts'), newPost);
  };

  const updatePost = async (postId: string, content: string, mediaItems?: MediaItem[], locationName?: string) => {
    const ref = doc(db, 'posts', postId);
    await updateDoc(ref, {
      content: locationName ? `${content}\n\n📍 ${locationName}` : content,
      mediaItems: mediaItems || []
    });
  };

  const deletePost = async (postId: string) => {
    if (confirm("Permanently remove this vibe from existence?")) {
      await deleteDoc(doc(db, 'posts', postId));
      addNotification({ type: 'like', message: 'Vibe deleted.' });
    }
  };

  const openCreateModal = (post?: Post) => {
    setPostToEdit(post);
    setIsCreateModalOpen(true);
  };

  const navItems = [
    { icon: Home, label: 'Feed', path: '/' },
    { icon: MessageCircle, label: 'Messages', path: '/messages' },
    { icon: Heart, label: 'Crush', path: '/crush' },
    { icon: Users, label: 'Friends', path: '/friends' },
    { icon: Building, label: 'Groups', path: '/organizations' },
    { icon: Wallet, label: 'Wallet', path: '/wallet' },
    { icon: Video, label: 'Committee', path: '/committee' },
  ];

  if (authLoading) return (
    <div className="h-screen flex flex-col items-center justify-center bg-gray-50 text-indigo-600">
      <div className="w-12 h-12 border-4 border-indigo-200 border-t-indigo-600 rounded-full animate-spin mb-4"></div>
      <p className="font-black uppercase tracking-[0.3em] text-xs">Synchronizing Nexus...</p>
    </div>
  );

  if (!currentUser) return <Login />;

  return (
    <AppContext.Provider value={{ 
      currentUser, 
      setCurrentUser: async (user: any) => {
        if (user && currentUser) {
          await setDoc(doc(db, 'users', currentUser.id), user);
        }
      }, 
      isDarkMode, 
      setIsDarkMode, 
      notifications, 
      deletedNotifications,
      addNotification,
      markAllAsRead: () => notifications.forEach(n => markAsRead(n.id, true)),
      markAsRead,
      deleteNotification,
      restoreNotification: () => {},
      permanentlyDeleteNotification: deleteNotification,
      wipeAllNotifications: () => notifications.forEach(n => deleteNotification(n.id)),
      emptyTrash: () => {},
      mutedNotificationTypes,
      toggleMuteType: (type) => setMutedNotificationTypes(prev => prev.includes(type) ? prev.filter(t => t !== type) : [...prev, type]),
      clearMutedTypes: () => setMutedNotificationTypes([]),
      markNotificationsAsReadByType: (types) => notifications.filter(n => types.includes(n.type)).forEach(n => markAsRead(n.id, true)),
      openCreateModal,
      openSearch: () => setIsSearchOpen(true),
      posts,
      setPosts,
      organizations,
      setOrganizations,
      scheduledMeetings,
      setScheduledMeetings,
      createPost,
      updatePost,
      deletePost,
      openLightbox: (url: string) => setLightboxImage(url),
      signOut: handleSignOut,
      pendingFriendRequests,
      setPendingFriendRequests,
      pendingCrushRequests,
      setPendingCrushRequests,
      hasNewFriendRequests,
      setHasNewFriendRequests,
      hasNewCrushRequests,
      setHasNewCrushRequests,
      blockedUsers,
      blockUser: (userId: string) => setBlockedUsers(prev => prev.includes(userId) ? prev : [...prev, userId]),
      unblockUser: (userId: string) => setBlockedUsers(prev => prev.filter(id => id !== userId))
    }}>
      <div className={`${isDarkMode ? 'dark bg-gray-900' : 'bg-gray-50'} min-h-screen transition-colors duration-200 pb-20 md:pb-0 md:pt-16`}>
        <nav className={`fixed top-0 left-0 right-0 z-50 h-16 border-b px-4 flex items-center justify-between hidden md:flex ${isDarkMode ? 'bg-gray-900 border-gray-800 text-white' : 'bg-white border-gray-200 shadow-sm'}`}>
          <div className="flex items-center gap-2 cursor-pointer" onClick={() => navigate('/')}>
            <div className="w-10 h-10 bg-indigo-600 rounded-xl flex items-center justify-center text-white font-bold text-xl shadow-lg shadow-indigo-600/20">V</div>
            <span className="text-2xl font-black tracking-tighter">VIBEE</span>
          </div>
          <div className="flex-1 max-w-3xl mx-8 flex gap-2 lg:gap-4 justify-center">
            {navItems.map(item => (
              <button key={item.path} onClick={() => navigate(item.path)} className={`text-sm font-bold transition-all px-3 py-1.5 rounded-xl flex items-center gap-2 relative ${location.pathname === item.path ? 'text-indigo-600 bg-indigo-50 dark:bg-indigo-900/20' : 'text-gray-400 hover:text-indigo-600 hover:bg-gray-50 dark:hover:bg-gray-800'}`}>
                {item.label}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-4">
            <button onClick={() => openCreateModal()} className="bg-indigo-600 text-white p-2 rounded-xl hover:bg-indigo-700 transition-all flex items-center gap-2 px-4 font-bold text-sm shadow-lg shadow-indigo-600/20"><PlusSquare className="w-5 h-5" /> Vibe</button>
            <button onClick={() => setIsDarkMode(!isDarkMode)} className={`p-2 rounded-full transition-colors ${isDarkMode ? 'hover:bg-gray-800' : 'hover:bg-gray-100'}`}>{isDarkMode ? <Sun className="w-6 h-6" /> : <Moon className="w-6 h-6" />}</button>
            <div className="relative cursor-pointer group" onClick={() => navigate('/notifications')}>
              <Bell className="w-6 h-6 text-gray-400 group-hover:text-indigo-600 transition-colors" />
              {notifications.filter(n => !n.read).length > 0 && <span className="absolute -top-1 -right-1 bg-red-500 text-white text-[10px] w-4 h-4 rounded-full flex items-center justify-center font-black border-2 border-white dark:border-gray-900">{notifications.filter(n => !n.read).length}</span>}
            </div>
            <button onClick={handleSignOut} className="p-2 text-gray-400 hover:text-red-500 transition-colors" title="Sign Out"><LogOut className="w-6 h-6" /></button>
            <div className="w-10 h-10 rounded-xl overflow-hidden border-2 border-indigo-500 shadow-sm cursor-pointer hover:scale-105 transition-transform" onClick={() => navigate('/profile')}><img src={currentUser.avatar} alt="Profile" className="w-full h-full object-cover" /></div>
          </div>
        </nav>

        <div className={`md:hidden flex items-center justify-between px-4 py-3 border-b sticky top-0 z-50 ${isDarkMode ? 'bg-gray-900 border-gray-800 text-white' : 'bg-white border-gray-200 shadow-sm'}`}>
           <div className="flex items-center gap-2" onClick={() => navigate('/')}><div className="w-8 h-8 bg-indigo-600 rounded-lg flex items-center justify-center text-white font-bold text-lg shadow-md">V</div><span className="text-xl font-black tracking-tighter">VIBEE</span></div>
          <div className="flex items-center gap-3">
            <button onClick={() => openCreateModal()}><PlusSquare className="w-6 h-6" /></button>
            <button onClick={() => navigate('/notifications')} className="relative"><Bell className="w-6 h-6" />{notifications.filter(n => !n.read).length > 0 && <span className="absolute -top-1 -right-1 bg-red-500 text-white text-[10px] w-4 h-4 rounded-full flex items-center justify-center font-black">{notifications.filter(n => !n.read).length}</span>}</button>
            <button onClick={handleSignOut} className="text-gray-400"><LogOut className="w-6 h-6" /></button>
          </div>
        </div>

        <main className="max-w-7xl mx-auto md:px-4 pt-4 md:pt-0 pb-10">
          <Routes>
            <Route path="/" element={<Feed />} />
            <Route path="/friends" element={<FriendsList />} />
            <Route path="/organizations" element={<Organizations />} />
            <Route path="/crush" element={<CrushSystem />} />
            <Route path="/messages" element={<Messages />} />
            <Route path="/wallet" element={<WalletDashboard />} />
            <Route path="/committee" element={<CommitteeRoom />} />
            <Route path="/profile" element={<Profile />} />
            <Route path="/notifications" element={<Notifications />} />
            <Route path="/settings" element={<Settings />} />
          </Routes>
        </main>

        <div className={`md:hidden fixed bottom-0 left-0 right-0 h-20 border-t flex items-center justify-around z-50 px-2 overflow-x-auto hide-scrollbar ${isDarkMode ? 'bg-gray-900 border-gray-800 text-white' : 'bg-white border-gray-200'}`}>
          {navItems.map((item) => (
            <button key={item.path} onClick={() => navigate(item.path)} className={`flex flex-col items-center gap-1 min-w-[56px] relative ${location.pathname === item.path ? 'text-indigo-600' : 'text-gray-400'}`}><item.icon className="w-6 h-6" /><span className="text-[10px] font-medium whitespace-nowrap">{item.label}</span></button>
          ))}
          <button onClick={() => navigate('/profile')} className={`flex flex-col items-center gap-1 min-w-[56px] ${location.pathname === '/profile' ? 'text-indigo-600' : 'text-gray-400'}`}><UserIcon className="w-6 h-6" /><span className="text-[10px] font-medium whitespace-nowrap">Profile</span></button>
        </div>

        {isCreateModalOpen && <CreatePostModal onClose={() => { setIsCreateModalOpen(false); setPostToEdit(undefined); }} editPost={postToEdit} />}
        {isSearchOpen && <SearchOverlay onClose={() => setIsSearchOpen(false)} />}

        {lightboxImage && (
          <div className="fixed inset-0 z-[1000] bg-black/95 backdrop-blur-xl flex flex-col items-center justify-center p-4 animate-in fade-in duration-300">
            <div className="absolute top-6 right-6 flex gap-4"><button onClick={() => setLightboxImage(null)} className="p-3 bg-white/10 hover:bg-white/20 rounded-full text-white transition-all"><X className="w-6 h-6" /></button></div>
            <div className="relative group max-w-full max-h-full"><img src={lightboxImage} className="max-w-full max-h-[85vh] object-contain rounded-2xl shadow-2xl animate-in zoom-in duration-500 select-none" onContextMenu={(e) => e.preventDefault()} onClick={(e) => e.stopPropagation()}/><div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex items-center gap-2 bg-black/40 backdrop-blur-md px-4 py-2 rounded-full text-[10px] font-black uppercase tracking-widest text-white/60"><Maximize2 className="w-3 h-3" /> Full View</div></div>
            <div className="absolute inset-0 -z-10" onClick={() => setLightboxImage(null)}></div>
          </div>
        )}
      </div>
    </AppContext.Provider>
  );
};

export default App;
