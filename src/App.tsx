import React, { useEffect, useState } from 'react';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  setDoc,
  updateDoc,
  where,
  addDoc
} from 'firebase/firestore';
import {
  Crown,
  MessageSquarePlus,
  Search,
  Settings,
  Shield,
  Users,
  Megaphone,
  MessageCircle,
  X
} from 'lucide-react';
import { auth, db } from './firebase';
import { Lang, TRANSLATIONS } from './i18n';
import { ChatRoom, UserProfile } from './types';
import { AuthScreen } from './components/AuthScreen';
import { ChatRoomView } from './components/ChatRoomView';
import { PremiumModal } from './components/PremiumModal';
import { AdminPanel } from './components/AdminPanel';
import { SettingsView } from './components/SettingsView';
import { Avatar, DisplayName } from './components/Badges';

export default function App() {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loadingAuth, setLoadingAuth] = useState(true);
  const [lang, setLang] = useState<Lang>('en');
  const [tab, setTab] = useState<'direct' | 'group' | 'channel'>('direct');
  const [rooms, setRooms] = useState<ChatRoom[]>([]);
  const [allUsers, setAllUsers] = useState<Record<string, UserProfile>>({});
  const [search, setSearch] = useState('');
  const [activeRoom, setActiveRoom] = useState<ChatRoom | null>(null);
  const [showPremium, setShowPremium] = useState(false);
  const [showAdmin, setShowAdmin] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showCreate, setShowCreate] = useState(false);
  const [newType, setNewType] = useState<'group' | 'channel'>('group');
  const [newName, setNewName] = useState('');
  const [newUsername, setNewUsername] = useState('');

  const t = TRANSLATIONS[lang];

  // Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      if (!fbUser) {
        setUser(null);
        setLoadingAuth(false);
        return;
      }
      const snap = await getDoc(doc(db, 'users', fbUser.uid));
      if (snap.exists()) {
        const data = snap.data() as UserProfile;
        if (!data.twoFactorEnabled) {
          setUser(data);
        }
      }
      setLoadingAuth(false);
    });
    return () => unsub();
  }, []);

  // Presence heartbeat
  useEffect(() => {
    if (!user) return;
    const ref = doc(db, 'users', user.uid);
    updateDoc(ref, { online: true, lastSeen: Date.now() }).catch(() => {});
    const onVis = () => {
      updateDoc(ref, { online: !document.hidden, lastSeen: Date.now() }).catch(() => {});
    };
    document.addEventListener('visibilitychange', onVis);
    return () => {
      document.removeEventListener('visibilitychange', onVis);
      updateDoc(ref, { online: false, lastSeen: Date.now() }).catch(() => {});
    };
  }, [user?.uid]);

  // Listen to rooms & users
  useEffect(() => {
    if (!user) return;
    const unsubUsers = onSnapshot(collection(db, 'users'), (snap) => {
      const map: Record<string, UserProfile> = {};
      snap.docs.forEach((d) => {
        map[d.id] = d.data() as UserProfile;
      });
      setAllUsers(map);
      if (map[user.uid]) setUser(map[user.uid]);
    });
    const unsubChats = onSnapshot(collection(db, 'chats'), (snap) => {
      const list = snap.docs
        .map((d) => ({ id: d.id, ...(d.data() as any) }) as ChatRoom)
        .filter(
          (r) =>
            r.type === 'channel' ||
            (r.members || []).includes(user.uid) ||
            r.ownerId === user.uid
        )
        .sort((a, b) => (b.lastMessageTime || b.createdAt) - (a.lastMessageTime || a.createdAt));
      setRooms(list);
    });
    return () => {
      unsubUsers();
      unsubChats();
    };
  }, [user?.uid]);

  const startDirectChat = async (peer: UserProfile) => {
    if (!user || peer.uid === user.uid) return;
    const roomId = [user.uid, peer.uid].sort().join('_');
    const ref = doc(db, 'chats', roomId);
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      const room: ChatRoom = {
        id: roomId,
        type: 'direct',
        name: peer.name,
        ownerId: user.uid,
        admins: [user.uid, peer.uid],
        members: [user.uid, peer.uid],
        lastMessage: '',
        lastMessageTime: Date.now(),
        createdAt: Date.now()
      };
      await setDoc(ref, room);
      setActiveRoom(room);
    } else {
      setActiveRoom({ id: snap.id, ...(snap.data() as any) } as ChatRoom);
    }
    setSearch('');
  };

  const createGroupOrChannel = async () => {
    if (!user || !newName.trim()) return;
    const cleanUser = newUsername.replace(/^@/, '').trim().toLowerCase();
    const docRef = await addDoc(collection(db, 'chats'), {
      type: newType,
      name: newName.trim(),
      username: cleanUser || undefined,
      ownerId: user.uid,
      admins: [user.uid],
      members: [user.uid],
      isVerified: false,
      lastMessage: `${newType === 'channel' ? 'Channel' : 'Group'} created`,
      lastMessageTime: Date.now(),
      createdAt: Date.now()
    });
    setShowCreate(false);
    setNewName('');
    setNewUsername('');
    setTab(newType);
    const snap = await getDoc(docRef);
    setActiveRoom({ id: snap.id, ...(snap.data() as any) } as ChatRoom);
  };

  if (loadingAuth) {
    return (
      <div className="h-screen w-full bg-[#09090F] flex flex-col items-center justify-center gap-3">
        <img src="/logo.jpg" alt="Linvogram" className="w-16 h-16 rounded-2xl shadow-lg" />
        <span className="text-sm text-[#A855F7] font-semibold">Linvogram</span>
      </div>
    );
  }

  if (!user) {
    return <AuthScreen t={t} onReady={(p) => setUser(p)} />;
  }

  if (activeRoom) {
    const peerId =
      activeRoom.type === 'direct'
        ? activeRoom.members.find((m) => m !== user.uid)
        : undefined;
    return (
      <ChatRoomView
        room={activeRoom}
        currentUser={user}
        peerUser={peerId ? allUsers[peerId] : null}
        t={t}
        onBack={() => setActiveRoom(null)}
      />
    );
  }

  const cleanSearch = search.replace(/^@/, '').trim().toLowerCase();
  const filteredRooms = rooms.filter((r) => {
    if (r.type !== tab) return false;
    if (!cleanSearch) return true;
    return (
      r.name.toLowerCase().includes(cleanSearch) ||
      (r.username || '').toLowerCase().includes(cleanSearch)
    );
  });

  const matchingUsers = cleanSearch
    ? Object.values(allUsers).filter(
        (u) =>
          u.uid !== user.uid &&
          (u.username.toLowerCase().includes(cleanSearch) ||
            u.name.toLowerCase().includes(cleanSearch))
      )
    : [];

  return (
    <div className="flex flex-col h-screen bg-[#09090F]">
      {/* Header */}
      <div className="px-4 py-3 bg-[#12121D] border-b border-[#26263E] flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2.5">
          <img
            src="/logo.jpg"
            alt="Linvogram"
            className="w-9 h-9 rounded-xl object-cover border border-[#7C3AED]/40"
          />
          <div>
            <h1 className="font-bold text-base tracking-tight leading-none">Linvogram</h1>
            <span className="text-[10px] text-[#A855F7]">@{user.username}</span>
          </div>
        </div>
        <div className="flex items-center gap-1">
          <button
            onClick={() => setShowPremium(true)}
            className="p-2 rounded-full bg-[#7C3AED]/20 text-[#C084FC]"
            title="Premium"
          >
            <Crown size={18} />
          </button>
          <button
            onClick={() => setShowAdmin(true)}
            className="p-2 rounded-full hover:bg-[#202034] text-[#38BDF8]"
            title="Admin Panel"
          >
            <Shield size={18} />
          </button>
          <button
            onClick={() => setShowSettings(true)}
            className="p-2 rounded-full hover:bg-[#202034] text-[#9494B0]"
            title="Settings"
          >
            <Settings size={18} />
          </button>
        </div>
      </div>

      {/* Search */}
      <div className="px-3 py-2.5 bg-[#09090F]">
        <div className="relative">
          <Search size={15} className="absolute left-3.5 top-3 text-[#9494B0]" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t.search}
            className="w-full bg-[#181827] border border-[#26263E] focus:border-[#7C3AED] rounded-full pl-9 pr-4 py-2 text-sm outline-none"
          />
        </div>
      </div>

      {/* Tabs */}
      <div className="grid grid-cols-3 border-b border-[#26263E] bg-[#12121D] text-xs font-semibold shrink-0">
        {([
          ['direct', t.chats, MessageCircle],
          ['group', t.groups, Users],
          ['channel', t.channels, Megaphone]
        ] as const).map(([key, label, Icon]) => (
          <button
            key={key}
            onClick={() => setTab(key)}
            className={`py-2.5 flex items-center justify-center gap-1.5 border-b-2 transition ${
              tab === key
                ? 'border-[#7C3AED] text-[#C084FC]'
                : 'border-transparent text-[#9494B0]'
            }`}
          >
            <Icon size={14} /> {label}
          </button>
        ))}
      </div>

      {/* List */}
      <div className="flex-1 overflow-y-auto divide-y divide-[#181827]">
        {matchingUsers.length > 0 && (
          <div className="p-2">
            <div className="text-[10px] text-[#A855F7] uppercase font-semibold px-2 pb-1">
              Users Found
            </div>
            {matchingUsers.map((u) => (
              <div
                key={u.uid}
                onClick={() => startDirectChat(u)}
                className="flex items-center gap-3 px-2 py-2.5 rounded-2xl hover:bg-[#181827] cursor-pointer"
              >
                <Avatar name={u.name} isPremium={u.isPremium} online={u.online} size="md" />
                <div className="min-w-0 flex-1">
                  <DisplayName
                    name={u.name}
                    isPremium={u.isPremium}
                    isVerified={u.isVerified}
                    className="text-sm"
                  />
                  <div className="text-xs text-[#9494B0]">@{u.username}</div>
                </div>
              </div>
            ))}
          </div>
        )}

        {filteredRooms.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-64 text-center px-6 text-[#9494B0]">
            <img src="/logo.jpg" alt="" className="w-14 h-14 rounded-2xl opacity-30 mb-3" />
            <p className="text-sm">No {tab}s yet.</p>
            <p className="text-xs mt-1">
              {tab === 'direct'
                ? 'Search @username above to start chatting!'
                : 'Tap the + button below to create one.'}
            </p>
          </div>
        ) : (
          filteredRooms.map((r) => {
            const peerId =
              r.type === 'direct' ? r.members.find((m) => m !== user.uid) : undefined;
            const peer = peerId ? allUsers[peerId] : null;
            const title = r.type === 'direct' && peer ? peer.name : r.name;
            return (
              <div
                key={r.id}
                onClick={() => setActiveRoom(r)}
                className="flex items-center gap-3 px-4 py-3 hover:bg-[#12121D] cursor-pointer"
              >
                <Avatar
                  name={title}
                  isPremium={peer?.isPremium}
                  online={peer?.online}
                  size="md"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <DisplayName
                      name={title}
                      isPremium={peer?.isPremium}
                      isVerified={r.type === 'direct' ? peer?.isVerified : r.isVerified}
                      className="text-sm"
                    />
                    <span className="text-[10px] text-[#9494B0] shrink-0">
                      {r.lastMessageTime
                        ? new Date(r.lastMessageTime).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit'
                          })
                        : ''}
                    </span>
                  </div>
                  <p className="text-xs text-[#9494B0] truncate mt-0.5">
                    {r.lastMessage || (r.username ? `@${r.username}` : 'Tap to open')}
                  </p>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Floating Create Button */}
      <button
        onClick={() => setShowCreate(true)}
        className="fixed bottom-5 right-5 w-14 h-14 rounded-2xl bg-gradient-to-tr from-[#7C3AED] to-[#A855F7] text-white shadow-xl shadow-[#7C3AED]/40 flex items-center justify-center"
      >
        <MessageSquarePlus size={24} />
      </button>

      {/* Create Group / Channel Modal */}
      {showCreate && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-end sm:items-center justify-center">
          <div className="w-full max-w-sm bg-[#12121D] border border-[#26263E] rounded-t-3xl sm:rounded-3xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-base">Create New</h3>
              <button onClick={() => setShowCreate(false)}>
                <X size={18} />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => setNewType('group')}
                className={`py-2 rounded-xl text-xs font-semibold ${
                  newType === 'group' ? 'bg-[#7C3AED] text-white' : 'bg-[#181827]'
                }`}
              >
                Group
              </button>
              <button
                onClick={() => setNewType('channel')}
                className={`py-2 rounded-xl text-xs font-semibold ${
                  newType === 'channel' ? 'bg-[#7C3AED] text-white' : 'bg-[#181827]'
                }`}
              >
                Channel
              </button>
            </div>
            <input
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder={`${newType === 'channel' ? 'Channel' : 'Group'} name`}
              className="w-full bg-[#181827] border border-[#26263E] rounded-xl px-3 py-2.5 text-sm outline-none"
            />
            <input
              value={newUsername}
              onChange={(e) => setNewUsername(e.target.value)}
              placeholder="@public_username (optional)"
              className="w-full bg-[#181827] border border-[#26263E] rounded-xl px-3 py-2.5 text-sm outline-none"
            />
            <button
              onClick={createGroupOrChannel}
              className="w-full bg-gradient-to-r from-[#7C3AED] to-[#9333EA] text-white font-semibold py-2.5 rounded-xl text-sm"
            >
              Create {newType === 'channel' ? 'Channel' : 'Group'}
            </button>
          </div>
        </div>
      )}

      {showPremium && <PremiumModal user={user} onClose={() => setShowPremium(false)} />}
      {showAdmin && <AdminPanel onClose={() => setShowAdmin(false)} />}
      {showSettings && (
        <SettingsView
          user={user}
          lang={lang}
          t={t}
          onLangChange={setLang}
          onUserUpdated={setUser}
          onLogout={async () => {
            await signOut(auth);
            setUser(null);
            setShowSettings(false);
          }}
          onClose={() => setShowSettings(false)}
        />
      )}
    </div>
  );
}
