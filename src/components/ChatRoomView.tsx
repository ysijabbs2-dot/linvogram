import React, { useEffect, useRef, useState } from 'react';
import {
  collection,
  addDoc,
  onSnapshot,
  orderBy,
  query,
  doc,
  updateDoc,
  deleteDoc,
  arrayUnion,
  getDoc,
  setDoc
} from 'firebase/firestore';
import {
  ArrowLeft,
  Send,
  Smile,
  Video,
  CheckCheck,
  Pin,
  MoreVertical,
  Reply,
  Trash2,
  Edit3,
  Crown,
  Shield,
  ArrowRightLeft,
  X
} from 'lucide-react';
import { db } from '../firebase';
import { ANIMATED_EMOJIS, ChatMessage, ChatRoom, UserProfile } from '../types';
import { Avatar, DisplayName } from './Badges';

interface Props {
  room: ChatRoom;
  currentUser: UserProfile;
  peerUser?: UserProfile | null;
  t: Record<string, string>;
  onBack: () => void;
}

export const ChatRoomView: React.FC<Props> = ({ room, currentUser, peerUser, t, onBack }) => {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [text, setText] = useState('');
  const [showEmoji, setShowEmoji] = useState(false);
  const [showInfo, setShowInfo] = useState(false);
  const [replyTo, setReplyTo] = useState<{ id: string; text: string; senderName: string } | null>(null);
  const [editingMsg, setEditingMsg] = useState<ChatMessage | null>(null);
  const [selectedMsg, setSelectedMsg] = useState<ChatMessage | null>(null);
  const [adminInput, setAdminInput] = useState('');
  const [roomState, setRoomState] = useState<ChatRoom>(room);
  const bottomRef = useRef<HTMLDivElement>(null);

  const isOwner = roomState.ownerId === currentUser.uid;
  const isAdmin = isOwner || (roomState.admins || []).includes(currentUser.uid);
  const canPost = roomState.type !== 'channel' || isAdmin;

  useEffect(() => {
    const unsubRoom = onSnapshot(doc(db, 'chats', room.id), (snap) => {
      if (snap.exists()) {
        setRoomState({ id: snap.id, ...(snap.data() as any) } as ChatRoom);
      }
    });
    const q = query(collection(db, 'chats', room.id, 'messages'), orderBy('createdAt', 'asc'));
    const unsubMsg = onSnapshot(q, (snap) => {
      setMessages(snap.docs.map((d) => ({ id: d.id, ...(d.data() as any) }) as ChatMessage));
      setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: 'smooth' }), 80);
    });
    return () => {
      unsubRoom();
      unsubMsg();
    };
  }, [room.id]);

  // Exact Telegram Premium Last Seen rule requested by client
  const getPresenceText = (): string => {
    if (roomState.type === 'channel') return `${roomState.members?.length || 1} subscribers`;
    if (roomState.type === 'group') return `${roomState.members?.length || 1} members`;
    if (!peerUser) return 'Linvogram';

    const peerTyping = roomState.typing?.[peerUser.uid];
    if (peerTyping) return t.typing;
    if (peerUser.online) return t.online;

    const canSeeLastSeen =
      currentUser.isPremium || (!peerUser.hideLastSeen && !currentUser.hideLastSeen);
    if (!canSeeLastSeen) {
      return currentUser.isPremium ? t.lastSeenHidden : t.premiumLockedSeen;
    }
    const diffMin = Math.floor((Date.now() - (peerUser.lastSeen || Date.now())) / 60000);
    if (diffMin < 1) return 'last seen just now';
    if (diffMin < 60) return `last seen ${diffMin}m ago`;
    const diffHr = Math.floor(diffMin / 60);
    if (diffHr < 24) return `last seen ${diffHr}h ago`;
    return `last seen ${new Date(peerUser.lastSeen).toLocaleDateString()}`;
  };

  const handleTyping = async (val: string) => {
    setText(val);
    try {
      await updateDoc(doc(db, 'chats', room.id), {
        [`typing.${currentUser.uid}`]: val.length > 0
      });
    } catch {
      // ignore
    }
  };

  const sendMessage = async (msgText: string, isAnimatedEmoji = false) => {
    const clean = msgText.trim();
    if (!clean || !canPost) return;

    if (editingMsg) {
      await updateDoc(doc(db, 'chats', room.id, 'messages', editingMsg.id), {
        text: clean,
        edited: true
      });
      setEditingMsg(null);
      setText('');
      return;
    }

    const payload: Omit<ChatMessage, 'id'> = {
      senderId: currentUser.uid,
      senderName: currentUser.name,
      senderPremium: currentUser.isPremium,
      senderVerified: currentUser.isVerified,
      text: clean,
      isAnimatedEmoji,
      replyTo: replyTo || null,
      reactions: {},
      views: 1,
      createdAt: Date.now()
    };
    await addDoc(collection(db, 'chats', room.id, 'messages'), payload);
    await updateDoc(doc(db, 'chats', room.id), {
      lastMessage: clean,
      lastMessageTime: Date.now(),
      [`typing.${currentUser.uid}`]: false
    });
    setText('');
    setReplyTo(null);
    setShowEmoji(false);

    // Trigger Business Auto-Message (Greeting / Away) on direct chats
    if (roomState.type === 'direct' && peerUser) {
      const peerSnap = await getDoc(doc(db, 'users', peerUser.uid));
      if (peerSnap.exists()) {
        const p = peerSnap.data() as UserProfile;
        if (messages.length === 0 && p.greetingEnabled && p.greetingText) {
          await addDoc(collection(db, 'chats', room.id, 'messages'), {
            senderId: p.uid,
            senderName: p.name,
            senderPremium: p.isPremium,
            senderVerified: p.isVerified,
            text: p.greetingText,
            createdAt: Date.now() + 300
          });
        } else if (!p.online && p.awayEnabled && p.awayText) {
          await addDoc(collection(db, 'chats', room.id, 'messages'), {
            senderId: p.uid,
            senderName: p.name,
            senderPremium: p.isPremium,
            senderVerified: p.isVerified,
            text: p.awayText,
            createdAt: Date.now() + 300
          });
        }
      }
    }
  };

  const handleReact = async (msg: ChatMessage, emoji: string) => {
    await updateDoc(doc(db, 'chats', room.id, 'messages', msg.id), {
      [`reactions.${emoji}`]: arrayUnion(currentUser.uid)
    });
    setSelectedMsg(null);
  };

  const handlePin = async (msg: ChatMessage) => {
    if (!isAdmin) return;
    await updateDoc(doc(db, 'chats', room.id), { pinnedMessage: msg.text });
    setSelectedMsg(null);
  };

  const handleDelete = async (msg: ChatMessage) => {
    if (msg.senderId !== currentUser.uid && !isAdmin) return;
    await deleteDoc(doc(db, 'chats', room.id, 'messages', msg.id));
    setSelectedMsg(null);
  };

  const handleAddAdmin = async () => {
    const uid = adminInput.trim();
    if (!uid || !isOwner) return;
    await updateDoc(doc(db, 'chats', room.id), {
      admins: arrayUnion(uid),
      members: arrayUnion(uid)
    });
    setAdminInput('');
  };

  const handleTransferOwner = async () => {
    const uid = adminInput.trim();
    if (!uid || !isOwner) return;
    await updateDoc(doc(db, 'chats', room.id), {
      ownerId: uid,
      admins: arrayUnion(uid)
    });
    setAdminInput('');
    setShowInfo(false);
  };

  const startCall = async () => {
    const callUrl = `https://meet.jit.si/Linvogram-${room.id}`;
    await sendMessage(`📹 Video/Group Call started! Join: ${callUrl}`);
    window.open(callUrl, '_blank');
  };

  const titleName = roomState.type === 'direct' && peerUser ? peerUser.name : roomState.name;
  const titlePremium = roomState.type === 'direct' && peerUser ? peerUser.isPremium : false;
  const titleVerified =
    roomState.type === 'direct' && peerUser ? peerUser.isVerified : roomState.isVerified;

  return (
    <div className="flex flex-col h-screen bg-[#09090F]">
      {/* Header */}
      <div className="flex items-center gap-2.5 px-3 py-2.5 bg-[#12121D] border-b border-[#26263E] shrink-0">
        <button onClick={onBack} className="p-2 rounded-full hover:bg-[#202034]">
          <ArrowLeft size={20} />
        </button>
        <div
          className="flex items-center gap-2.5 flex-1 min-w-0 cursor-pointer"
          onClick={() => setShowInfo(true)}
        >
          <Avatar
            name={titleName}
            url={roomState.type === 'direct' ? peerUser?.avatarUrl : undefined}
            isPremium={titlePremium}
            online={roomState.type === 'direct' ? peerUser?.online : false}
            size="sm"
          />
          <div className="min-w-0">
            <DisplayName
              name={titleName}
              isPremium={titlePremium}
              isVerified={titleVerified}
              className="text-sm"
            />
            <p className="text-[11px] text-[#A855F7] truncate">{getPresenceText()}</p>
          </div>
        </div>
        <button onClick={startCall} className="p-2 rounded-full hover:bg-[#202034] text-[#C084FC]">
          <Video size={20} />
        </button>
        <button onClick={() => setShowInfo(true)} className="p-2 rounded-full hover:bg-[#202034]">
          <MoreVertical size={19} />
        </button>
      </div>

      {/* Pinned bar */}
      {roomState.pinnedMessage && (
        <div className="px-3 py-2 bg-[#181827] border-b border-[#26263E] flex items-center gap-2 text-xs">
          <Pin size={13} className="text-[#A855F7] shrink-0" />
          <span className="truncate text-[#C084FC] flex-1">{roomState.pinnedMessage}</span>
        </div>
      )}

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-3 py-3 space-y-2 chat-pattern">
        {messages.map((msg) => {
          const mine = msg.senderId === currentUser.uid;
          return (
            <div key={msg.id} className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
              <div
                onClick={() => setSelectedMsg(msg)}
                className={`max-w-[82%] rounded-2xl px-3.5 py-2 shadow cursor-pointer ${
                  mine
                    ? 'bg-gradient-to-br from-[#7C3AED] to-[#6D28D9] text-white rounded-br-sm'
                    : 'bg-[#181827] border border-[#26263E] text-[#F5F5FA] rounded-bl-sm'
                }`}
              >
                {!mine && roomState.type !== 'direct' && (
                  <DisplayName
                    name={msg.senderName}
                    isPremium={msg.senderPremium}
                    isVerified={msg.senderVerified}
                    className="text-[11px] mb-0.5"
                  />
                )}
                {msg.replyTo && (
                  <div className="mb-1 pl-2 border-l-2 border-[#C084FC] text-[10px] opacity-80 truncate">
                    <b>{msg.replyTo.senderName}:</b> {msg.replyTo.text}
                  </div>
                )}
                <div
                  className={
                    msg.isAnimatedEmoji
                      ? 'text-4xl py-1 animate-emoji-pop inline-block'
                      : 'text-[14px] leading-snug break-words whitespace-pre-wrap'
                  }
                >
                  {msg.text}
                </div>
                <div className="flex items-center justify-end gap-1.5 mt-1 text-[10px] opacity-75">
                  {msg.edited && <span>edited</span>}
                  <span>
                    {new Date(msg.createdAt).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit'
                    })}
                  </span>
                  {mine && <CheckCheck size={13} />}
                </div>
                {msg.reactions && Object.keys(msg.reactions).length > 0 && (
                  <div className="flex flex-wrap gap-1 mt-1">
                    {Object.entries(msg.reactions).map(([emoji, users]) => (
                      <span
                        key={emoji}
                        className="text-[11px] px-1.5 py-0.5 rounded-full bg-black/30"
                      >
                        {emoji} {users.length}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>
          );
        })}
        <div ref={bottomRef} />
      </div>

      {/* Selected Message Action Bar */}
      {selectedMsg && (
        <div className="bg-[#181827] border-t border-[#26263E] px-3 py-2 flex items-center justify-between gap-2">
          <div className="flex gap-1.5">
            {['👍', '❤️', '🔥', '💜'].map((e) => (
              <button key={e} onClick={() => handleReact(selectedMsg, e)} className="text-lg px-1">
                {e}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2 text-[#C084FC]">
            <button
              onClick={() => {
                setReplyTo({
                  id: selectedMsg.id,
                  text: selectedMsg.text,
                  senderName: selectedMsg.senderName
                });
                setSelectedMsg(null);
              }}
              className="p-1.5"
            >
              <Reply size={16} />
            </button>
            {selectedMsg.senderId === currentUser.uid && (
              <button
                onClick={() => {
                  setEditingMsg(selectedMsg);
                  setText(selectedMsg.text);
                  setSelectedMsg(null);
                }}
                className="p-1.5"
              >
                <Edit3 size={16} />
              </button>
            )}
            {isAdmin && (
              <button onClick={() => handlePin(selectedMsg)} className="p-1.5">
                <Pin size={16} />
              </button>
            )}
            {(selectedMsg.senderId === currentUser.uid || isAdmin) && (
              <button onClick={() => handleDelete(selectedMsg)} className="p-1.5 text-red-400">
                <Trash2 size={16} />
              </button>
            )}
            <button onClick={() => setSelectedMsg(null)} className="p-1.5 text-[#9494B0]">
              <X size={16} />
            </button>
          </div>
        </div>
      )}

      {/* Animated Emoji Picker */}
      {showEmoji && (
        <div className="bg-[#12121D] border-t border-[#26263E] p-3 grid grid-cols-8 gap-2">
          {ANIMATED_EMOJIS.map((em) => (
            <button
              key={em}
              onClick={() => sendMessage(em, true)}
              className="text-2xl hover:scale-125 transition"
            >
              {em}
            </button>
          ))}
        </div>
      )}

      {/* Reply/Edit Banner */}
      {(replyTo || editingMsg) && (
        <div className="bg-[#181827] px-3 py-1.5 border-t border-[#26263E] flex items-center justify-between text-xs">
          <span className="truncate text-[#C084FC]">
            {editingMsg ? `Editing: ${editingMsg.text}` : `Reply to ${replyTo?.senderName}: ${replyTo?.text}`}
          </span>
          <button
            onClick={() => {
              setReplyTo(null);
              setEditingMsg(null);
            }}
          >
            <X size={14} />
          </button>
        </div>
      )}

      {/* Input */}
      {canPost ? (
        <div className="px-3 py-2.5 bg-[#12121D] border-t border-[#26263E] flex items-center gap-2 shrink-0">
          <button
            onClick={() => setShowEmoji((v) => !v)}
            className="p-2 rounded-full text-[#C084FC] hover:bg-[#202034]"
          >
            <Smile size={22} />
          </button>
          <input
            value={text}
            onChange={(e) => handleTyping(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && sendMessage(text)}
            placeholder={t.typeMessage}
            className="flex-1 bg-[#181827] border border-[#26263E] focus:border-[#7C3AED] rounded-full px-4 py-2.5 text-sm outline-none"
          />
          <button
            onClick={() => sendMessage(text)}
            className="w-10 h-10 rounded-full bg-gradient-to-tr from-[#7C3AED] to-[#A855F7] flex items-center justify-center text-white shrink-0"
          >
            <Send size={17} />
          </button>
        </div>
      ) : (
        <div className="px-3 py-3 bg-[#12121D] border-t border-[#26263E] text-center text-xs text-[#9494B0]">
          Only channel admins can post messages.
        </div>
      )}

      {/* Room Info & Ownership Transfer Sheet */}
      {showInfo && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-end sm:items-center justify-center">
          <div className="w-full max-w-md bg-[#12121D] border border-[#26263E] rounded-t-3xl sm:rounded-3xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-base">Info & Ownership</h3>
              <button onClick={() => setShowInfo(false)}>
                <X size={18} />
              </button>
            </div>
            <div className="text-xs text-[#9494B0] space-y-1">
              <div>
                <b>Name:</b> {titleName}
              </div>
              {roomState.username && (
                <div>
                  <b>Link:</b>{' '}
                  <span className="text-[#A855F7]">linvogram.app/@{roomState.username}</span>
                </div>
              )}
              <div>
                <b>Type:</b> {roomState.type}
              </div>
            </div>
            {roomState.type !== 'direct' && isOwner && (
              <div className="pt-2 border-t border-[#26263E] space-y-2">
                <div className="text-xs font-semibold flex items-center gap-1.5 text-[#C084FC]">
                  <Crown size={14} /> Channel / Group Admin Controls
                </div>
                <input
                  value={adminInput}
                  onChange={(e) => setAdminInput(e.target.value)}
                  placeholder="Enter user UID"
                  className="w-full bg-[#181827] border border-[#26263E] rounded-xl px-3 py-2 text-xs outline-none"
                />
                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={handleAddAdmin}
                    className="flex items-center justify-center gap-1 bg-[#7C3AED]/20 border border-[#7C3AED]/40 text-[#C084FC] py-2 rounded-xl text-xs"
                  >
                    <Shield size={13} /> Add Admin
                  </button>
                  <button
                    onClick={handleTransferOwner}
                    className="flex items-center justify-center gap-1 bg-amber-500/20 border border-amber-500/40 text-amber-300 py-2 rounded-xl text-xs"
                  >
                    <ArrowRightLeft size={13} /> Transfer Owner
                  </button>
                </div>
              </div>
            )}
            <button
              onClick={async () => {
                await setDoc(
                  doc(db, 'chats', room.id),
                  { members: arrayUnion(currentUser.uid) },
                  { merge: true }
                );
                setShowInfo(false);
              }}
              className="w-full py-2.5 bg-[#181827] border border-[#26263E] rounded-xl text-xs"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
