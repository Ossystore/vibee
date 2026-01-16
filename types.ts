
export interface User {
  id: string;
  name: string;
  username: string;
  avatar: string;
  coverPhoto: string;
  bio: string;
  walletBalance: number;
  friends: string[];
  crushes: string[]; // List of IDs the user has a crush on
  organizations: string[]; // IDs of organizations the user belongs to
  location?: string;
  website?: string;
}

export interface Organization {
  id: string;
  name: string;
  description: string;
  avatar: string;
  coverPhoto: string;
  members: string[]; // User IDs
  admins: string[]; // User IDs
  walletBalance: number;
  isPrivate: boolean;
  createdAt: number;
}

export interface ScheduledMeeting {
  id: string;
  roomId: string;
  title: string;
  description: string;
  startTime: number;
  duration: number; // in minutes
  hostId: string;
  organizationId?: string; // Optional if tied to an org
  participants: string[]; // User IDs
}

export interface MediaItem {
  url: string;
  type: 'image' | 'video';
}

export interface Post {
  id: string;
  authorId: string;
  authorName: string;
  authorAvatar: string;
  content: string;
  mediaItems?: MediaItem[];
  // Legacy fields for backward compatibility during transition
  mediaUrl?: string;
  mediaType?: 'image' | 'video';
  likes: string[]; // List of user IDs
  shares: number;
  comments: Comment[];
  timestamp: number;
  views: number;
}

export interface Comment {
  id: string;
  userId: string;
  userName: string;
  content: string;
  timestamp: number;
}

export interface Transaction {
  id: string;
  amount: number;
  type: 'reward' | 'withdrawal';
  reason: string;
  timestamp: number;
}

export interface CrushRequest {
  id: string;
  fromId: string;
  toId: string;
  isMutual: boolean;
  timestamp: number;
}

export interface Notification {
  id: string;
  userId: string;
  type: 'like' | 'comment' | 'crush_match' | 'friend_request' | 'meeting_invite';
  fromName: string;
  message: string;
  read: boolean;
  timestamp: number;
  targetId?: string;   // specific post ID, room ID, etc.
  targetTab?: string;  // specific tab name to activate
}
