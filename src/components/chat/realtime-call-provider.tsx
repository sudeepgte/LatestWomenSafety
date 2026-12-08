"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { io, type Socket } from "socket.io-client";
import {
  Maximize2,
  Mic,
  MicOff,
  Minimize2,
  Phone,
  PhoneCall,
  PhoneOff,
  SwitchCamera,
  Video,
  VideoOff,
  Volume2,
} from "lucide-react";
import { api } from "@/lib/api-client";
import { generateUniqueId } from "@/lib/id";
import { useToasts } from "@/components/ui/toast";

export type PresenceInfo = { online: boolean; lastSeenAt: string | null };

export type DoctorLiveAvailability = {
  doctorUserId: string;
  manualOnline: boolean;
  connectionOnline: boolean;
  withinWorkingHours: boolean;
  isBlockedToday: boolean;
  inActiveConsultation: boolean;
  isVerifiedAndActive: boolean;
  effectiveStatus: "ONLINE" | "BUSY" | "OFFLINE";
  canAcceptInstantConsultation: boolean;
  reason: string;
  updatedAt: string;
};

type IncomingCall = {
  callId: string;
  conversationId: string;
  callerUserId: string;
  callerName: string;
  callerDesignation?: string | null;
  callerAvatarFileId?: string | null;
  callType: "VOICE" | "VIDEO";
};

type ActiveCall = {
  callId: string;
  conversationId: string;
  peerUserId: string;
  peerName: string;
  peerDesignation?: string | null;
  peerAvatarFileId?: string | null;
  callType: "VOICE" | "VIDEO";
  direction: "OUTGOING" | "INCOMING";
  phase: "RINGING" | "CONNECTING" | "CONNECTED";
  startedAtMs: number | null;
};

type RealtimeContextValue = {
  socket: Socket | null;
  connected: boolean;
  reconnecting: boolean;
  presence: Record<string, PresenceInfo>;
  doctorAvailability: Record<string, DoctorLiveAvailability>;
  queryPresence: (userIds: string[]) => void;
  startCall: (input: {
    conversationId: string;
    peerUserId: string;
    peerName: string;
    peerDesignation?: string | null;
    peerAvatarFileId?: string | null;
    callType: "VOICE" | "VIDEO";
    callerName: string;
    callerDesignation?: string | null;
    callerAvatarFileId?: string | null;
  }) => Promise<void>;
  inCall: boolean;
};

const RealtimeCallContext = createContext<RealtimeContextValue>({
  socket: null,
  connected: false,
  reconnecting: false,
  presence: {},
  doctorAvailability: {},
  queryPresence: () => {},
  startCall: async () => {},
  inCall: false,
});

export function useRealtimeCall() {
  return useContext(RealtimeCallContext);
}

function initialsOf(name: string) {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || "")
    .join("");
}

function formatDuration(sec: number) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export function RealtimeCallProvider({
  currentUserId,
  children,
}: {
  currentUserId: string;
  children: React.ReactNode;
}) {
  const push = useToasts((state) => state.push);

  const [socket, setSocket] = useState<Socket | null>(null);
  const [connected, setConnected] = useState(false);
  const [reconnecting, setReconnecting] = useState(false);
  const [presence, setPresence] = useState<Record<string, PresenceInfo>>({});
  const [doctorAvailability, setDoctorAvailability] = useState<Record<string, DoctorLiveAvailability>>({});

  const [incomingCall, setIncomingCall] = useState<IncomingCall | null>(null);
  const [activeCall, setActiveCall] = useState<ActiveCall | null>(null);
  const [muted, setMuted] = useState(false);
  const [cameraOff, setCameraOff] = useState(false);
  const [minimized, setMinimized] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [connQuality, setConnQuality] = useState<string>("Connecting");
  const [audioOutputs, setAudioOutputs] = useState<MediaDeviceInfo[]>([]);
  const [selectedSinkId, setSelectedSinkId] = useState<string>("");

  const socketRef = useRef<Socket | null>(null);
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const remoteStreamRef = useRef<MediaStream | null>(null);
  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteAudioRef = useRef<HTMLAudioElement | null>(null);
  const ringTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const activeCallRef = useRef<ActiveCall | null>(null);
  const incomingCallRef = useRef<IncomingCall | null>(null);
  const pendingIceRef = useRef<RTCIceCandidateInit[]>([]);

  useEffect(() => {
    activeCallRef.current = activeCall;
  }, [activeCall]);

  useEffect(() => {
    incomingCallRef.current = incomingCall;
  }, [incomingCall]);

  const cleanupMediaAndPc = useCallback(() => {
    if (ringTimerRef.current) {
      clearTimeout(ringTimerRef.current);
      ringTimerRef.current = null;
    }
    if (localStreamRef.current) {
      for (const track of localStreamRef.current.getTracks()) {
        track.stop();
      }
      localStreamRef.current = null;
    }
    if (pcRef.current) {
      pcRef.current.onicecandidate = null;
      pcRef.current.ontrack = null;
      pcRef.current.oniceconnectionstatechange = null;
      pcRef.current.close();
      pcRef.current = null;
    }
    remoteStreamRef.current = null;
    pendingIceRef.current = [];
    setActiveCall(null);
    setMuted(false);
    setCameraOff(false);
    setMinimized(false);
    setFullscreen(false);
    setElapsedSec(0);
  }, []);

  const persistCallOutcome = useCallback(
    async (
      call: ActiveCall,
      outcome: "COMPLETED" | "MISSED" | "DECLINED" | "FAILED",
    ) => {
      const durationSeconds =
        call.startedAtMs && outcome === "COMPLETED"
          ? Math.max(1, Math.round((Date.now() - call.startedAtMs) / 1000))
          : undefined;
      try {
        await api(`/api/conversations/${call.conversationId}/calls`, {
          method: "POST",
          body: JSON.stringify({
            callId: call.callId,
            callType: call.callType,
            outcome,
            durationSeconds,
          }),
        });
      } catch {
        // Non-blocking audit log
      }
    },
    [],
  );

  const createPeerConnection = useCallback(
    async (callId: string, targetUserId: string) => {
      const iceConfig = await api<{ iceServers: RTCIceServer[] }>("/api/realtime/ice-servers").catch(() => ({
        iceServers: [{ urls: "stun:stun.l.google.com:19302" }],
      }));

      const pc = new RTCPeerConnection({ iceServers: iceConfig.iceServers });
      const remoteStream = new MediaStream();
      remoteStreamRef.current = remoteStream;

      pc.onicecandidate = (event) => {
        if (event.candidate && socketRef.current) {
          socketRef.current.emit("webrtc:ice-candidate", {
            callId,
            targetUserId,
            candidate: event.candidate.toJSON(),
          });
        }
      };

      pc.ontrack = (event) => {
        for (const track of event.streams[0]?.getTracks() || [event.track]) {
          remoteStream.addTrack(track);
        }
        if (remoteVideoRef.current) {
          remoteVideoRef.current.srcObject = remoteStream;
        }
        if (remoteAudioRef.current) {
          remoteAudioRef.current.srcObject = remoteStream;
        }
      };

      pc.oniceconnectionstatechange = () => {
        const st = pc.iceConnectionState;
        if (st === "connected" || st === "completed") {
          setConnQuality("Connected");
          setActiveCall((prev) =>
            prev ? { ...prev, phase: "CONNECTED", startedAtMs: prev.startedAtMs ?? Date.now() } : prev,
          );
        } else if (st === "checking") {
          setConnQuality("Connecting");
        } else if (st === "disconnected") {
          setConnQuality("Reconnecting");
          try {
            pc.restartIce();
          } catch {
            // Ignore unsupported restartIce
          }
        } else if (st === "failed") {
          setConnQuality("Connection Failed");
          const cur = activeCallRef.current;
          if (cur) {
            void persistCallOutcome(cur, "FAILED");
          }
          push("Call connection failed. Please check your network.", "err");
          cleanupMediaAndPc();
        }
      };

      pcRef.current = pc;
      return pc;
    },
    [cleanupMediaAndPc, persistCallOutcome, push],
  );

  const acquireMedia = useCallback(async (callType: "VOICE" | "VIDEO") => {
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      throw new Error("Your browser does not support voice or video calling.");
    }
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: true,
      video: callType === "VIDEO" ? { facingMode: "user" } : false,
    });
    localStreamRef.current = stream;
    if (localVideoRef.current) {
      localVideoRef.current.srcObject = stream;
    }
    if (navigator.mediaDevices.enumerateDevices) {
      const devices = await navigator.mediaDevices.enumerateDevices().catch(() => []);
      setAudioOutputs(devices.filter((d) => d.kind === "audiooutput"));
    }
    return stream;
  }, []);

  // Attach streams when video elements mount
  useEffect(() => {
    if (localVideoRef.current && localStreamRef.current) {
      localVideoRef.current.srcObject = localStreamRef.current;
    }
    if (remoteVideoRef.current && remoteStreamRef.current) {
      remoteVideoRef.current.srcObject = remoteStreamRef.current;
    }
    if (remoteAudioRef.current && remoteStreamRef.current) {
      remoteAudioRef.current.srcObject = remoteStreamRef.current;
    }
  }, [activeCall, minimized, fullscreen]);

  // Call duration timer
  useEffect(() => {
    if (!activeCall || activeCall.phase !== "CONNECTED" || !activeCall.startedAtMs) return;
    const id = setInterval(() => {
      setElapsedSec(Math.floor((Date.now() - activeCall.startedAtMs!) / 1000));
    }, 1000);
    return () => clearInterval(id);
  }, [activeCall]);

  // Connect Socket.IO
  useEffect(() => {
    let mounted = true;
    let activeSocket: Socket | null = null;

    async function connect() {
      try {
        const auth = await api<{ token: string; realtimeUrl: string }>("/api/realtime/token");
        if (!mounted) return;
        const s = io(auth.realtimeUrl, {
          auth: { token: auth.token },
          transports: ["websocket", "polling"],
          reconnection: true,
          reconnectionAttempts: Infinity,
          reconnectionDelay: 1500,
        });
        activeSocket = s;
        socketRef.current = s;
        setSocket(s);

        s.on("connect", () => {
          setConnected(true);
          setReconnecting(false);
        });
        s.on("disconnect", () => {
          setConnected(false);
          setReconnecting(true);
        });
        s.on("presence:update", (ev: { userId: string; online: boolean; lastSeenAt: string | null }) => {
          setPresence((prev) => ({
            ...prev,
            [ev.userId]: { online: ev.online, lastSeenAt: ev.lastSeenAt },
          }));
        });
        s.on("doctor:availability", (ev: DoctorLiveAvailability) => {
          if (!ev?.doctorUserId) return;
          setDoctorAvailability((prev) => ({
            ...prev,
            [ev.doctorUserId]: ev,
          }));
        });

        // Incoming Call
        s.on("call:incoming", (payload: IncomingCall) => {
          if (activeCallRef.current || incomingCallRef.current) {
            s.emit("call:busy", { callId: payload.callId, targetUserId: payload.callerUserId });
            return;
          }
          setIncomingCall(payload);
        });

        s.on("call:cancelled", (data: { callId: string }) => {
          if (incomingCallRef.current?.callId === data.callId) {
            setIncomingCall(null);
            push("Caller cancelled the call.", "err");
          }
        });

        s.on("call:declined", async (data: { callId: string }) => {
          const cur = activeCallRef.current;
          if (cur?.callId === data.callId) {
            await persistCallOutcome(cur, "DECLINED");
            push(`${cur.peerName} declined the call.`, "err");
            cleanupMediaAndPc();
          }
        });

        s.on("call:busy", (data: { callId: string }) => {
          const cur = activeCallRef.current;
          if (cur?.callId === data.callId) {
            push(`${cur.peerName} is currently on another call.`, "err");
            cleanupMediaAndPc();
          }
        });

        s.on("call:unavailable", async (data: { callId: string }) => {
          const cur = activeCallRef.current;
          if (cur?.callId === data.callId) {
            await persistCallOutcome(cur, "MISSED");
            push(`${cur.peerName} is currently offline.`, "err");
            cleanupMediaAndPc();
          }
        });

        s.on("call:accepted", async (data: { callId: string; byUserId: string }) => {
          const cur = activeCallRef.current;
          if (!cur || cur.callId !== data.callId) return;
          if (ringTimerRef.current) {
            clearTimeout(ringTimerRef.current);
            ringTimerRef.current = null;
          }
          setActiveCall((prev) => (prev ? { ...prev, phase: "CONNECTING" } : prev));
          try {
            const pc = await createPeerConnection(cur.callId, cur.peerUserId);
            const stream = localStreamRef.current || (await acquireMedia(cur.callType));
            for (const track of stream.getTracks()) {
              pc.addTrack(track, stream);
            }
            const offer = await pc.createOffer();
            await pc.setLocalDescription(offer);
            s.emit("webrtc:offer", { callId: cur.callId, targetUserId: cur.peerUserId, sdp: offer });
          } catch (err) {
            push(err instanceof Error ? err.message : "Could not establish call.", "err");
            cleanupMediaAndPc();
          }
        });

        s.on("webrtc:offer", async (data: { callId: string; fromUserId: string; sdp: RTCSessionDescriptionInit }) => {
          const cur = activeCallRef.current;
          if (!cur || cur.callId !== data.callId) return;
          try {
            const pc = pcRef.current || (await createPeerConnection(cur.callId, data.fromUserId));
            if (localStreamRef.current && pc.getSenders().length === 0) {
              for (const track of localStreamRef.current.getTracks()) {
                pc.addTrack(track, localStreamRef.current);
              }
            }
            await pc.setRemoteDescription(new RTCSessionDescription(data.sdp));
            for (const cand of pendingIceRef.current) {
              await pc.addIceCandidate(new RTCIceCandidate(cand)).catch(() => {});
            }
            pendingIceRef.current = [];
            const answer = await pc.createAnswer();
            await pc.setLocalDescription(answer);
            s.emit("webrtc:answer", { callId: cur.callId, targetUserId: data.fromUserId, sdp: answer });
          } catch {
            push("Failed to negotiate call connection.", "err");
            cleanupMediaAndPc();
          }
        });

        s.on("webrtc:answer", async (data: { callId: string; sdp: RTCSessionDescriptionInit }) => {
          const pc = pcRef.current;
          if (!pc || activeCallRef.current?.callId !== data.callId) return;
          try {
            await pc.setRemoteDescription(new RTCSessionDescription(data.sdp));
            for (const cand of pendingIceRef.current) {
              await pc.addIceCandidate(new RTCIceCandidate(cand)).catch(() => {});
            }
            pendingIceRef.current = [];
          } catch {
            // Ignore duplicate answer
          }
        });

        s.on("webrtc:ice-candidate", async (data: { callId: string; candidate: RTCIceCandidateInit }) => {
          const pc = pcRef.current;
          if (activeCallRef.current?.callId !== data.callId) return;
          if (pc && pc.remoteDescription) {
            await pc.addIceCandidate(new RTCIceCandidate(data.candidate)).catch(() => {});
          } else {
            pendingIceRef.current.push(data.candidate);
          }
        });

        s.on("call:ended", (data: { callId: string }) => {
          if (activeCallRef.current?.callId === data.callId) {
            push("Call ended.", "ok");
            cleanupMediaAndPc();
          }
        });
      } catch {
        setReconnecting(true);
      }
    }

    if (currentUserId) {
      void connect();
    }

    return () => {
      mounted = false;
      if (activeSocket) activeSocket.disconnect();
      cleanupMediaAndPc();
    };
  }, [currentUserId, acquireMedia, cleanupMediaAndPc, createPeerConnection, persistCallOutcome, push]);

  const queryPresence = useCallback((userIds: string[]) => {
    if (!socketRef.current || userIds.length === 0) return;
    socketRef.current.emit(
      "presence:query",
      userIds,
      (res: Record<string, PresenceInfo>) => {
        if (res && typeof res === "object") {
          setPresence((prev) => ({ ...prev, ...res }));
        }
      },
    );
  }, []);

  const startCall = useCallback(
    async (input: {
      conversationId: string;
      peerUserId: string;
      peerName: string;
      peerDesignation?: string | null;
      peerAvatarFileId?: string | null;
      callType: "VOICE" | "VIDEO";
      callerName: string;
      callerDesignation?: string | null;
      callerAvatarFileId?: string | null;
    }) => {
      if (activeCallRef.current || incomingCallRef.current) {
        push("Finish your current call first.", "err");
        return;
      }
      if (!socketRef.current || !connected) {
        push("Real-time connection is unavailable. Please wait for reconnection.", "err");
        return;
      }
      try {
        await acquireMedia(input.callType);
      } catch (err) {
        push(
          err instanceof Error
            ? err.message
            : "Microphone or camera permission was denied.",
          "err",
        );
        return;
      }

      const callId = generateUniqueId();
      const nextCall: ActiveCall = {
        callId,
        conversationId: input.conversationId,
        peerUserId: input.peerUserId,
        peerName: input.peerName,
        peerDesignation: input.peerDesignation,
        peerAvatarFileId: input.peerAvatarFileId,
        callType: input.callType,
        direction: "OUTGOING",
        phase: "RINGING",
        startedAtMs: null,
      };
      setActiveCall(nextCall);
      setConnQuality("Ringing");

      socketRef.current.emit("call:initiate", {
        callId,
        conversationId: input.conversationId,
        targetUserId: input.peerUserId,
        callType: input.callType,
        callerName: input.callerName,
        callerDesignation: input.callerDesignation || null,
        callerAvatarFileId: input.callerAvatarFileId || null,
      });

      ringTimerRef.current = setTimeout(() => {
        const cur = activeCallRef.current;
        if (cur?.callId === callId && cur.phase === "RINGING") {
          socketRef.current?.emit("call:cancel", { callId, targetUserId: input.peerUserId });
          void persistCallOutcome(cur, "MISSED");
          push("No answer from recipient.", "err");
          cleanupMediaAndPc();
        }
      }, 35_000);
    },
    [acquireMedia, cleanupMediaAndPc, connected, persistCallOutcome, push],
  );

  async function acceptIncomingCall() {
    if (!incomingCall || !socketRef.current) return;
    const inc = incomingCall;
    setIncomingCall(null);
    try {
      await acquireMedia(inc.callType);
      setActiveCall({
        callId: inc.callId,
        conversationId: inc.conversationId,
        peerUserId: inc.callerUserId,
        peerName: inc.callerName,
        peerDesignation: inc.callerDesignation,
        peerAvatarFileId: inc.callerAvatarFileId,
        callType: inc.callType,
        direction: "INCOMING",
        phase: "CONNECTING",
        startedAtMs: null,
      });
      await createPeerConnection(inc.callId, inc.callerUserId);
      if (pcRef.current && localStreamRef.current) {
        for (const track of localStreamRef.current.getTracks()) {
          pcRef.current.addTrack(track, localStreamRef.current);
        }
      }
      socketRef.current.emit("call:accept", { callId: inc.callId, targetUserId: inc.callerUserId });
    } catch (err) {
      socketRef.current.emit("call:decline", { callId: inc.callId, targetUserId: inc.callerUserId });
      push(err instanceof Error ? err.message : "Microphone/camera permission denied.", "err");
      cleanupMediaAndPc();
    }
  }

  function declineIncomingCall() {
    if (!incomingCall) return;
    socketRef.current?.emit("call:decline", {
      callId: incomingCall.callId,
      targetUserId: incomingCall.callerUserId,
    });
    setIncomingCall(null);
  }

  async function endCurrentCall() {
    const cur = activeCallRef.current;
    if (!cur) return;
    if (cur.phase === "RINGING" && cur.direction === "OUTGOING") {
      socketRef.current?.emit("call:cancel", { callId: cur.callId, targetUserId: cur.peerUserId });
      await persistCallOutcome(cur, "MISSED");
    } else {
      socketRef.current?.emit("call:end", { callId: cur.callId, targetUserId: cur.peerUserId });
      if (cur.phase === "CONNECTED") {
        await persistCallOutcome(cur, "COMPLETED");
      }
    }
    cleanupMediaAndPc();
  }

  function toggleMute() {
    const stream = localStreamRef.current;
    if (!stream) return;
    const next = !muted;
    for (const t of stream.getAudioTracks()) {
      t.enabled = !next;
    }
    setMuted(next);
  }

  function toggleCamera() {
    const stream = localStreamRef.current;
    if (!stream) return;
    const next = !cameraOff;
    for (const t of stream.getVideoTracks()) {
      t.enabled = !next;
    }
    setCameraOff(next);
  }

  async function switchCamera() {
    const stream = localStreamRef.current;
    if (!stream || !navigator.mediaDevices?.enumerateDevices) return;
    const devices = await navigator.mediaDevices.enumerateDevices().catch(() => []);
    const cams = devices.filter((d) => d.kind === "videoinput");
    if (cams.length < 2) {
      push("Only one camera device detected.", "err");
      return;
    }
    const currentTrack = stream.getVideoTracks()[0];
    const currentId = currentTrack?.getSettings().deviceId;
    const nextCam = cams.find((c) => c.deviceId !== currentId) || cams[0];
    const newStream = await navigator.mediaDevices.getUserMedia({
      video: { deviceId: { exact: nextCam.deviceId } },
    });
    const newTrack = newStream.getVideoTracks()[0];
    if (newTrack && pcRef.current) {
      const sender = pcRef.current.getSenders().find((s) => s.track?.kind === "video");
      if (sender) await sender.replaceTrack(newTrack);
      currentTrack?.stop();
      stream.removeTrack(currentTrack);
      stream.addTrack(newTrack);
      if (localVideoRef.current) localVideoRef.current.srcObject = stream;
    }
  }

  async function changeAudioOutput(sinkId: string) {
    setSelectedSinkId(sinkId);
    const el = remoteAudioRef.current as (HTMLAudioElement & { setSinkId?: (id: string) => Promise<void> }) | null;
    if (el?.setSinkId) {
      await el.setSinkId(sinkId).catch(() => {});
    }
  }

  return (
    <RealtimeCallContext.Provider
      value={{
        socket,
        connected,
        reconnecting,
        presence,
        doctorAvailability,
        queryPresence,
        startCall,
        inCall: Boolean(activeCall || incomingCall),
      }}
    >
      {children}

      {/* Hidden audio element for voice/video remote audio */}
      <audio ref={remoteAudioRef} autoPlay playsInline className="hidden" />

      {/* Global Incoming Call Modal */}
      {incomingCall ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="incoming-call-title"
          className="fixed inset-0 z-[70] flex items-center justify-center bg-[#0F172A]/70 p-4 backdrop-blur-xs animate-in fade-in duration-150"
        >
          <div className="w-full max-w-sm rounded-3xl border border-[#FECDD3] bg-white p-6 text-center shadow-2xl animate-in zoom-in-95 duration-150">
            <div className="relative mx-auto flex h-20 w-20 items-center justify-center">
              <span className="absolute inset-0 rounded-full bg-[#F43F5E]/20 animate-ping" />
              {incomingCall.callerAvatarFileId ? (
                <img
                  src={`/api/files/${incomingCall.callerAvatarFileId}`}
                  alt={incomingCall.callerName}
                  className="relative h-20 w-20 rounded-full border-2 border-[#F43F5E] object-cover"
                />
              ) : (
                <span className="relative grid h-20 w-20 place-items-center rounded-full bg-[#0F172A] text-xl font-extrabold text-white">
                  {initialsOf(incomingCall.callerName)}
                </span>
              )}
            </div>
            <p className="mt-4 text-xs font-bold uppercase tracking-wider text-[#F43F5E]">
              {incomingCall.callType === "VIDEO" ? "Incoming Video Call" : "Incoming Voice Call"}
            </p>
            <h2 id="incoming-call-title" className="mt-1 text-xl font-extrabold text-[#0F172A]">
              {incomingCall.callerName}
            </h2>
            {incomingCall.callerDesignation ? (
              <p className="mt-0.5 text-xs font-semibold text-[#E11D48]">{incomingCall.callerDesignation}</p>
            ) : null}
            <p className="mt-1 text-xs text-[#64748B]">Ringing…</p>

            <div className="mt-6 grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={declineIncomingCall}
                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-[#DC2626] px-4 text-xs font-bold text-white transition hover:bg-red-700"
              >
                <PhoneOff className="h-4 w-4" />
                <span>Decline</span>
              </button>
              <button
                type="button"
                onClick={() => void acceptIncomingCall()}
                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-[#059669] px-4 text-xs font-bold text-white transition hover:bg-[#047857]"
              >
                <PhoneCall className="h-4 w-4" />
                <span>Accept</span>
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* Active Call Interface */}
      {activeCall ? (
        minimized ? (
          <div className="fixed bottom-4 right-4 z-[65] flex items-center gap-3 rounded-2xl border border-[#FECDD3] bg-[#0F172A] px-4 py-3 text-white shadow-2xl">
            <div className="min-w-0">
              <p className="truncate text-xs font-bold">{activeCall.peerName}</p>
              <p className="text-[11px] text-[#FECDD3]">
                {activeCall.phase === "CONNECTED" ? formatDuration(elapsedSec) : activeCall.phase}
              </p>
            </div>
            <button
              type="button"
              onClick={toggleMute}
              aria-label={muted ? "Unmute" : "Mute"}
              className={`rounded-xl p-2 ${muted ? "bg-rose-600" : "bg-white/10"}`}
            >
              {muted ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={() => setMinimized(false)}
              aria-label="Restore call window"
              className="rounded-xl bg-white/10 p-2"
            >
              <Maximize2 className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => void endCurrentCall()}
              aria-label="End call"
              className="rounded-xl bg-[#DC2626] p-2"
            >
              <PhoneOff className="h-4 w-4" />
            </button>
          </div>
        ) : (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Active consultation call"
            className="fixed inset-0 z-[65] flex items-center justify-center bg-[#0F172A]/85 p-3 backdrop-blur-sm sm:p-6"
          >
            <div
              className={`flex flex-col overflow-hidden rounded-3xl border border-white/15 bg-[#0F172A] text-white shadow-2xl ${
                fullscreen ? "h-full w-full" : "w-full max-w-3xl max-h-[90vh]"
              }`}
            >
              {/* Call Top Bar */}
              <div className="flex items-center justify-between border-b border-white/10 px-5 py-3.5">
                <div className="flex items-center gap-3 min-w-0">
                  <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-extrabold">{activeCall.peerName}</p>
                    <p className="text-[11px] text-slate-300">
                      {activeCall.peerDesignation ? `${activeCall.peerDesignation} · ` : ""}
                      {activeCall.callType === "VIDEO" ? "Video Call" : "Voice Call"} ·{" "}
                      {activeCall.phase === "CONNECTED" ? formatDuration(elapsedSec) : connQuality}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    aria-label="Minimize call"
                    onClick={() => setMinimized(true)}
                    className="rounded-xl bg-white/10 p-2 hover:bg-white/20"
                  >
                    <Minimize2 className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    aria-label={fullscreen ? "Exit full screen" : "Full screen"}
                    onClick={() => setFullscreen((v) => !v)}
                    className="rounded-xl bg-white/10 p-2 hover:bg-white/20"
                  >
                    <Maximize2 className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {/* Media Stage */}
              <div className="relative flex flex-1 min-h-[280px] items-center justify-center bg-[#0B1120] p-4">
                {activeCall.callType === "VIDEO" ? (
                  <>
                    <video
                      ref={remoteVideoRef}
                      autoPlay
                      playsInline
                      className="h-full max-h-[60vh] w-full rounded-2xl object-cover"
                    />
                    <div className="absolute bottom-4 right-4 h-28 w-24 overflow-hidden rounded-2xl border-2 border-[#F43F5E] bg-[#0F172A] shadow-lg sm:h-36 sm:w-44">
                      {cameraOff ? (
                        <div className="grid h-full w-full place-items-center text-xs font-bold text-slate-300">
                          Camera Off
                        </div>
                      ) : (
                        <video
                          ref={localVideoRef}
                          autoPlay
                          muted
                          playsInline
                          className="h-full w-full object-cover"
                        />
                      )}
                    </div>
                  </>
                ) : (
                  <div className="text-center space-y-3 py-8">
                    {activeCall.peerAvatarFileId ? (
                      <img
                        src={`/api/files/${activeCall.peerAvatarFileId}`}
                        alt={activeCall.peerName}
                        className="mx-auto h-24 w-24 rounded-full border-2 border-[#F43F5E] object-cover"
                      />
                    ) : (
                      <span className="mx-auto grid h-24 w-24 place-items-center rounded-full bg-[#F43F5E] text-2xl font-extrabold text-white">
                        {initialsOf(activeCall.peerName)}
                      </span>
                    )}
                    <p className="text-lg font-bold">{activeCall.peerName}</p>
                    {activeCall.peerDesignation ? (
                      <p className="text-xs font-semibold text-[#FECDD3]">{activeCall.peerDesignation}</p>
                    ) : null}
                    <p className="text-xs text-slate-300">
                      {activeCall.phase === "CONNECTED" ? formatDuration(elapsedSec) : `${activeCall.phase}…`}
                    </p>
                  </div>
                )}
              </div>

              {/* Call Controls */}
              <div className="flex flex-wrap items-center justify-center gap-3 border-t border-white/10 bg-[#0F172A] px-5 py-4">
                <button
                  type="button"
                  onClick={toggleMute}
                  aria-label={muted ? "Unmute microphone" : "Mute microphone"}
                  title={muted ? "Unmute microphone" : "Mute microphone"}
                  className={`inline-flex h-12 w-12 items-center justify-center rounded-full transition ${
                    muted ? "bg-[#F43F5E] text-white" : "bg-white/10 text-white hover:bg-white/20"
                  }`}
                >
                  {muted ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
                </button>

                {activeCall.callType === "VIDEO" ? (
                  <>
                    <button
                      type="button"
                      onClick={toggleCamera}
                      aria-label={cameraOff ? "Turn camera on" : "Turn camera off"}
                      title={cameraOff ? "Turn camera on" : "Turn camera off"}
                      className={`inline-flex h-12 w-12 items-center justify-center rounded-full transition ${
                        cameraOff ? "bg-[#F43F5E] text-white" : "bg-white/10 text-white hover:bg-white/20"
                      }`}
                    >
                      {cameraOff ? <VideoOff className="h-5 w-5" /> : <Video className="h-5 w-5" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => void switchCamera()}
                      aria-label="Switch camera"
                      title="Switch camera"
                      className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20"
                    >
                      <SwitchCamera className="h-5 w-5" />
                    </button>
                  </>
                ) : null}

                {audioOutputs.length > 1 ? (
                  <label className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-2 text-xs">
                    <Volume2 className="h-4 w-4" />
                    <select
                      aria-label="Audio output device"
                      value={selectedSinkId}
                      onChange={(e) => void changeAudioOutput(e.target.value)}
                      className="bg-transparent text-xs text-white focus:outline-none"
                    >
                      {audioOutputs.map((d) => (
                        <option key={d.deviceId} value={d.deviceId} className="text-[#0F172A]">
                          {d.label || "Speaker"}
                        </option>
                      ))}
                    </select>
                  </label>
                ) : null}

                <button
                  type="button"
                  onClick={() => void endCurrentCall()}
                  aria-label="End call"
                  title="End call"
                  className="inline-flex h-12 items-center gap-2 rounded-full bg-[#DC2626] px-6 text-xs font-bold text-white transition hover:bg-red-700"
                >
                  <Phone className="h-4 w-4 rotate-[135deg]" />
                  <span>End Call</span>
                </button>
              </div>
            </div>
          </div>
        )
      ) : null}
    </RealtimeCallContext.Provider>
  );
}
