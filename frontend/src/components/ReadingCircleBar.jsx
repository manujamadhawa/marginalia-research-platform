import { useEffect, useState, useRef } from 'react';
import { io } from 'socket.io-client';
import { Users, Radio, Crown, UserPlus, Feather, LogOut } from 'lucide-react';
import { apiRequest } from '../api/client.js';
import { useMarginaliaStore } from '../store/useMarginaliaStore.js';
import { toRoman } from '../utils/romanNumerals.js';

const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || 'http://localhost:3001';

export default function ReadingCircleBar({
  documentId,
  currentPage,
  currentPassageId,
  totalPages,
  onSyncNavigate,
  onPeerPresenceChange
}) {
  const {
    user,
    applyRemoteAnnotationCreated,
    applyRemoteAnnotationUpdated,
    applyRemoteAnnotationDeleted
  } = useMarginaliaStore();

  const [inCircle, setInCircle] = useState(false);
  const [isLeader, setIsLeader] = useState(false);
  const [followLeader, setFollowLeader] = useState(true);
  const [participants, setParticipants] = useState([]);
  const [simulatedPeer, setSimulatedPeer] = useState(null);
  const [popoverOpen, setPopoverOpen] = useState(false);
  const [sessionInfo, setSessionInfo] = useState(null);

  const socketRef = useRef(null);
  const popRef = useRef(null);

  // Close popover on outside click
  useEffect(() => {
    if (!popoverOpen) return;
    const onDocClick = (e) => {
      if (popRef.current && !popRef.current.contains(e.target)) {
        setPopoverOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, [popoverOpen]);

  // Connect Socket.io for live annotation sync + reading circle presence
  useEffect(() => {
    if (!documentId) return;

    const socket = io(SOCKET_URL, { transports: ['websocket', 'polling'] });
    socketRef.current = socket;

    // Join room passively for live annotation updates
    if (user) {
      socket.emit('circle:join', {
        documentId,
        user,
        currentPage,
        isLeader: false
      });
    }

    socket.on('circle:presence', ({ documentId: evDocId, participants: list }) => {
      if (Number(evDocId) !== Number(documentId)) return;
      setParticipants(list || []);
    });

    socket.on('circle:sync-state', (payload) => {
      if (Number(payload.documentId) !== Number(documentId)) return;
      if (followLeader && !isLeader) {
        onSyncNavigate?.(payload.activePage, payload.scrollRatio);
      }
    });

    socket.on('circle:session-started', ({ session }) => {
      setSessionInfo(session);
    });

    socket.on('circle:session-ended', () => {
      setSessionInfo(null);
      setIsLeader(false);
    });

    socket.on('annotation:created', (ann) => applyRemoteAnnotationCreated(ann));
    socket.on('annotation:updated', (ann) => applyRemoteAnnotationUpdated(ann));
    socket.on('annotation:replied', ({ annotation }) => {
      if (annotation) applyRemoteAnnotationUpdated(annotation);
    });
    socket.on('annotation:deleted', ({ id }) => applyRemoteAnnotationDeleted(id));

    apiRequest(`/reading-sessions/${documentId}`)
      .then((res) => {
        if (res.session) setSessionInfo(res.session);
        if (res.participants) setParticipants(res.participants);
      })
      .catch(() => {});

    return () => {
      socket.emit('circle:leave', { documentId });
      socket.disconnect();
      socketRef.current = null;
    };
  }, [documentId, user?.id]);

  // Broadcast folio & passage changes when in circle or leading
  useEffect(() => {
    if (!socketRef.current || !documentId || !user) return;
    if (isLeader) {
      socketRef.current.emit('circle:sync-state', {
        documentId,
        activePage: currentPage,
        scrollRatio: 0,
        isLeader: true
      });
    } else {
      socketRef.current.emit('circle:focus-passage', {
        documentId,
        passageId: currentPassageId,
        pageNumber: currentPage
      });
    }
  }, [documentId, currentPage, currentPassageId, isLeader, user?.id]);

  // Merge real participants + optional simulated peer scholar
  const combinedParticipants = simulatedPeer
    ? [...participants, simulatedPeer]
    : participants;

  useEffect(() => {
    onPeerPresenceChange?.(combinedParticipants);
  }, [participants, simulatedPeer]);

  const handleJoinOrStart = async () => {
    if (!inCircle) {
      try {
        const res = await apiRequest('/reading-sessions', {
          method: 'POST',
          body: JSON.stringify({ document_id: documentId, active_page: currentPage })
        });
        setSessionInfo(res.session);
      } catch {
        // Guests can still join the Socket.io room as observers
      }
      setInCircle(true);
      const shouldLead = user?.role !== 'guest' && !combinedParticipants.some((p) => p.isLeader);
      setIsLeader(shouldLead);
      socketRef.current?.emit('circle:join', {
        documentId,
        user,
        currentPage,
        isLeader: shouldLead
      });
    } else {
      setPopoverOpen((v) => !v);
    }
  };

  const handleToggleLead = () => {
    if (user?.role === 'guest') return;
    const nextLead = !isLeader;
    setIsLeader(nextLead);
    if (nextLead) setFollowLeader(false);
    socketRef.current?.emit('circle:sync-state', {
      documentId,
      activePage: currentPage,
      scrollRatio: 0,
      isLeader: nextLead
    });
  };

  const handleLeaveCircle = () => {
    setInCircle(false);
    setIsLeader(false);
    setPopoverOpen(false);
  };

  const handleSimulatePeer = () => {
    if (simulatedPeer) {
      setSimulatedPeer(null);
      return;
    }
    const peerPage = Math.min(totalPages, currentPage === 1 ? 2 : 1);
    setSimulatedPeer({
      socketId: 'sim-peer-arjuna',
      userId: -99,
      displayName: 'Prof. Arjuna Silva (Sim)',
      role: 'reviewer',
      avatarColor: '#2F5D46',
      currentPage: peerPage,
      isLeader: !isLeader,
      focusPassageId: currentPassageId
    });
    setInCircle(true);
  };

  const handleSimulatePeerPageTurn = () => {
    if (!simulatedPeer) return;
    const nextPage = simulatedPeer.currentPage >= totalPages ? 1 : simulatedPeer.currentPage + 1;
    setSimulatedPeer((prev) => (prev ? { ...prev, currentPage: nextPage, isLeader: true } : null));
    if (followLeader && !isLeader) {
      onSyncNavigate?.(nextPage, 0);
    }
  };

  const activeLeader = combinedParticipants.find((p) => p.isLeader);

  return (
    <div ref={popRef} className="relative flex flex-wrap items-center gap-2">
      {/* Join / Active Reading Circle Pill */}
      <button
        type="button"
        onClick={handleJoinOrStart}
        className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-sm border text-xs font-display transition-all cursor-pointer ${
          inCircle || sessionInfo
            ? 'bg-[#2A4D9B] text-[#F7F0DE] border-[#C9A227] shadow-sm'
            : 'bg-[#F7F0DE] text-[#2B2118] border-[#7A6A55]/40 hover:border-[#2A4D9B]'
        }`}
      >
        <Radio
          className={`w-3.5 h-3.5 ${
            inCircle || sessionInfo ? 'text-[#C9A227] animate-pulse' : 'text-[#2A4D9B]'
          }`}
        />
        <span>{inCircle ? 'Reading Circle Live' : 'Join Reading Circle'}</span>
        {combinedParticipants.length > 0 && (
          <span className="ml-0.5 px-1.5 py-0.2 rounded-full bg-[#F7F0DE]/20 text-[10px]">
            {combinedParticipants.length}
          </span>
        )}
      </button>

      {/* Live Presence Quill Badges */}
      {combinedParticipants.length > 0 && (
        <div className="flex items-center -space-x-1.5">
          {combinedParticipants.slice(0, 5).map((p) => (
            <div
              key={p.socketId}
              title={`${p.displayName} (${p.role}) — Folio ${toRoman(p.currentPage)}${
                p.isLeader ? ' · Circle Leader' : ''
              }`}
              onClick={() => setPopoverOpen(true)}
              className="w-7 h-7 rounded-full border-2 border-[#F7F0DE] flex items-center justify-center text-[#F7F0DE] text-[11px] font-display font-semibold shadow-xs cursor-pointer relative"
              style={{ backgroundColor: p.avatarColor || '#7A6A55' }}
            >
              <Feather className="w-3 h-3" />
              {p.isLeader && (
                <Crown className="w-2.5 h-2.5 text-[#C9A227] fill-[#C9A227] absolute -top-1.5 -right-1" />
              )}
            </div>
          ))}
        </div>
      )}

      {/* Circle Controls Popover */}
      {popoverOpen && (
        <div className="absolute right-0 top-full mt-2 w-80 vellum-card double-rule-border p-4 z-50 space-y-3.5 shadow-xl">
          <div className="flex items-center justify-between border-b border-[#7A6A55]/25 pb-2">
            <div>
              <p className="running-header text-[10px]">Synchronized Seminar</p>
              <h4 className="font-display text-lg font-semibold text-[#2B2118] flex items-center gap-1.5">
                <Users className="w-4 h-4 text-[#2A4D9B]" />
                <span>Live Reading Circle</span>
              </h4>
            </div>
            {inCircle && (
              <button
                type="button"
                onClick={handleLeaveCircle}
                title="Leave Reading Circle"
                className="text-[11px] font-display text-[#9E3B2E] hover:underline inline-flex items-center gap-1 cursor-pointer"
              >
                <LogOut className="w-3 h-3" />
                <span>Leave</span>
              </button>
            )}
          </div>

          {/* Lead vs Follow Controls */}
          <div className="space-y-2">
            {user?.role !== 'guest' && (
              <button
                type="button"
                onClick={handleToggleLead}
                className={`w-full py-1.5 px-3 rounded-sm border text-xs font-display flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                  isLeader
                    ? 'bg-[#C9A227]/25 border-[#C9A227] text-[#2B2118] font-semibold'
                    : 'bg-[#EFE4CC] border-[#7A6A55]/35 text-[#2B2118] hover:bg-[#E6D7B8]'
                }`}
              >
                <Crown className="w-3.5 h-3.5 text-[#9E3B2E]" />
                <span>{isLeader ? 'Leading Circle (Broadcasting)' : 'Lead Circle'}</span>
              </button>
            )}

            {!isLeader && (
              <label className="flex items-center justify-between p-2 bg-[#EFE4CC]/70 rounded-sm border border-[#7A6A55]/25 cursor-pointer">
                <span className="text-xs font-display text-[#2B2118]">
                  Follow Leader {activeLeader ? `(${activeLeader.displayName.split(' ')[0]})` : ''}
                </span>
                <input
                  type="checkbox"
                  checked={followLeader}
                  onChange={(e) => setFollowLeader(e.target.checked)}
                  className="accent-[#2A4D9B] w-4 h-4 cursor-pointer"
                />
              </label>
            )}
          </div>

          {/* Active Scholars List */}
          <div className="space-y-1.5 max-h-36 overflow-y-auto">
            <p className="running-header text-[10px]">Scholars in Codex ({combinedParticipants.length})</p>
            {combinedParticipants.map((p) => (
              <div
                key={p.socketId}
                className="flex items-center justify-between text-xs py-1 border-b border-[#7A6A55]/15 last:border-0"
              >
                <div className="flex items-center gap-2 truncate">
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: p.avatarColor || '#7A6A55' }}
                  />
                  <span className="font-display font-medium text-[#2B2118] truncate">
                    {p.displayName}
                  </span>
                  {p.isLeader && (
                    <span className="text-[9px] px-1 py-0.2 bg-[#C9A227]/30 text-[#2B2118] rounded-xs">
                      Leader
                    </span>
                  )}
                </div>
                <span className="text-[11px] font-display text-[#7A6A55] shrink-0">
                  Folio {toRoman(p.currentPage)}
                </span>
              </div>
            ))}
          </div>

          {/* 1-Click Demo Simulator */}
          <div className="pt-2 border-t border-[#7A6A55]/25 space-y-1.5">
            <button
              type="button"
              onClick={handleSimulatePeer}
              className="w-full py-1.5 px-2.5 bg-[#EFE4CC] hover:bg-[#E6D7B8] border border-[#7A6A55]/35 rounded-sm text-xs font-display text-[#2B2118] flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <UserPlus className="w-3.5 h-3.5 text-[#2F5D46]" />
              <span>{simulatedPeer ? 'Remove Simulated Peer' : 'Simulate Peer Scholar'}</span>
            </button>
            {simulatedPeer && (
              <button
                type="button"
                onClick={handleSimulatePeerPageTurn}
                className="w-full py-1 px-2.5 bg-[#2A4D9B]/10 hover:bg-[#2A4D9B]/20 border border-[#2A4D9B]/35 rounded-sm text-[11px] font-display text-[#2A4D9B] cursor-pointer"
              >
                Simulate Peer Turning Folio →
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
