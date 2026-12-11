"use client";

import { useEffect, useRef, useState } from "react";
import { io, type Socket } from "socket.io-client";
import { Mic, MicOff, Phone, PhoneOff, Video, VideoOff } from "lucide-react";
import { api } from "@/lib/api-client";

type CallType = "VOICE" | "VIDEO";
type CallPhase = "idle" | "outgoing" | "incoming" | "connecting" | "connected" | "ended";

type IncomingCall = {
  callId: string;
  conversationId: string;
  callerUserId: string;
  callerName: string;
  callerAvatarFileId?: string | null;
  callType: CallType;
};

type StartDetail = {
  conversationId: string;
  peerUserId: string;
  peerName: string;
  peerAvatarUrl?: string | null;
  callType: CallType;
};

export function CreatorCallBridge() {
  const socketRef = useRef<Socket | null>(null);
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const localRef = useRef<MediaStream | null>(null);
  const remoteAudioRef = useRef<HTMLAudioElement | null>(null);
  const remoteVideoRef = useRef<HTMLVideoElement | null>(null);
  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const callRef = useRef<{ id: string; peerId: string; role: "caller" | "callee"; type: CallType } | null>(null);
  const pendingIce = useRef<RTCIceCandidateInit[]>([]);
  const incomingIdRef = useRef<string | null>(null);
  const [phase, setPhase] = useState<CallPhase>("idle");
  const [incoming, setIncoming] = useState<IncomingCall | null>(null);
  const [peerName, setPeerName] = useState("");
  const [peerAvatar, setPeerAvatar] = useState<string | null>(null);
  const [callType, setCallType] = useState<CallType>("VOICE");
  const [muted, setMuted] = useState(false);
  const [cameraOff, setCameraOff] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [seconds, setSeconds] = useState(0);
  const [statusText, setStatusText] = useState("");

  const releaseMedia = () => {
    localRef.current?.getTracks().forEach((track) => track.stop());
    localRef.current = null;
    pcRef.current?.getSenders().forEach((sender) => sender.track?.stop());
    pcRef.current?.close();
    pcRef.current = null;
    pendingIce.current = [];
    if (remoteAudioRef.current) remoteAudioRef.current.srcObject = null;
    if (remoteVideoRef.current) remoteVideoRef.current.srcObject = null;
    if (localVideoRef.current) localVideoRef.current.srcObject = null;
  };

  const finishLocal = (message?: string) => {
    releaseMedia();
    callRef.current = null;
    incomingIdRef.current = null;
    setIncoming(null);
    setPhase("idle");
    setSeconds(0);
    setMuted(false);
    setCameraOff(false);
    if (message) setError(message);
  };

  const attachRemote = (stream: MediaStream) => {
    if (remoteAudioRef.current) {
      remoteAudioRef.current.srcObject = stream;
      void remoteAudioRef.current.play().catch(() => {});
    }
    if (remoteVideoRef.current) {
      remoteVideoRef.current.srcObject = stream;
      void remoteVideoRef.current.play().catch(() => {});
    }
  };

  const createPeer = async (iceServers: RTCIceServer[]) => {
    const pc = new RTCPeerConnection({ iceServers });
    pcRef.current = pc;
    localRef.current?.getTracks().forEach((track) => pc.addTrack(track, localRef.current!));
    pc.ontrack = (event) => {
      const stream = event.streams[0] || new MediaStream([event.track]);
      attachRemote(stream);
    };
    pc.onicecandidate = (event) => {
      const call = callRef.current;
      if (!event.candidate || !call) return;
      socketRef.current?.emit("webrtc:ice-candidate", {
        callId: call.id,
        targetUserId: call.peerId,
        candidate: event.candidate.toJSON(),
      });
    };
    pc.onconnectionstatechange = () => {
      const call = callRef.current;
      if (!call) return;
      if (pc.connectionState === "connected") {
        setPhase("connected");
        setStatusText("Connected");
        void api(`/api/creator-hub/calls/${call.id}/action`, {
          method: "POST",
          body: JSON.stringify({ action: "connected" }),
        }).catch(() => {});
      } else if (pc.connectionState === "disconnected") {
        setStatusText("Reconnecting");
      } else if (pc.connectionState === "failed") {
        setStatusText("Connection failed");
        void api(`/api/creator-hub/calls/${call.id}/action`, {
          method: "POST",
          body: JSON.stringify({ action: "fail" }),
        }).catch(() => {});
        finishLocal("The call connection failed.");
      }
    };
    return pc;
  };

  const getMedia = async (type: CallType) => {
    if (!navigator.mediaDevices?.getUserMedia) {
      throw new Error("This browser cannot access the microphone or camera.");
    }
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: true,
      video: type === "VIDEO",
    });
    localRef.current = stream;
    if (localVideoRef.current) {
      localVideoRef.current.srcObject = stream;
      void localVideoRef.current.play().catch(() => {});
    }
    return stream;
  };

  useEffect(() => {
    if (phase !== "connected") return;
    const timer = window.setInterval(() => setSeconds((value) => value + 1), 1000);
    return () => window.clearInterval(timer);
  }, [phase]);

  useEffect(() => {
    if (phase !== "connected" && phase !== "connecting" && phase !== "outgoing") return;
    const timer = window.setInterval(() => {
      const call = callRef.current;
      if (!call) return;
      void api<{ status: string }>(`/api/creator-hub/calls/${call.id}`)
        .then((session) => {
          if (["ENDED", "DECLINED", "MISSED", "FAILED", "BUSY"].includes(session.status)) finishLocal();
        })
        .catch(() => {});
    }, 2000);
    return () => window.clearInterval(timer);
  }, [phase]);

  useEffect(() => {
    let mounted = true;
    api<{ token: string; realtimeUrl: string }>("/api/realtime/token")
      .then((auth) => {
        if (!mounted || !auth?.token) return;
        const socket = io(auth.realtimeUrl, { auth: { token: auth.token }, transports: ["websocket", "polling"] });
        socketRef.current = socket;

        socket.on("call:incoming", (payload: IncomingCall) => {
          if (callRef.current?.id === payload.callId || incomingIdRef.current === payload.callId) return;
          if (callRef.current) {
            void api<{ status: string }>(`/api/creator-hub/calls/${callRef.current.id}`)
              .then((current) => {
                if (["ENDED", "DECLINED", "MISSED", "FAILED", "BUSY"].includes(current.status)) {
                  finishLocal();
                  setIncoming(payload);
                  setPeerName(payload.callerName);
                  setCallType(payload.callType);
                  setPhase("incoming");
                  setStatusText(payload.callType === "VIDEO" ? "Incoming video call" : "Incoming voice call");
                  setError(null);
                  return;
                }
                socket.emit("call:busy", { callId: payload.callId, targetUserId: payload.callerUserId });
                void api(`/api/creator-hub/calls/${payload.callId}/action`, {
                  method: "POST",
                  body: JSON.stringify({ action: "busy" }),
                }).catch(() => {});
              })
              .catch(() => {
                socket.emit("call:busy", { callId: payload.callId, targetUserId: payload.callerUserId });
              });
            return;
          }
          incomingIdRef.current = payload.callId;
          setIncoming(payload);
          setPeerName(payload.callerName);
          setCallType(payload.callType);
          setPhase("incoming");
          setStatusText(payload.callType === "VIDEO" ? "Incoming video call" : "Incoming voice call");
          setError(null);
        });

        socket.on("call:accepted", async (payload: { callId: string }) => {
          const call = callRef.current;
          if (!call || call.id !== payload.callId || call.role !== "caller") return;
          try {
            setPhase("connecting");
            setStatusText("Connecting");
            const ice = await api<{ iceServers: RTCIceServer[] }>("/api/creator-hub/calls/ice");
            const pc = await createPeer(ice.iceServers);
            const offer = await pc.createOffer();
            await pc.setLocalDescription(offer);
            socket.emit("webrtc:offer", { callId: call.id, targetUserId: call.peerId, sdp: offer });
          } catch (err) {
            setError(err instanceof Error ? err.message : "Could not start the call.");
          }
        });

        socket.on("webrtc:offer", async (payload: { callId: string; fromUserId: string; sdp: RTCSessionDescriptionInit }) => {
          const call = callRef.current;
          if (!call || call.id !== payload.callId) return;
          try {
            const ice = await api<{ iceServers: RTCIceServer[] }>("/api/creator-hub/calls/ice");
            const pc = pcRef.current ?? (await createPeer(ice.iceServers));
            await pc.setRemoteDescription(payload.sdp);
            for (const candidate of pendingIce.current) await pc.addIceCandidate(candidate);
            pendingIce.current = [];
            const answer = await pc.createAnswer();
            await pc.setLocalDescription(answer);
            socket.emit("webrtc:answer", { callId: call.id, targetUserId: payload.fromUserId, sdp: answer });
            setPhase("connecting");
            setStatusText("Connecting");
          } catch (err) {
            setError(err instanceof Error ? err.message : "Could not answer the call.");
          }
        });

        socket.on("webrtc:answer", async (payload: { callId: string; sdp: RTCSessionDescriptionInit }) => {
          const pc = pcRef.current;
          if (!pc || callRef.current?.id !== payload.callId) return;
          await pc.setRemoteDescription(payload.sdp);
          for (const candidate of pendingIce.current) await pc.addIceCandidate(candidate);
          pendingIce.current = [];
        });

        socket.on("webrtc:ice-candidate", async (payload: { callId: string; candidate: RTCIceCandidateInit }) => {
          if (callRef.current?.id !== payload.callId) return;
          const pc = pcRef.current;
          if (!pc || !pc.remoteDescription) {
            pendingIce.current.push(payload.candidate);
            return;
          }
          await pc.addIceCandidate(payload.candidate).catch(() => {});
        });

        const remoteEnded = (payload: { callId: string }) => {
          if (callRef.current?.id !== payload.callId && incoming?.callId !== payload.callId) return;
          finishLocal();
        };
        socket.on("call:ended", (payload: { callId: string }) => {
          if (callRef.current && payload?.callId && callRef.current.id !== payload.callId) return;
          finishLocal();
        });
        socket.on("call:signal", (event: { id?: string; status?: string }) => {
          if (!callRef.current || (event?.id && event.id !== callRef.current.id)) return;
          if (event?.status && ["ENDED", "DECLINED", "MISSED", "FAILED", "BUSY"].includes(event.status)) finishLocal();
        });
        socket.on("call:declined", () => finishLocal("Call declined."));
        socket.on("call:cancelled", () => finishLocal());
        socket.on("call:busy", () => finishLocal("The other member is busy."));
        socket.on("call:unavailable", async (payload: { callId: string }) => {
          if (callRef.current?.id !== payload.callId) return;
          await api(`/api/creator-hub/calls/${payload.callId}/action`, {
            method: "POST",
            body: JSON.stringify({ action: "miss" }),
          }).catch(() => {});
          finishLocal("The other member is not available for a call right now.");
        });
        socket.on("call:error", (payload: { message?: string }) => finishLocal(payload.message || "Call failed."));
      })
      .catch(() => {});

    const onStart = (event: Event) => {
      const detail = (event as CustomEvent<StartDetail>).detail;
      if (!detail || callRef.current) return;
      void (async () => {
        try {
          setError(null);
          setPeerName(detail.peerName);
          setPeerAvatar(detail.peerAvatarUrl || null);
          setCallType(detail.callType);
          setPhase("outgoing");
          setStatusText("Calling");
          await getMedia(detail.callType);
          const call = await api<{ id: string; calleeId: string }>("/api/creator-hub/calls", {
            method: "POST",
            body: JSON.stringify({ conversationId: detail.conversationId, callType: detail.callType }),
          });
          const me = await api<{ profile: { displayName: string; avatarUrl?: string | null } }>("/api/creator-hub/profiles/me").catch(() => null);
          callRef.current = { id: call.id, peerId: call.calleeId || detail.peerUserId, role: "caller", type: detail.callType };
          socketRef.current?.emit("call:initiate", {
            callId: call.id,
            conversationId: detail.conversationId,
            targetUserId: call.calleeId || detail.peerUserId,
            callType: detail.callType,
            callerName: me?.profile.displayName || "Member",
            callerAvatarFileId: me?.profile.avatarUrl?.split("/").pop() || null,
          });
          window.setTimeout(() => {
            if (callRef.current?.id === call.id && (phase === "outgoing" || callRef.current.role === "caller")) {
              const current = pcRef.current?.connectionState;
              if (current !== "connected") {
                void api(`/api/creator-hub/calls/${call.id}/action`, {
                  method: "POST",
                  body: JSON.stringify({ action: "miss" }),
                }).catch(() => {});
                socketRef.current?.emit("call:cancel", { callId: call.id, targetUserId: call.calleeId || detail.peerUserId });
                finishLocal("No answer.");
              }
            }
          }, 45000);
        } catch (err) {
          finishLocal(err instanceof Error ? err.message : "Could not start the call.");
        }
      })();
    };
    window.addEventListener("fdf:start-call", onStart);
    return () => {
      mounted = false;
      window.removeEventListener("fdf:start-call", onStart);
      releaseMedia();
      socketRef.current?.disconnect();
    };
    // The call session is stored in refs so this listener stays stable.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const accept = async () => {
    if (!incoming) return;
    try {
      await getMedia(incoming.callType);
      await api(`/api/creator-hub/calls/${incoming.callId}/action`, {
        method: "POST",
        body: JSON.stringify({ action: "accept" }),
      });
      callRef.current = {
        id: incoming.callId,
        peerId: incoming.callerUserId,
        role: "callee",
        type: incoming.callType,
      };
      socketRef.current?.emit("call:accept", { callId: incoming.callId, targetUserId: incoming.callerUserId });
      setPhase("connecting");
      setStatusText("Connecting");
      setIncoming(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Microphone or camera permission was denied.");
    }
  };

  const decline = async () => {
    if (!incoming) return;
    await api(`/api/creator-hub/calls/${incoming.callId}/action`, {
      method: "POST",
      body: JSON.stringify({ action: "decline" }),
    }).catch(() => {});
    socketRef.current?.emit("call:decline", { callId: incoming.callId, targetUserId: incoming.callerUserId });
    finishLocal();
  };

  const hangUp = async () => {
    const call = callRef.current;
    if (call) {
      await api(`/api/creator-hub/calls/${call.id}/action`, {
        method: "POST",
        body: JSON.stringify({ action: "end" }),
      }).catch(() => {});
      socketRef.current?.emit("call:end", { callId: call.id, targetUserId: call.peerId });
    }
    finishLocal();
    window.dispatchEvent(new CustomEvent("fdf:call-ended"));
  };

  const toggleMute = () => {
    const next = !muted;
    localRef.current?.getAudioTracks().forEach((track) => {
      track.enabled = !next;
    });
    setMuted(next);
  };

  const toggleCamera = () => {
    const next = !cameraOff;
    localRef.current?.getVideoTracks().forEach((track) => {
      track.enabled = !next;
    });
    setCameraOff(next);
  };

  const switchCamera = async () => {
    const current = localRef.current?.getVideoTracks()[0];
    if (!current || !navigator.mediaDevices?.getUserMedia) return;
    const facing = current.getSettings().facingMode === "environment" ? "user" : "environment";
    try {
      const next = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: facing } });
      const track = next.getVideoTracks()[0];
      const sender = pcRef.current?.getSenders().find((item) => item.track?.kind === "video");
      await sender?.replaceTrack(track);
      current.stop();
      if (localRef.current) {
        localRef.current.removeTrack(current);
        localRef.current.addTrack(track);
      }
      if (localVideoRef.current) localVideoRef.current.srcObject = localRef.current;
    } catch {
      setError("Camera switching is not available on this device.");
    }
  };

  if (phase === "idle" && !error) return null;

  const clock = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;

  return (
    <div className="fixed inset-0 z-[80] flex items-end justify-center bg-[#0F172A]/40 p-3 sm:items-center" role="dialog" aria-label="Call">
      <div className={`w-full max-w-lg overflow-hidden rounded-2xl shadow-2xl ${callType === "VIDEO" && phase !== "incoming" ? "bg-[#0F172A] text-white" : "bg-white text-[#0F172A]"}`}>
        {phase === "incoming" && incoming ? (
          <div className="space-y-4 p-6 text-center">
            <div className="mx-auto grid h-20 w-20 place-items-center overflow-hidden rounded-full bg-[#FFF1F2] text-lg font-semibold text-[#E11D48]">
              {incoming.callerAvatarFileId ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={`/api/creator-hub/media/${incoming.callerAvatarFileId}`} alt="" className="h-20 w-20 object-cover" />
              ) : (
                incoming.callerName.slice(0, 2).toUpperCase()
              )}
            </div>
            <div>
              <p className="text-lg font-semibold">{incoming.callerName}</p>
              <p className="text-sm text-[#64748B]">{statusText}</p>
            </div>
            <div className="flex justify-center gap-4">
              <button type="button" onClick={() => void decline()} className="inline-flex h-12 min-w-28 items-center justify-center gap-2 rounded-xl bg-[#DC2626] px-4 text-sm font-semibold text-white">
                <PhoneOff className="h-4 w-4" /> Decline
              </button>
              <button type="button" onClick={() => void accept()} className="inline-flex h-12 min-w-28 items-center justify-center gap-2 rounded-xl bg-[#16A34A] px-4 text-sm font-semibold text-white">
                <Phone className="h-4 w-4" /> Accept
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-4 p-5">
            {callType === "VIDEO" ? (
              <div className="relative overflow-hidden rounded-xl bg-black">
                <video ref={remoteVideoRef} autoPlay playsInline className="h-72 w-full object-cover sm:h-80" />
                <video ref={localVideoRef} autoPlay muted playsInline className="absolute bottom-3 right-3 h-24 w-20 rounded-lg object-cover ring-2 ring-[#F43F5E]" />
              </div>
            ) : (
              <div className="py-6 text-center">
                <div className="mx-auto grid h-24 w-24 place-items-center rounded-full bg-[#FFF1F2] text-xl font-semibold text-[#E11D48] ring-4 ring-[#FECDD3] motion-safe:animate-pulse">
                  {peerAvatar ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={peerAvatar} alt="" className="h-24 w-24 rounded-full object-cover" />
                  ) : (
                    peerName.slice(0, 2).toUpperCase()
                  )}
                </div>
                <p className="mt-3 text-lg font-semibold">{peerName}</p>
              </div>
            )}
            <audio ref={remoteAudioRef} autoPlay />
            <div className="text-center">
              <p className="text-sm font-medium">{statusText}</p>
              {phase === "connected" && <p className="text-xs opacity-80">{clock}</p>}
              {error && <p className="mt-1 text-xs text-[#DC2626]">{error}</p>}
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2">
              <button type="button" aria-label={muted ? "Unmute microphone" : "Mute microphone"} onClick={toggleMute} className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-[#FFF1F2] text-[#E11D48]">
                {muted ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
              </button>
              {callType === "VIDEO" && (
                <>
                  <button type="button" aria-label={cameraOff ? "Turn camera on" : "Turn camera off"} onClick={toggleCamera} className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-[#FFF1F2] text-[#E11D48]">
                    {cameraOff ? <VideoOff className="h-4 w-4" /> : <Video className="h-4 w-4" />}
                  </button>
                  <button type="button" onClick={() => void switchCamera()} className="h-11 rounded-xl border border-[#FECDD3] px-3 text-xs font-semibold text-[#E11D48]">
                    Switch camera
                  </button>
                  <button
                    type="button"
                    onClick={() => void remoteVideoRef.current?.parentElement?.requestFullscreen?.()}
                    className="h-11 rounded-xl border border-[#FECDD3] px-3 text-xs font-semibold text-[#E11D48]"
                  >
                    Full screen
                  </button>
                </>
              )}
              <button type="button" onClick={() => void hangUp()} className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#DC2626] px-4 text-sm font-semibold text-white">
                <PhoneOff className="h-4 w-4" /> End Call
              </button>
            </div>
          </div>
        )}
        {phase === "idle" && error && (
          <div className="p-5 text-center">
            <p className="text-sm text-[#DC2626]">{error}</p>
            <button type="button" onClick={() => setError(null)} className="mt-3 h-11 rounded-xl bg-[#F43F5E] px-4 text-sm font-semibold text-white">
              Close
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
