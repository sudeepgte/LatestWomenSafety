export type CreatorAuthor = {
  id: string;
  displayName: string;
  username: string;
  avatarUrl: string | null;
  isPrivate?: boolean;
};

export type CreatorMedia = {
  id: string;
  fileId: string;
  url: string;
  mediaType: "IMAGE" | "VIDEO" | string;
  thumbnailUrl?: string | null;
  durationSeconds?: number | null;
};

export type CreatorPost = {
  id: string;
  kind: "TEXT" | "IMAGE" | "MULTI_IMAGE" | "VIDEO" | "REEL" | "GROUP_POST" | string;
  caption: string;
  category: string;
  hashtags: string[];
  mentions?: string[];
  audience: "COMMUNITY" | "FOLLOWERS" | "ONLY_ME" | "GROUP" | string;
  status: string;
  commentsDisabled: boolean;
  likeCount: number;
  commentCount: number;
  shareCount: number;
  saveCount: number;
  viewCount?: number;
  createdAt: string;
  updatedAt?: string;
  moderationNote?: string | null;
  group?: { id: string; name: string; slug: string } | null;
  author: CreatorAuthor;
  media: CreatorMedia[];
  viewerState: {
    isOwner: boolean;
    isLiked: boolean;
    isSaved: boolean;
    savedCollectionId?: string | null;
    isFollowingAuthor: boolean;
  };
};

export type StorySticker = {
  id: string;
  type: "MENTION" | "HASHTAG" | "EMOJI";
  label: string;
  value: string;
  userId?: string | null;
  x: number;
  y: number;
};

export type StoryStyleMetadata = {
  fontStyle?: "classic" | "modern" | "bold" | "elegant";
  textAlign?: "left" | "center" | "right";
  fontSize?: number;
  textColor?: "#FFFFFF" | "#0F172A" | "#FFE4E6" | "#FEF3C7";
  highlight?: "none" | "translucent" | "solid-rose";
  mediaFit?: "cover" | "contain";
  mediaScale?: number;
  mediaOffsetX?: number;
  mediaOffsetY?: number;
  stickers?: StorySticker[];
};

export type StoryGroup = {
  author: {
    id: string;
    displayName: string;
    username: string;
    avatarUrl: string | null;
  };
  hasUnseen: boolean;
  stories: Array<{
    id: string;
    mediaType: "IMAGE" | "VIDEO" | "TEXT" | string;
    mediaUrl: string | null;
    caption: string | null;
    textContent: string | null;
    bgTheme: string;
    hashtags: string[];
    mentions: string[];
    styleMetadata: StoryStyleMetadata | null;
    audience: string;
    expiresAt: string;
    createdAt: string;
    isOwner: boolean;
    seen: boolean;
    myReaction: string | null;
    canReact?: boolean;
    canReply?: boolean;
    viewsCount?: number;
    reactionsCount?: number;
  }>;
};

export type SuggestedMember = {
  userId: string;
  username: string;
  displayName: string;
  bio: string | null;
  followersCount: number;
  avatarUrl: string | null;
  followState: "FOLLOW" | "REQUESTED";
};
