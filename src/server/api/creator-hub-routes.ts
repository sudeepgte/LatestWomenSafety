import { NextResponse } from "next/server";
import { z } from "zod";
import { AppError } from "@/lib/errors";
import { isAdmin } from "@/lib/rbac";
import { requireAdmin, requireUser } from "@/server/auth/session";
import { prisma } from "@/server/database/prisma";
import { rateLimit } from "@/server/security/rate-limit";
import { readStoredFile, savePrivateFile } from "@/server/services/file-service";
import { readJson } from "@/server/validate";
import { canViewMediaFile } from "@/server/services/creator-hub-authz";
import {
  createComment,
  createPost,
  deleteComment,
  deletePost,
  getExploreData,
  getFeed,
  getMyContent,
  getPostById,
  hidePostForUser,
  listComments,
  toggleCommentLike,
  togglePostLike,
  updateComment,
  updatePost,
} from "@/server/services/creator-hub-feed-service";
import {
  blockMember,
  cancelFollowRequest,
  createCollection,
  createStory,
  deleteCollection,
  deleteStory,
  getPrivacySettings,
  checkUsernameAvailability,
  getProfileByUsername,
  getStoryViewers,
  getSuggestedMembers,
  listActiveStories,
  listBlockedAndMuted,
  listFollowersAndFollowing,
  listFollowRequests,
  listSavedContent,
  moveSavedItem,
  muteMember,
  reactToStory,
  removeFollower,
  renameCollection,
  respondFollowRequest,
  sendFollowRequest,
  toggleSaveContent,
  unblockMember,
  unfollowUser,
  unmuteMember,
  updateMyProfile,
  updatePrivacySettings,
  viewStory,
} from "@/server/services/creator-hub-social-service";
import {
  archiveGroup,
  createGroup,
  getGroupDetail,
  inviteToGroup,
  leaveGroup,
  listGroups,
  removeGroupMember,
  requestJoinGroup,
  respondGroupInvite,
  respondJoinRequest,
  updateGroup,
  updateGroupMemberRole,
} from "@/server/services/creator-hub-group-service";
import {
  editSocialMessage,
  forwardSocialMessage,
  getConversationDetails,
  getSocialConversationMessages,
  hideSocialMessage,
  listMessageRecipients,
  listSocialConversations,
  openOrCreateDirectConversation,
  pinSocialMessage,
  respondMessageRequest,
  searchConversationMessages,
  sendSocialMessage,
  setConversationState,
  shareContentToTargets,
  shareStoryToConversation,
  toggleMessageReaction,
  unsendSocialMessage,
} from "@/server/services/creator-hub-chat-service";
import {
  getCall,
  getIceServers,
  listIncomingCalls,
  startCall,
  updateCall,
} from "@/server/services/creator-hub-call-service";
import {
  getAdminCreatorHubOverview,
  listAdminContent,
  listAdminGroups,
  listAdminModerationHistory,
  listAdminReports,
  listAdminRestrictedMembers,
  performModerationAction,
  submitReport,
} from "@/server/services/creator-hub-admin-service";
import {
  createCollectionSchema,
  createCommentSchema,
  createGroupSchema,
  createPostSchema,
  createReportSchema,
  createStorySchema,
  moderationActionSchema,
  privacySettingsSchema,
  profileUpdateSchema,
  saveContentSchema,
  shareContentSchema,
  storyReactSchema,
  updateCommentSchema,
  updateGroupSchema,
  updatePostSchema,
} from "@/validations/creator-hub";

function qp(request: Request) {
  return new URL(request.url).searchParams;
}

export async function handleCreatorHubApi(request: Request, path: string[], method: string): Promise<unknown> {
  const [a, b, c, d, e] = path;

  // =========================================================================
  // ADMIN CREATOR HUB MODERATION ROUTES (/api/admin/creator-hub/...)
  // =========================================================================
  if (a === "admin" && b === "creator-hub") {
    const admin = await requireAdmin();
    if (method === "GET" && c === "overview" && !d) return getAdminCreatorHubOverview();
    if (method === "GET" && c === "reports" && !d) {
      return listAdminReports({
        status: qp(request).get("status") || undefined,
        targetType: qp(request).get("targetType") || undefined,
      });
    }
    if (method === "GET" && c === "content" && !d) {
      return listAdminContent({
        type: qp(request).get("type") || undefined,
        status: qp(request).get("status") || undefined,
        q: qp(request).get("q") || undefined,
      });
    }
    if (method === "GET" && c === "groups" && !d) {
      return listAdminGroups({
        status: qp(request).get("status") || undefined,
        q: qp(request).get("q") || undefined,
      });
    }
    if (method === "GET" && c === "restricted" && !d) return listAdminRestrictedMembers();
    if (method === "GET" && c === "history" && !d) return listAdminModerationHistory();
    if (method === "POST" && c === "moderate" && !d) {
      const body = await readJson(request, moderationActionSchema);
      return performModerationAction(admin.id, body);
    }
    throw new AppError("Admin Creator Hub endpoint not found.", 404, "NOT_FOUND");
  }

  if (a !== "creator-hub") return undefined;

  // =========================================================================
  // AUTHORIZED MEDIA STREAMING (/api/creator-hub/media/[fileId])
  // =========================================================================
  if (method === "GET" && b === "media" && c && !d) {
    const user = await requireUser();
    const allowed = await canViewMediaFile(user.id, c, isAdmin(user.role));
    if (!allowed) throw new AppError("Media is unavailable or restricted.", 403, "FORBIDDEN");

    const file = await prisma.uploadedFile.findUnique({ where: { id: c } });
    if (!file) throw new AppError("File not found.", 404, "NOT_FOUND");

    const bytes = await readStoredFile(file.storageKey);
    const range = request.headers.get("range");

    if (range && file.mimeType.startsWith("video/")) {
      const total = bytes.length;
      const match = /^bytes=(\d+)-(\d*)$/.exec(range);
      const start = match ? Number(match[1]) : 0;
      const end = match && match[2] ? Math.min(Number(match[2]), total - 1) : total - 1;
      const chunk = bytes.subarray(start, end + 1);
      return new NextResponse(new Uint8Array(chunk), {
        status: 206,
        headers: {
          "Content-Range": `bytes ${start}-${end}/${total}`,
          "Accept-Ranges": "bytes",
          "Content-Length": String(chunk.length),
          "Content-Type": file.mimeType,
          "Cache-Control": "private, max-age=60",
        },
      });
    }

    return new NextResponse(new Uint8Array(bytes), {
      headers: {
        "Content-Type": file.mimeType,
        "Content-Length": String(bytes.length),
        "Accept-Ranges": "bytes",
        "Content-Disposition": `inline; filename="${file.fileName.replace(/"/g, "")}"`,
        "Cache-Control": "private, max-age=60",
      },
    });
  }

  // All remaining Creator Hub routes require an authenticated MEMBER
  const user = await requireUser(["MEMBER"]);

  // =========================================================================
  // MEDIA UPLOAD (/api/creator-hub/upload)
  // =========================================================================
  if (method === "POST" && b === "upload" && !c) {
    await rateLimit(`creator-upload:${user.id}`, 30, 60_000);
    const form = await request.formData();
    const file = form.get("file");
    if (!(file instanceof File)) throw new AppError("Choose a file to upload.", 400, "INVALID_FILE");
    const purpose = String(form.get("purpose") || "creator_hub_image");
    const allowedPurposes = new Set([
      "creator_hub_image",
      "creator_hub_video",
      "creator_hub_avatar",
      "creator_hub_cover",
      "creator_hub_group_media",
      "creator_hub_chat_media",
    ]);
    if (!allowedPurposes.has(purpose)) {
      throw new AppError("Unsupported upload purpose.", 400, "INVALID_PURPOSE");
    }
    const saved = await savePrivateFile({
      ownerId: user.id,
      bytes: Buffer.from(await file.arrayBuffer()),
      mimeType: file.type,
      fileName: file.name,
      purpose,
      // Profile photographs are the shared member avatar and must load in the member header too.
      visibility: purpose === "creator_hub_avatar" ? "PUBLIC" : "PRIVATE",
    });
    return {
      id: saved.id,
      fileName: saved.fileName,
      mimeType: saved.mimeType,
      sizeBytes: saved.sizeBytes,
      url: `/api/creator-hub/media/${saved.id}`,
    };
  }

  // =========================================================================
  // FEED & POSTS & REELS
  // =========================================================================
  if (method === "GET" && b === "feed" && !c) {
    return getFeed(user.id, {
      filter: qp(request).get("filter") || "for_you",
      category: qp(request).get("category") || undefined,
      cursor: qp(request).get("cursor"),
      limit: Number(qp(request).get("limit") || 12),
    });
  }

  if (method === "GET" && b === "reels" && !c) {
    return getFeed(user.id, {
      filter: qp(request).get("filter") || "for_you",
      category: qp(request).get("category") || undefined,
      cursor: qp(request).get("cursor"),
      limit: Number(qp(request).get("limit") || 10),
      onlyKind: "REEL",
    });
  }

  if (method === "GET" && b === "my-content" && !c) {
    return getMyContent(user.id, qp(request).get("status") || undefined);
  }

  if (method === "GET" && b === "explore" && !c) {
    return getExploreData(user.id, {
      q: qp(request).get("q") || undefined,
      category: qp(request).get("category") || undefined,
    });
  }

  if (method === "POST" && b === "posts" && !c) {
    await rateLimit(`creator-post:${user.id}`, 20, 60_000);
    const body = await readJson(request, createPostSchema);
    return createPost(user.id, {
      ...body,
      kind: body.kind ?? "TEXT",
      caption: body.caption ?? "",
      category: body.category ?? "Women Empowerment",
      audience: body.audience ?? "FOLLOWERS",
      status: body.status ?? "PUBLISHED",
    });
  }

  if (b === "posts" && c && !d) {
    if (method === "GET") return getPostById(user.id, c);
    if (method === "PATCH") {
      const body = await readJson(request, updatePostSchema);
      return updatePost(user.id, c, body);
    }
    if (method === "DELETE") return deletePost(user.id, c);
  }

  if (b === "posts" && c && d === "like" && method === "POST") {
    return togglePostLike(user.id, c);
  }

  if (b === "posts" && c && d === "hide" && method === "POST") {
    return hidePostForUser(user.id, c);
  }

  if (b === "posts" && c && d === "save" && method === "POST") {
    const body = await readJson(request, saveContentSchema.optional().default({}));
    return toggleSaveContent(user.id, c, body?.collectionId);
  }

  if (b === "posts" && c && d === "comments" && !e) {
    if (method === "GET") return listComments(user.id, c, qp(request).get("cursor"));
    if (method === "POST") {
      await rateLimit(`creator-comment:${user.id}`, 30, 60_000);
      const body = await readJson(request, createCommentSchema);
      return createComment(user.id, c, body);
    }
  }

  if (b === "comments" && c && !d) {
    if (method === "PATCH") {
      const body = await readJson(request, updateCommentSchema);
      return updateComment(user.id, c, body.body);
    }
    if (method === "DELETE") return deleteComment(user.id, c);
  }

  if (b === "comments" && c && d === "like" && method === "POST") {
    return toggleCommentLike(user.id, c);
  }

  // =========================================================================
  // STORIES
  // =========================================================================
  if (b === "stories" && !c) {
    if (method === "GET") return listActiveStories(user.id);
    if (method === "POST") {
      await rateLimit(`creator-story:${user.id}`, 15, 60_000);
      const body = await readJson(request, createStorySchema);
      return createStory(user.id, {
        ...body,
        mediaType: body.mediaType ?? "TEXT",
        bgTheme: body.bgTheme ?? "rose",
        audience: body.audience ?? "FOLLOWERS",
      });
    }
  }

  if (b === "stories" && c && method === "DELETE" && !d) {
    return deleteStory(user.id, c);
  }
  if (b === "stories" && c && d === "view" && method === "POST") {
    return viewStory(user.id, c);
  }
  if (b === "stories" && c && d === "react" && method === "POST") {
    const body = await readJson(request, storyReactSchema);
    return reactToStory(user.id, c, body.emoji ?? "");
  }
  if (b === "stories" && c && d === "viewers" && method === "GET") {
    return getStoryViewers(user.id, c);
  }

  // =========================================================================
  // PROFILES, FOLLOW REQUESTS, SUGGESTIONS & PRIVACY
  // =========================================================================
  if (b === "profiles" && c === "username-available" && method === "GET") {
    const username = qp(request).get("username") || "";
    const parsed = profileUpdateSchema.shape.username.safeParse(username);
    if (!parsed.success) {
      return {
        available: false,
        username: username.trim().toLowerCase(),
        reason: parsed.error.issues[0]?.message || "Enter a valid username.",
      };
    }
    return checkUsernameAvailability(user.id, parsed.data);
  }

  if (b === "profiles" && c && !d) {
    if (method === "GET") return getProfileByUsername(user.id, c);
    if (method === "PATCH" && c === "me") {
      const body = await readJson(request, profileUpdateSchema);
      return updateMyProfile(user.id, body);
    }
  }

  if (b === "profiles" && c && d === "connections" && method === "GET") {
    return listFollowersAndFollowing(user.id, c);
  }

  if (b === "suggestions" && !c && method === "GET") {
    return getSuggestedMembers(user.id, {
      q: qp(request).get("q") || undefined,
      limit: qp(request).get("limit") ? Number(qp(request).get("limit")) : undefined,
    });
  }

  if (b === "follow-requests" && !c && method === "GET") {
    return listFollowRequests(user.id);
  }

  if (b === "follow-requests" && c && d === "respond" && method === "POST") {
    const body = await readJson(request, z.object({ decision: z.enum(["ACCEPT", "REJECT"]) }));
    return respondFollowRequest(user.id, c, body.decision);
  }

  if (b === "follow" && c && !d) {
    if (method === "POST") return sendFollowRequest(user.id, c);
    if (method === "DELETE") return unfollowUser(user.id, c);
  }
  if (b === "follow" && c && d === "cancel" && method === "POST") {
    return cancelFollowRequest(user.id, c);
  }
  if (b === "followers" && c && method === "DELETE") {
    return removeFollower(user.id, c);
  }

  if (b === "privacy" && !c) {
    if (method === "GET") return getPrivacySettings(user.id);
    if (method === "PATCH") {
      const body = await readJson(request, privacySettingsSchema);
      return updatePrivacySettings(user.id, body);
    }
  }

  if (b === "safety" && c === "blocked-muted" && method === "GET") {
    return listBlockedAndMuted(user.id);
  }
  if (b === "safety" && c === "block" && d) {
    if (method === "POST") return blockMember(user.id, d);
    if (method === "DELETE") return unblockMember(user.id, d);
  }
  if (b === "safety" && c === "mute" && d) {
    if (method === "POST") return muteMember(user.id, d);
    if (method === "DELETE") return unmuteMember(user.id, d);
  }

  // =========================================================================
  // SAVED CONTENT & COLLECTIONS
  // =========================================================================
  if (b === "saved" && !c && method === "GET") {
    return listSavedContent(user.id, {
      type: qp(request).get("type") || undefined,
      collectionId: qp(request).get("collectionId") || undefined,
    });
  }
  if (b === "saved" && c && d === "move" && method === "PATCH") {
    const body = await readJson(request, z.object({ collectionId: z.string().nullable() }));
    return moveSavedItem(user.id, c, body.collectionId);
  }
  if (b === "collections" && !c && method === "POST") {
    const body = await readJson(request, createCollectionSchema);
    return createCollection(user.id, body.name);
  }
  if (b === "collections" && c && !d) {
    if (method === "PATCH") {
      const body = await readJson(request, createCollectionSchema);
      return renameCollection(user.id, c, body.name);
    }
    if (method === "DELETE") return deleteCollection(user.id, c);
  }

  // =========================================================================
  // COMMUNITY GROUPS
  // =========================================================================
  if (b === "groups" && !c) {
    if (method === "GET") {
      return listGroups(user.id, {
        filter: qp(request).get("filter") || undefined,
        q: qp(request).get("q") || undefined,
        category: qp(request).get("category") || undefined,
      });
    }
    if (method === "POST") {
      const body = await readJson(request, createGroupSchema);
      return createGroup(user.id, {
        ...body,
        privacy: body.privacy ?? "COMMUNITY",
      });
    }
  }
  if (b === "groups" && c && !d) {
    if (method === "GET") return getGroupDetail(user.id, c);
    if (method === "PATCH") {
      const body = await readJson(request, updateGroupSchema);
      return updateGroup(user.id, c, body);
    }
    if (method === "DELETE") return archiveGroup(user.id, c);
  }
  if (b === "groups" && c && d === "join" && method === "POST") {
    const body = await readJson(request, z.object({ note: z.string().max(300).optional() }).optional().default({}));
    return requestJoinGroup(user.id, c, body?.note);
  }
  if (b === "groups" && c && d === "leave" && method === "POST") {
    return leaveGroup(user.id, c);
  }
  if (b === "groups" && c && d === "invite" && method === "POST") {
    const body = await readJson(request, z.object({ inviteeId: z.string().min(1) }));
    return inviteToGroup(user.id, c, body.inviteeId);
  }
  if (b === "groups" && c && d === "requests" && e && method === "POST") {
    const body = await readJson(request, z.object({ decision: z.enum(["ACCEPT", "REJECT"]) }));
    return respondJoinRequest(user.id, c, e, body.decision);
  }
  if (b === "groups" && c && d === "members" && e) {
    if (method === "PATCH") {
      const body = await readJson(request, z.object({ role: z.enum(["ADMIN", "MODERATOR", "MEMBER"]) }));
      return updateGroupMemberRole(user.id, c, e, body.role);
    }
    if (method === "DELETE") return removeGroupMember(user.id, c, e);
  }
  if (b === "group-invites" && c && d === "respond" && method === "POST") {
    const body = await readJson(request, z.object({ decision: z.enum(["ACCEPT", "REJECT"]) }));
    return respondGroupInvite(user.id, c, body.decision);
  }

  // =========================================================================
  // MESSAGING & CONTENT SHARING
  // =========================================================================
  if (b === "conversations" && !c && method === "GET") {
    return listSocialConversations(user.id, qp(request).get("archived") === "true");
  }
  if (b === "conversations" && c === "recipients" && method === "GET") {
    return listMessageRecipients(user.id, qp(request).get("q") || "");
  }
  if (b === "calls" && c === "ice" && method === "GET") {
    return getIceServers();
  }
  if (b === "calls" && c === "incoming" && method === "GET") {
    return listIncomingCalls(user.id);
  }
  if (b === "calls" && !c && method === "POST") {
    const body = await readJson(
      request,
      z.object({ conversationId: z.string().min(1), callType: z.enum(["VOICE", "VIDEO"]) }),
    );
    return startCall(user.id, body);
  }
  if (b === "calls" && c && !d && method === "GET") {
    return getCall(user.id, c);
  }
  if (b === "calls" && c && d === "action" && method === "POST") {
    const body = await readJson(
      request,
      z.object({ action: z.enum(["accept", "decline", "connected", "end", "miss", "fail", "busy"]) }),
    );
    return updateCall(user.id, c, body.action);
  }
  if (b === "conversations" && c === "direct" && method === "POST") {
    const body = await readJson(request, z.object({ targetUserId: z.string().min(1) }));
    return openOrCreateDirectConversation(user.id, body.targetUserId);
  }
  if (b === "conversations" && c && !d && method === "GET") {
    return getSocialConversationMessages(user.id, c, qp(request).get("markRead") !== "false");
  }
  if (b === "conversations" && c && d === "details" && method === "GET") {
    return getConversationDetails(user.id, c);
  }
  if (b === "conversations" && c && d === "search" && method === "GET") {
    return searchConversationMessages(user.id, c, qp(request).get("q") || "");
  }
  if (b === "conversations" && c && d === "story" && method === "POST") {
    const body = await readJson(request, z.object({ storyId: z.string().min(1) }));
    return shareStoryToConversation(user.id, c, body.storyId);
  }
  if (b === "conversations" && c && d === "messages" && method === "POST") {
    await rateLimit(`creator-msg:${user.id}`, 60, 60_000);
    const body = await readJson(
      request,
      z.object({
        text: z.string().max(2000).optional(),
        attachment: z
          .object({
            fileId: z.string().min(1),
            fileName: z.string().min(1),
            mimeType: z.string().min(1),
            sizeBytes: z.number().int().positive(),
          })
          .optional(),
        replyToId: z.string().min(1).optional().nullable(),
        clientId: z.string().min(1).max(80).optional().nullable(),
        voiceDurationSeconds: z.number().min(1).max(600).optional().nullable(),
      }),
    );
    return sendSocialMessage(user.id, c, body);
  }
  if (b === "conversations" && c && d === "respond" && method === "POST") {
    const body = await readJson(request, z.object({ accept: z.boolean() }));
    return respondMessageRequest(user.id, c, body.accept);
  }
  if (b === "conversations" && c && d === "state" && method === "PATCH") {
    const body = await readJson(
      request,
      z.object({
        muted: z.boolean().optional(),
        archived: z.boolean().optional(),
        pinned: z.boolean().optional(),
        markedUnread: z.boolean().optional(),
        muteHours: z.number().int().min(1).max(8760).nullable().optional(),
        clear: z.boolean().optional(),
        deleteForMe: z.boolean().optional(),
      }),
    );
    return setConversationState(user.id, c, body);
  }
  if (b === "messages" && c && d === "react" && method === "POST") {
    const body = await readJson(request, z.object({ emoji: z.string().trim().min(1).max(16) }));
    return toggleMessageReaction(user.id, c, body.emoji);
  }
  if (b === "messages" && c && d === "edit" && method === "PATCH") {
    const body = await readJson(request, z.object({ text: z.string().trim().min(1).max(4000) }));
    return editSocialMessage(user.id, c, body.text);
  }
  if (b === "messages" && c && d === "hide" && method === "POST") {
    return hideSocialMessage(user.id, c);
  }
  if (b === "messages" && c && d === "unsend" && method === "POST") {
    return unsendSocialMessage(user.id, c);
  }
  if (b === "messages" && c && d === "pin" && method === "POST") {
    const body = await readJson(request, z.object({ pinned: z.boolean() }));
    return pinSocialMessage(user.id, c, body.pinned);
  }
  if (b === "messages" && c && d === "forward" && method === "POST") {
    const body = await readJson(request, z.object({ conversationIds: z.array(z.string().min(1)).min(1).max(12) }));
    return forwardSocialMessage(user.id, c, body.conversationIds);
  }
  if (b === "share" && !c && method === "POST") {
    await rateLimit(`creator-share:${user.id}`, 25, 60_000);
    const body = await readJson(request, shareContentSchema);
    return shareContentToTargets(user.id, body);
  }

  // =========================================================================
  // REPORTING
  // =========================================================================
  if (b === "reports" && !c && method === "POST") {
    await rateLimit(`creator-report:${user.id}`, 15, 60_000);
    const body = await readJson(request, createReportSchema);
    return submitReport(user.id, body);
  }

  throw new AppError("Creator Hub endpoint not found.", 404, "NOT_FOUND");
}
