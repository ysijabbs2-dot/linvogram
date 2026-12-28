export interface UserProfile {
  uid: string;
  email: string;
  name: string;
  username: string;
  bio: string;
  avatarUrl?: string;
  isPremium: boolean;
  premiumExpiry?: number | null;
  isVerified: boolean;
  isAdmin?: boolean;
  isBanned?: boolean;
  hideLastSeen: boolean;
  online: boolean;
  lastSeen: number;
  twoFactorEnabled?: boolean;
  twoFactorPin?: string;
  greetingEnabled?: boolean;
  greetingText?: string;
  awayEnabled?: boolean;
  awayText?: string;
  quickReplies?: { trigger: string; reply: string }[];
  createdAt: number;
}

export interface ChatRoom {
  id: string;
  type: 'direct' | 'group' | 'channel';
  name: string;
  username?: string;
  description?: string;
  ownerId: string;
  admins: string[];
  members: string[];
  isVerified?: boolean;
  lastMessage?: string;
  lastMessageTime?: number;
  pinnedMessage?: string;
  typing?: Record<string, boolean>;
  createdAt: number;
}

export interface ChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  senderPremium?: boolean;
  senderVerified?: boolean;
  text: string;
  isAnimatedEmoji?: boolean;
  replyTo?: { id: string; text: string; senderName: string } | null;
  edited?: boolean;
  deleted?: boolean;
  reactions?: Record<string, string[]>;
  views?: number;
  createdAt: number;
}

export interface SubscriptionPlan {
  id: string;
  name: string;
  durationDays: number;
  priceInr: number;
  badgeText?: string;
  active: boolean;
}

export interface PaymentRecord {
  id: string;
  userId: string;
  userEmail: string;
  planId: string;
  planName: string;
  amount: number;
  utr: string;
  status: 'pending' | 'paid' | 'failed';
  createdAt: number;
  expiryDate?: number;
}

export const ANIMATED_EMOJIS = [
  '🔥', '💎', '👑', '⚡', '💜', '🚀', '✨', '🎯',
  '😎', '🥳', '❤️‍🔥', '💯', '🦋', '🌟', '🎉', '🤝'
];
