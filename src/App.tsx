import React, { useEffect, useState } from 'react';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  onSnapshot,
  setDoc,
  updateDoc,
  addDoc
} from 'firebase/firestore';
import {
  Crown,
  Search,
  Settings,
  Shield,
  Users,
  MessageCircle,
  X,
  Lock,
  MoreVertical,
  Camera,
  QrCode,
  UserPlus,
  Phone,
  Palette,
  Bell,
  Globe,
  Store,
  LogOut,
  Edit3,
  Copy,
  Check,
  Pin,
  Bookmark,
  ChevronRight,
  SlidersHorizontal,
  Archive,
  BadgeCheck,
  Sparkles,
  User as UserIcon,
  MessageSquarePlus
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

type BottomTab = 'chats' | 'contacts' | 'settings' | 'profile';
type FolderTab = 'all' | 'direct' | 'group' | 'channel';

export default function App() {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loadingAuth, setLoadingAuth] = useState(true);
  const [lang, setLang] = useState<Lang>('en');
  const [bottomTab, setBottomTab] = useState<BottomTab>('chats');
  const [folderTab, setFolderTab] = useState<FolderTab>('all');
  const [rooms, setRooms] = useState<ChatRoom[]>([]);
  const [allUsers, setAllUsers] = useState<Record<string, UserProfile>>({});
  const [search, setSearch] = useState('');
  const [activeRoom, setActiveRoom] = useState<ChatRoom | null>(null);
  const [showPremium, setShowPremium] = useState(false);
  const [showAdmin, setShowAdmin] = useState(false);
  const [showEditSettings, setShowEditSettings] = useState(false);
  const [showCreate, setShowCreate] = useState(false);
  const [showMenu, setShowMenu] = useState(false);
  const [newType, setNewType] = useState<'group' | 'channel'>('group');
  const [newName, setNewName] = useState('');
  const [newUsername, setNewUsername] = useState('');
  const [profileSubTab, setProfileSubTab] = useState<'posts' | 'archived'>('posts');
  const [copiedLink, setCopiedLink] = useState(false);

  const t = TRANSLATIONS[lang];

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
        if (!data.twoFactorEnabled) setUser(data);
      }
      setLoadingAuth(false);
    });
    return () => unsub();
  }, []);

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

  const openSavedMessages = async () => {
    if (!user) return;
    const roomId = `saved_${user.uid}`;
    const ref = doc(db, 'chats', roomId);
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      const room: ChatRoom = {
        id: roomId,
        type: 'direct',
        name: 'Saved Messages',
        ownerId: user.uid,
        admins: [user.uid],
        members: [user.uid],
        lastMessage: 'Save notes, links & files here',
        lastMessageTime: Date.now(),
        createdAt: Date.now()
      };
      await setDoc(ref, room);
      setActiveRoom(room);
    } else {
      setActiveRoom({ id: snap.id, ...(snap.data() as any) } as ChatRoom);
    }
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
    const snap = await getDoc(docRef);
    setActiveRoom({ id: snap.id, ...(snap.data() as any) } as ChatRoom);
  };

  const copyInviteLink = () => {
    if (!user) return;
    navigator.clipboard?.writeText(`https://linvogram.app/@${user.username}`);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 1800);
  };

  const formatLastSeen = (peer: UserProfile) => {
    if (peer.online) return 'online';
    const canSee = user?.isPremium || (!peer.hideLastSeen && !user?.hideLastSeen);
    if (!canSee) return 'last seen recently';
    const d = new Date(peer.lastSeen || Date.now());
    return `last seen at ${d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
  };

  if (loadingAuth) {
    return (
      <div className="h-screen w-full bg-black flex flex-col items-center justify-center gap-3">
        <img src="/logo.jpg" alt="Linvogram" className="w-20 h-20 rounded-full object-cover" />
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
    if (folderTab !== 'all' && r.type !== folderTab) return false;
    if (!cleanSearch) return true;
    return (
      r.name.toLowerCase().includes(cleanSearch) ||
      (r.username || '').toLowerCase().includes(cleanSearch)
    );
  });

  const contactsList = Object.values(allUsers)
    .filter((u) => u.uid !== user.uid)
    .filter((u) =>
      cleanSearch
        ? u.name.toLowerCase().includes(cleanSearch) ||
          u.username.toLowerCase().includes(cleanSearch)
        : true
    )
    .sort((a, b) => (b.online ? 1 : 0) - (a.online ? 1 : 0) || (b.lastSeen || 0) - (a.lastSeen || 0));

  const directCount = rooms.filter((r) => r.type === 'direct').length;
  const groupCount = rooms.filter((r) => r.type === 'group').length;
  const channelCount = rooms.filter((r) => r.type === 'channel').length;

  return (
    <div className="flex flex-col h-screen w-full bg-black text-[#F5F5FA] relative overflow-hidden">
      {/* ===================== CHATS TAB ===================== */}
      {bottomTab === 'chats' && (
        <>
          {/* Header */}
          <div className="px-4 pt-6 pb-2 flex items-center justify-between bg-black shrink-0">
            <div className="flex items-center gap-2.5">
              <img
                src="/logo.jpg"
                alt="Linvogram"
                className="w-8 h-8 rounded-full object-cover border border-[#7C3AED]/50"
              />
              <h1 className="text-[21px] font-bold tracking-tight text-white">Linvogram</h1>
            </div>
            <div className="flex items-center gap-1 relative">
              <button
                onClick={() => setShowEditSettings(true)}
                className="p-2 rounded-full hover:bg-white/10 text-white/90"
                title="2FA / Lock"
              >
                <Lock size={20} />
              </button>
              <button
                onClick={() => setShowMenu((v) => !v)}
                className="p-2 rounded-full hover:bg-white/10 text-white/90"
              >
                <MoreVertical size={20} />
              </button>
              {showMenu && (
                <div className="absolute right-0 top-11 w-48 bg-[#18181D] border border-white/10 rounded-2xl py-1.5 shadow-2xl z-40 text-sm">
                  <button
                    onClick={() => {
                      setNewType('group');
                      setShowCreate(true);
                      setShowMenu(false);
                    }}
                    className="w-full px-4 py-2.5 text-left hover:bg-white/5 flex items-center gap-2.5"
                  >
                    <Users size={16} className="text-[#A855F7]" /> New Group
                  </button>
                  <button
                    onClick={() => {
                      setNewType('channel');
                      setShowCreate(true);
                      setShowMenu(false);
                    }}
                    className="w-full px-4 py-2.5 text-left hover:bg-white/5 flex items-center gap-2.5"
                  >
                    <MessageCircle size={16} className="text-[#38BDF8]" /> New Channel
                  </button>
                  <button
                    onClick={() => {
                      setShowPremium(true);
                      setShowMenu(false);
                    }}
                    className="w-full px-4 py-2.5 text-left hover:bg-white/5 flex items-center gap-2.5"
                  >
                    <Crown size={16} className="text-[#C084FC]" /> Linvogram Premium
                  </button>
                  <button
                    onClick={() => {
                      setShowAdmin(true);
                      setShowMenu(false);
                    }}
                    className="w-full px-4 py-2.5 text-left hover:bg-white/5 flex items-center gap-2.5"
                  >
                    <Shield size={16} className="text-emerald-400" /> Admin Panel
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Search Pill */}
          <div className="px-3 pb-2.5 bg-black shrink-0">
            <div className="relative">
              <Search size={17} className="absolute left-3.5 top-2.5 text-[#8E8E98]" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search Chats"
                className="w-full bg-[#1A1A1F] text-white placeholder-[#8E8E98] rounded-full pl-10 pr-4 py-2 text-[15px] outline-none"
              />
            </div>
          </div>

          {/* Horizontal Folder Pills */}
          <div className="px-3 pb-2 flex items-center gap-2 overflow-x-auto bg-black shrink-0 border-b border-white/5">
            {([
              ['all', 'All Chats', rooms.length + 1],
              ['direct', 'Chats', directCount],
              ['group', 'Groups', groupCount],
              ['channel', 'Channels', channelCount]
            ] as const).map(([id, label, count]) => {
              const active = folderTab === id;
              return (
                <button
                  key={id}
                  onClick={() => setFolderTab(id)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[13px] font-semibold whitespace-nowrap transition ${
                    active
                      ? 'bg-[#7C3AED]/25 text-[#C084FC]'
                      : 'bg-[#141418] text-[#9A9AA6]'
                  }`}
                >
                  <span>{label}</span>
                  <span
                    className={`text-[11px] px-1.5 py-0.2 rounded-full ${
                      active ? 'bg-[#7C3AED] text-white' : 'bg-white/10 text-[#9A9AA6]'
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Chat List */}
          <div className="flex-1 overflow-y-auto pb-28 bg-black">
            {/* Search users found */}
            {cleanSearch && contactsList.length > 0 && (
              <div className="border-b border-white/5">
                <div className="px-4 py-1.5 text-[11px] text-[#A855F7] font-semibold uppercase">
                  Global Search
                </div>
                {contactsList.map((u) => (
                  <div
                    key={u.uid}
                    onClick={() => startDirectChat(u)}
                    className="flex items-center gap-3 px-4 py-2.5 hover:bg-white/5 cursor-pointer"
                  >
                    <Avatar name={u.name} isPremium={u.isPremium} online={u.online} size="md" />
                    <div className="min-w-0 flex-1 border-b border-white/5 pb-2">
                      <DisplayName
                        name={u.name}
                        isPremium={u.isPremium}
                        isVerified={u.isVerified}
                        className="text-[15px]"
                      />
                      <p className="text-[13px] text-[#8E8E98] truncate">@{u.username}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Pinned Official Linvogram Info Row */}
            {!cleanSearch && folderTab === 'all' && (
              <>
                <div
                  onClick={() => setShowPremium(true)}
                  className="flex items-center gap-3 px-3.5 py-2.5 hover:bg-white/5 cursor-pointer"
                >
                  <div className="w-12 h-12 rounded-full overflow-hidden border border-[#7C3AED]/40 shrink-0">
                    <img src="/logo.jpg" alt="Linvogram" className="w-full h-full object-cover" />
                  </div>
                  <div className="min-w-0 flex-1 border-b border-white/[0.06] pb-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-1 font-semibold text-[15px]">
                        Linvogram <BadgeCheck size={15} className="text-[#38BDF8]" />
                      </span>
                      <span className="flex items-center gap-1 text-[11px] text-[#8E8E98]">
                        <Pin size={12} /> Official
                      </span>
                    </div>
                    <p className="text-[13.5px] text-[#8E8E98] truncate mt-0.5">
                      Welcome! Tap to explore Linvogram Premium & features.
                    </p>
                  </div>
                </div>

                {/* Saved Messages */}
                <div
                  onClick={openSavedMessages}
                  className="flex items-center gap-3 px-3.5 py-2.5 hover:bg-white/5 cursor-pointer"
                >
                  <div className="w-12 h-12 rounded-full bg-gradient-to-tr from-[#7C3AED] to-[#A855F7] flex items-center justify-center shrink-0">
                    <Bookmark size={22} className="text-white fill-white/20" />
                  </div>
                  <div className="min-w-0 flex-1 border-b border-white/[0.06] pb-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-[15px]">Saved Messages</span>
                      <span className="text-[11px] text-[#8E8E98]">Pinned</span>
                    </div>
                    <p className="text-[13.5px] text-[#8E8E98] truncate mt-0.5">
                      Save notes, messages & links here
                    </p>
                  </div>
                </div>
              </>
            )}

            {/* Dynamic Firestore Chats */}
            {filteredRooms
              .filter((r) => r.id !== `saved_${user.uid}`)
              .map((r) => {
                const peerId =
                  r.type === 'direct' ? r.members.find((m) => m !== user.uid) : undefined;
                const peer = peerId ? allUsers[peerId] : null;
                const title = r.type === 'direct' && peer ? peer.name : r.name;
                return (
                  <div
                    key={r.id}
                    onClick={() => setActiveRoom(r)}
                    className="flex items-center gap-3 px-3.5 py-2.5 hover:bg-white/5 cursor-pointer"
                  >
                    <Avatar
                      name={title}
                      isPremium={peer?.isPremium}
                      online={peer?.online}
                      size="md"
                    />
                    <div className="min-w-0 flex-1 border-b border-white/[0.06] pb-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <DisplayName
                          name={title}
                          isPremium={peer?.isPremium}
                          isVerified={r.type === 'direct' ? peer?.isVerified : r.isVerified}
                          className="text-[15px]"
                        />
                        <span className="text-[11px] text-[#8E8E98] shrink-0">
                          {r.lastMessageTime
                            ? new Date(r.lastMessageTime).toLocaleTimeString([], {
                                hour: '2-digit',
                                minute: '2-digit'
                              })
                            : ''}
                        </span>
                      </div>
                      <p className="text-[13.5px] text-[#8E8E98] truncate mt-0.5">
                        {r.lastMessage || (r.username ? `@${r.username}` : 'Tap to chat')}
                      </p>
                    </div>
                  </div>
                );
              })}
          </div>

          {/* Floating Camera + New Chat Buttons */}
          <div className="fixed right-4 bottom-24 flex flex-col items-center gap-3 z-30">
            <button
              onClick={() => setShowCreate(true)}
              className="w-11 h-11 rounded-full bg-[#1E1E24] border border-white/10 text-white shadow-xl flex items-center justify-center"
            >
              <Camera size={20} />
            </button>
            <button
              onClick={() => setShowCreate(true)}
              className="w-14 h-14 rounded-full bg-gradient-to-tr from-[#7C3AED] to-[#A855F7] text-white shadow-2xl shadow-[#7C3AED]/40 flex items-center justify-center"
            >
              <MessageSquarePlus size={24} />
            </button>
          </div>
        </>
      )}

      {/* ===================== CONTACTS TAB ===================== */}
      {bottomTab === 'contacts' && (
        <div className="flex-1 overflow-y-auto pb-28 bg-black">
          <div className="px-4 pt-6 pb-3 flex items-center justify-between">
            <div className="w-9" />
            <h1 className="text-[19px] font-bold">Contacts</h1>
            <div className="flex items-center gap-1.5">
              <button className="p-2 rounded-full bg-[#1A1A1F]">
                <Search size={18} />
              </button>
              <button className="p-2 rounded-full bg-[#1A1A1F]">
                <SlidersHorizontal size={18} />
              </button>
            </div>
          </div>

          <div className="px-3 space-y-3">
            <div className="bg-[#141418] rounded-2xl divide-y divide-white/5 overflow-hidden">
              <button
                onClick={copyInviteLink}
                className="w-full flex items-center gap-3 px-4 py-3 text-left hover:bg-white/5"
              >
                <div className="w-8 h-8 rounded-full bg-sky-500 flex items-center justify-center">
                  <UserPlus size={16} className="text-white" />
                </div>
                <span className="text-[15px] font-medium">
                  {copiedLink ? 'Invite Link Copied!' : 'Invite Friends'}
                </span>
              </button>
              <button
                onClick={() => setBottomTab('chats')}
                className="w-full flex items-center gap-3 px-4 py-3 text-left hover:bg-white/5"
              >
                <div className="w-8 h-8 rounded-full bg-emerald-500 flex items-center justify-center">
                  <Phone size={16} className="text-white" />
                </div>
                <span className="text-[15px] font-medium">Recent calls</span>
              </button>
            </div>

            <div className="bg-[#141418] rounded-2xl overflow-hidden">
              <div className="px-4 pt-3 pb-1 text-[13px] font-semibold text-[#A855F7]">
                Sorted by last seen time
              </div>
              {contactsList.length === 0 ? (
                <div className="px-4 py-6 text-center text-xs text-[#8E8E98]">
                  No other users registered yet. Invite friends to start chatting!
                </div>
              ) : (
                contactsList.map((u) => (
                  <div
                    key={u.uid}
                    onClick={() => startDirectChat(u)}
                    className="flex items-center gap-3 px-4 py-2.5 hover:bg-white/5 cursor-pointer"
                  >
                    <Avatar name={u.name} isPremium={u.isPremium} online={u.online} size="sm" />
                    <div className="min-w-0 flex-1 border-b border-white/5 pb-2">
                      <DisplayName
                        name={u.name}
                        isPremium={u.isPremium}
                        isVerified={u.isVerified}
                        className="text-[14.5px]"
                      />
                      <div
                        className={`text-[12.5px] ${
                          u.online ? 'text-[#A855F7]' : 'text-[#8E8E98]'
                        }`}
                      >
                        {formatLastSeen(u)}
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          <button
            onClick={copyInviteLink}
            className="fixed right-4 bottom-24 w-14 h-14 rounded-full bg-gradient-to-tr from-[#7C3AED] to-[#A855F7] text-white shadow-2xl flex items-center justify-center z-30"
          >
            <UserPlus size={22} />
          </button>
        </div>
      )}

      {/* ===================== SETTINGS TAB ===================== */}
      {bottomTab === 'settings' && (
        <div className="flex-1 overflow-y-auto pb-28 bg-black">
          <div className="px-4 pt-6 pb-2 flex items-center justify-between">
            <button
              onClick={copyInviteLink}
              className="p-2 rounded-full bg-[#1A1A1F] text-white"
            >
              <QrCode size={18} />
            </button>
            <div className="flex items-center gap-1.5">
              <button className="p-2 rounded-full bg-[#1A1A1F]">
                <Search size={18} />
              </button>
              <button
                onClick={() => setShowEditSettings(true)}
                className="p-2 rounded-full bg-[#1A1A1F]"
              >
                <MoreVertical size={18} />
              </button>
            </div>
          </div>

          {/* Profile Header */}
          <div className="flex flex-col items-center text-center px-4 pb-4">
            <Avatar name={user.name} isPremium={user.isPremium} online size="lg" />
            <div className="mt-2.5">
              <DisplayName
                name={user.name}
                isPremium={user.isPremium}
                isVerified={user.isVerified}
                className="text-lg"
              />
            </div>
            <p className="text-xs text-[#8E8E98] mt-0.5">
              {user.email} • @{user.username}
            </p>
          </div>

          <div className="px-3 space-y-3">
            {/* Group 1: Main Settings */}
            <div className="bg-[#141418] rounded-2xl divide-y divide-white/5 overflow-hidden">
              {[
                { icon: UserIcon, bg: 'bg-sky-500', title: 'Account', sub: 'Email, Username, Bio', onClick: () => setShowEditSettings(true) },
                { icon: Palette, bg: 'bg-amber-500', title: 'Chat Settings', sub: 'Dark Theme, Animated Emojis', onClick: () => setShowEditSettings(true) },
                { icon: Lock, bg: 'bg-emerald-500', title: 'Privacy & Security', sub: 'Last Seen, Two-Step Verification', onClick: () => setShowEditSettings(true) },
                { icon: Bell, bg: 'bg-rose-500', title: 'Notifications', sub: 'Sounds, Messages, Badges', onClick: () => setShowEditSettings(true) },
                { icon: Globe, bg: 'bg-purple-500', title: 'Language', sub: lang.toUpperCase(), onClick: () => setShowEditSettings(true) }
              ].map((item) => (
                <button
                  key={item.title}
                  onClick={item.onClick}
                  className="w-full flex items-center gap-3.5 px-4 py-3 text-left hover:bg-white/5"
                >
                  <div className={`w-8 h-8 rounded-lg ${item.bg} flex items-center justify-center shrink-0`}>
                    <item.icon size={17} className="text-white" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-[15px] font-medium text-white">{item.title}</div>
                    <div className="text-[12px] text-[#8E8E98]">{item.sub}</div>
                  </div>
                  <ChevronRight size={16} className="text-[#8E8E98]" />
                </button>
              ))}
            </div>

            {/* Group 2: Premium, Business, Admin */}
            <div className="bg-[#141418] rounded-2xl divide-y divide-white/5 overflow-hidden">
              <button
                onClick={() => setShowPremium(true)}
                className="w-full flex items-center gap-3.5 px-4 py-3 text-left hover:bg-white/5"
              >
                <div className="w-8 h-8 rounded-lg bg-gradient-to-tr from-[#7C3AED] to-[#C084FC] flex items-center justify-center">
                  <Sparkles size={17} className="text-white" />
                </div>
                <span className="flex-1 text-[15px] font-medium">Linvogram Premium</span>
                <ChevronRight size={16} className="text-[#8E8E98]" />
              </button>
              <button
                onClick={() => setShowEditSettings(true)}
                className="w-full flex items-center gap-3.5 px-4 py-3 text-left hover:bg-white/5"
              >
                <div className="w-8 h-8 rounded-lg bg-pink-500 flex items-center justify-center">
                  <Store size={17} className="text-white" />
                </div>
                <span className="flex-1 text-[15px] font-medium">Linvogram Business</span>
                <ChevronRight size={16} className="text-[#8E8E98]" />
              </button>
              <button
                onClick={() => setShowAdmin(true)}
                className="w-full flex items-center gap-3.5 px-4 py-3 text-left hover:bg-white/5"
              >
                <div className="w-8 h-8 rounded-lg bg-blue-500 flex items-center justify-center">
                  <Shield size={17} className="text-white" />
                </div>
                <span className="flex-1 text-[15px] font-medium">Admin Panel & Blue Tick</span>
                <ChevronRight size={16} className="text-[#8E8E98]" />
              </button>
            </div>

            {/* Group 3: Log Out */}
            <div className="bg-[#141418] rounded-2xl overflow-hidden">
              <button
                onClick={async () => {
                  await signOut(auth);
                  setUser(null);
                }}
                className="w-full flex items-center gap-3.5 px-4 py-3 text-left hover:bg-white/5 text-red-400"
              >
                <LogOut size={18} />
                <span className="text-[15px] font-medium">Log Out</span>
              </button>
            </div>

            <div className="text-center text-[11px] text-[#666675] py-2">
              Linvogram for Android v1.0.0
            </div>
          </div>
        </div>
      )}

      {/* ===================== PROFILE TAB ===================== */}
      {bottomTab === 'profile' && (
        <div className="flex-1 overflow-y-auto pb-28 bg-black">
          <div className="px-4 pt-6 pb-2 flex items-center justify-between">
            <button onClick={copyInviteLink} className="p-2 rounded-full bg-[#1A1A1F]">
              <QrCode size={18} />
            </button>
            <button onClick={() => setShowEditSettings(true)} className="p-2 rounded-full bg-[#1A1A1F]">
              <MoreVertical size={18} />
            </button>
          </div>

          <div className="flex flex-col items-center text-center px-4">
            <div className="w-24 h-24 rounded-full p-[3px] bg-gradient-to-tr from-[#7C3AED] to-[#C084FC]">
              <div className="w-full h-full rounded-full bg-[#181827] flex items-center justify-center text-3xl font-bold">
                {(user.name || 'L').slice(0, 2).toUpperCase()}
              </div>
            </div>
            <div className="mt-3">
              <DisplayName
                name={user.name}
                isPremium={user.isPremium}
                isVerified={user.isVerified}
                className="text-xl"
              />
            </div>
            <span className="text-xs text-[#A855F7] mt-0.5">online</span>
          </div>

          {/* 3 Action Buttons */}
          <div className="grid grid-cols-3 gap-2.5 px-3 mt-4">
            <button
              onClick={() => setShowEditSettings(true)}
              className="bg-[#141418] rounded-2xl py-3 flex flex-col items-center gap-1 text-xs font-medium hover:bg-white/5"
            >
              <Camera size={19} /> Set Photo
            </button>
            <button
              onClick={() => setShowEditSettings(true)}
              className="bg-[#141418] rounded-2xl py-3 flex flex-col items-center gap-1 text-xs font-medium hover:bg-white/5"
            >
              <Edit3 size={19} /> Edit Info
            </button>
            <button
              onClick={() => setBottomTab('settings')}
              className="bg-[#141418] rounded-2xl py-3 flex flex-col items-center gap-1 text-xs font-medium hover:bg-white/5"
            >
              <Settings size={19} /> Settings
            </button>
          </div>

          {/* Profile Details Card */}
          <div className="px-3 mt-4">
            <div className="bg-[#141418] rounded-2xl divide-y divide-white/5 overflow-hidden px-4">
              <div className="py-3">
                <div className="text-[14.5px] font-medium">{user.email}</div>
                <div className="text-[11.5px] text-[#8E8E98]">Email</div>
              </div>
              <div className="py-3">
                <div className="text-[14.5px]">{user.bio || 'No bio set'}</div>
                <div className="text-[11.5px] text-[#8E8E98]">Bio</div>
              </div>
              <div
                onClick={copyInviteLink}
                className="py-3 flex items-center justify-between cursor-pointer"
              >
                <div>
                  <div className="text-[14.5px] text-[#C084FC]">@{user.username}</div>
                  <div className="text-[11.5px] text-[#8E8E98]">
                    linvogram.app/@{user.username}
                  </div>
                </div>
                {copiedLink ? (
                  <Check size={16} className="text-emerald-400" />
                ) : (
                  <Copy size={16} className="text-[#8E8E98]" />
                )}
              </div>
            </div>
          </div>

          {/* Segmented Posts Toggle */}
          <div className="flex justify-center mt-5">
            <div className="inline-flex bg-[#141418] rounded-full p-1">
              <button
                onClick={() => setProfileSubTab('posts')}
                className={`px-4 py-1.5 rounded-full text-xs font-semibold ${
                  profileSubTab === 'posts'
                    ? 'bg-[#7C3AED]/30 text-[#C084FC]'
                    : 'text-[#8E8E98]'
                }`}
              >
                Posts
              </button>
              <button
                onClick={() => setProfileSubTab('archived')}
                className={`px-4 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1 ${
                  profileSubTab === 'archived'
                    ? 'bg-[#7C3AED]/30 text-[#C084FC]'
                    : 'text-[#8E8E98]'
                }`}
              >
                <Archive size={12} /> Archived Posts
              </button>
            </div>
          </div>

          <div className="text-center px-8 mt-10">
            <p className="text-[16px] font-bold">No posts yet...</p>
            <p className="text-[12.5px] text-[#8E8E98] mt-1">
              Publish photos and videos to display on your profile page
            </p>
            <button
              onClick={() => setShowPremium(true)}
              className="mt-5 inline-flex items-center gap-2 bg-gradient-to-r from-[#7C3AED] to-[#A855F7] text-white font-semibold text-sm px-6 py-2.5 rounded-full shadow-lg"
            >
              <Camera size={16} /> Add a post
            </button>
          </div>
        </div>
      )}

      {/* ===================== FLOATING BOTTOM PILL NAV ===================== */}
      <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-40 w-[92%] max-w-sm">
        <div className="bg-[#18181D]/95 backdrop-blur-xl border border-white/10 rounded-full p-1.5 grid grid-cols-4 shadow-2xl">
          {([
            ['chats', 'Chats', MessageCircle],
            ['contacts', 'Contacts', UserIcon],
            ['settings', 'Settings', Settings],
            ['profile', 'Profile', null]
          ] as const).map(([key, label, Icon]) => {
            const active = bottomTab === key;
            return (
              <button
                key={key}
                onClick={() => setBottomTab(key)}
                className={`flex flex-col items-center justify-center py-1.5 rounded-full transition relative ${
                  active ? 'bg-[#7C3AED]/25 text-[#C084FC]' : 'text-[#9A9AA6]'
                }`}
              >
                {key === 'chats' && (
                  <span className="absolute top-0.5 right-3 min-w-[16px] h-[16px] px-1 rounded-full bg-[#7C3AED] text-white text-[9px] font-bold flex items-center justify-center">
                    {rooms.length + 1}
                  </span>
                )}
                {Icon ? (
                  <Icon size={20} strokeWidth={active ? 2.4 : 1.9} />
                ) : (
                  <div
                    className={`w-5 h-5 rounded-full bg-[#2A2A35] text-[10px] font-bold flex items-center justify-center ${
                      active ? 'ring-2 ring-[#A855F7]' : ''
                    }`}
                  >
                    {(user.name || 'L')[0].toUpperCase()}
                  </div>
                )}
                <span className="text-[10.5px] font-semibold mt-0.5">{label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Create Group / Channel Modal */}
      {showCreate && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-end sm:items-center justify-center">
          <div className="w-full max-w-sm bg-[#141418] border border-white/10 rounded-t-3xl sm:rounded-3xl p-5 space-y-3">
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
                  newType === 'group' ? 'bg-[#7C3AED] text-white' : 'bg-[#1F1F26]'
                }`}
              >
                Group
              </button>
              <button
                onClick={() => setNewType('channel')}
                className={`py-2 rounded-xl text-xs font-semibold ${
                  newType === 'channel' ? 'bg-[#7C3AED] text-white' : 'bg-[#1F1F26]'
                }`}
              >
                Channel
              </button>
            </div>
            <input
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder={`${newType === 'channel' ? 'Channel' : 'Group'} name`}
              className="w-full bg-[#1F1F26] border border-white/10 rounded-xl px-3 py-2.5 text-sm outline-none"
            />
            <input
              value={newUsername}
              onChange={(e) => setNewUsername(e.target.value)}
              placeholder="@public_username (optional)"
              className="w-full bg-[#1F1F26] border border-white/10 rounded-xl px-3 py-2.5 text-sm outline-none"
            />
            <button
              onClick={createGroupOrChannel}
              className="w-full bg-gradient-to-r from-[#7C3AED] to-[#A855F7] text-white font-semibold py-2.5 rounded-xl text-sm"
            >
              Create {newType === 'channel' ? 'Channel' : 'Group'}
            </button>
          </div>
        </div>
      )}

      {showPremium && <PremiumModal user={user} onClose={() => setShowPremium(false)} />}
      {showAdmin && <AdminPanel onClose={() => setShowAdmin(false)} />}
      {showEditSettings && (
        <SettingsView
          user={user}
          lang={lang}
          t={t}
          onLangChange={setLang}
          onUserUpdated={setUser}
          onLogout={async () => {
            await signOut(auth);
            setUser(null);
            setShowEditSettings(false);
          }}
          onClose={() => setShowEditSettings(false)}
        />
      )}
    </div>
  );
}