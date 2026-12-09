# Fight D Fear — Creator Hub API Documentation

All endpoints are served through `/api/[[...path]]` (`src/server/api/creator-hub-routes.ts`). Member endpoints require an authenticated `MEMBER` session (`requireUser(["MEMBER"])`); Admin endpoints require `ADMIN` or `SUPER_ADMIN` (`requireAdmin()`). State-changing requests enforce CSRF origin validation.

## 1. Media & Upload
- `POST /api/creator-hub/upload` — Multipart upload (`file`, `purpose`: `creator_hub_image` | `creator_hub_video` | `creator_hub_avatar` | `creator_hub_cover` | `creator_hub_group_media` | `creator_hub_chat_media`). Validates magic bytes and file size limits (10 MB images, 50 MB videos).
- `GET /api/creator-hub/media/:fileId` — Authorized media streaming with HTTP `Range` (`206 Partial Content`) support for video playback. Enforces post/reel/story/group/conversation visibility and block rules.

## 2. Feed, Posts, Reels & Comments
- `GET /api/creator-hub/feed?filter=for_you|following|latest|communities&category=&cursor=&limit=` — Cursor-paginated feed.
- `GET /api/creator-hub/reels?filter=&category=&cursor=&limit=` — Cursor-paginated reels feed.
- `GET /api/creator-hub/my-content?status=PUBLISHED|DRAFT|ARCHIVED` — Authenticated member's own content.
- `GET /api/creator-hub/explore?q=&category=` — Search posts, reels, members, groups, and trending hashtags.
- `POST /api/creator-hub/posts` — Create post or reel (supports predefined and custom categories).
- `GET /api/creator-hub/posts/:id` — Fetch single post/reel (enforces `canViewPost`).
- `PATCH /api/creator-hub/posts/:id` — Edit caption, category, hashtags, audience, or status (owner only).
- `DELETE /api/creator-hub/posts/:id` — Soft-remove post/reel (owner or group moderator/admin).
- `POST /api/creator-hub/posts/:id/like` — Toggle like.
- `POST /api/creator-hub/posts/:id/hide` — Hide post from viewer's feed.
- `POST /api/creator-hub/posts/:id/save` — Toggle bookmark (optional `collectionId`).
- `GET /api/creator-hub/posts/:id/comments?cursor=` — Paginated comments & nested replies.
- `POST /api/creator-hub/posts/:id/comments` — Create comment or reply (`parentId`).
- `PATCH /api/creator-hub/comments/:id` — Edit own comment.
- `DELETE /api/creator-hub/comments/:id` — Delete own comment (or post owner moderation).
- `POST /api/creator-hub/comments/:id/like` — Toggle comment like.

## 3. Stories (24-Hour Expiring)
- `GET /api/creator-hub/stories` — List active non-expired stories grouped by author.
- `POST /api/creator-hub/stories` — Publish text, image, or video story (`expiresAt = now + 24h`).
- `POST /api/creator-hub/stories/:id/view` — Record story view (returns `404` if expired).
- `POST /api/creator-hub/stories/:id/react` — React with emoji.
- `GET /api/creator-hub/stories/:id/viewers` — Owner-only viewer & reaction list (`403` for non-owners).
- `DELETE /api/creator-hub/stories/:id` — Delete own story.

## 4. Profiles, Follow Requests & Privacy
- `GET /api/creator-hub/profiles/:username` — Fetch profile by username or `me` (redacts private content unless approved follower/owner).
- `PATCH /api/creator-hub/profiles/me` — Update displayName, username, bio, cover, interests.
- `GET /api/creator-hub/profiles/:userId/connections` — List approved followers & following.
- `GET /api/creator-hub/suggestions?q=&limit=` — Eligible member suggestions.
- `GET /api/creator-hub/follow-requests` — Incoming & outgoing pending follow requests.
- `POST /api/creator-hub/follow/:userId` — Send follow request.
- `POST /api/creator-hub/follow/:userId/cancel` — Cancel pending follow request.
- `POST /api/creator-hub/follow-requests/:id/respond` — Accept or reject incoming request (`ACCEPT` | `REJECT`).
- `DELETE /api/creator-hub/follow/:userId` — Unfollow member.
- `DELETE /api/creator-hub/followers/:userId` — Remove follower.
- `GET /api/creator-hub/privacy` & `PATCH /api/creator-hub/privacy` — Read/update privacy settings.
- `GET /api/creator-hub/safety/blocked-muted` — List blocked and muted members.
- `POST / DELETE /api/creator-hub/safety/block/:userId` — Block / unblock member.
- `POST / DELETE /api/creator-hub/safety/mute/:userId` — Mute / unmute member.

## 5. Saved Collections, Groups, Messaging & Sharing
- `GET /api/creator-hub/saved?type=&collectionId=` — List saved items & collections.
- `PATCH /api/creator-hub/saved/:savedId/move` — Move saved item to collection.
- `POST /api/creator-hub/collections`, `PATCH / DELETE /api/creator-hub/collections/:id`
- `GET / POST /api/creator-hub/groups`, `GET / PATCH / DELETE /api/creator-hub/groups/:id`
- `POST /api/creator-hub/groups/:id/join`, `POST /api/creator-hub/groups/:id/leave`, `POST /api/creator-hub/groups/:id/invite`
- `POST /api/creator-hub/groups/:id/requests/:reqId`, `PATCH / DELETE /api/creator-hub/groups/:id/members/:userId`
- `POST /api/creator-hub/group-invites/:id/respond`
- `GET /api/creator-hub/conversations`, `POST /api/creator-hub/conversations/direct`
- `GET /api/creator-hub/conversations/:id`, `POST /api/creator-hub/conversations/:id/messages`
- `POST /api/creator-hub/conversations/:id/respond`, `PATCH /api/creator-hub/conversations/:id/state`
- `POST /api/creator-hub/messages/:id/react` — Toggle persistent emoji reaction on message.
- `POST /api/creator-hub/share` — Share post/reel reference to conversations, members, or groups.
- `POST /api/creator-hub/reports` — Submit safety report (`POST`, `REEL`, `STORY`, `COMMENT`, `MESSAGE`, `GROUP`, `MEMBER`).

## 6. Admin Moderation (`ADMIN` / `SUPER_ADMIN`)
- `GET /api/admin/creator-hub/overview`
- `GET /api/admin/creator-hub/reports`
- `GET /api/admin/creator-hub/content`
- `GET /api/admin/creator-hub/groups`
- `GET /api/admin/creator-hub/restricted`
- `GET /api/admin/creator-hub/history`
- `POST /api/admin/creator-hub/moderate`
