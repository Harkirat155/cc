import React, { useEffect, useRef, useCallback, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import LobbyView from './components/LobbyView';
import NoSignal from './components/NoSignal';
import useOnline from './hooks/useOnline';
import useOpponent from './hooks/useOpponent';
import useSocketGame from './hooks/useSocketGame';
import { tally } from './lib/tally';
import '@shared/games/index.js';
import { get as getGameRules } from '@shared/games/registry.js';
import { getGamePalette } from './components/games/palette';
import { markAgentInvite } from './lib/agentInvite';

/**
 * Lobby Page - Matchmaking lobby container
 * Single Responsibility: Connect LobbyView to game hooks and handle routing
 * Uses the centralized display name from useSocketGame
 * Follows Dependency Inversion - depends on abstractions (hooks) not concrete implementations
 */
const Lobby = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const {
    gameState,
    lobbyQueue,
    isInLobby,
    joinLobby,
    leaveLobby,
    createRoom,
    message,
    socketId,
    roomId,
    displayName,
    connectionState,
  } = useSocketGame();

  const online = useOnline();
  const { setOpponent } = useOpponent();
  const hasJoinedRef = useRef(false);
  const [friendError, setFriendError] = useState(null);
  const [friendAttempt, setFriendAttempt] = useState(0);
  const [pendingAgentInvite, setPendingAgentInvite] = useState(false);
  const pendingAgentSnapshotRef = useRef(null);
  const friendBaselineMsgRef = useRef(message);
  const preferredGameId = useMemo(() => {
    const requested = searchParams.get('game') || gameState?.gameId || 'ttt';
    const normalized = requested.trim().toLowerCase();
    try {
      getGameRules(normalized);
      return normalized;
    } catch {
      return 'ttt';
    }
  }, [gameState?.gameId, searchParams]);

  // Auto-join lobby on mount with generated name
  useEffect(() => {
    if (!hasJoinedRef.current && !isInLobby && displayName) {
      hasJoinedRef.current = true;
      
      joinLobby(displayName, preferredGameId).catch((err) => {
        hasJoinedRef.current = false;
        console.error('Failed to join lobby:', err);
      });
    }
  }, [displayName, isInLobby, joinLobby, preferredGameId]);

  // Leave lobby on unmount
  useEffect(() => {
    return () => {
      if (hasJoinedRef.current && isInLobby) {
        leaveLobby();
      }
    };
  }, [isInLobby, leaveLobby]);

  // Auto-redirect to game when matched
  useEffect(() => {
    if (roomId && !isInLobby) {
      navigate(`/room/${roomId}`, { replace: true });
    }
  }, [roomId, isInLobby, navigate]);

  // Handle manual leave
  const handleLeaveLobby = useCallback(() => {
    hasJoinedRef.current = false;
    leaveLobby().then(() => {
      navigate('/', { replace: true });
    });
  }, [leaveLobby, navigate]);

  // Join another player's waiting room. Stays marked as joined so the
  // auto-join effect does not re-queue us while we leave; one navigation only.
  const handleJoinRoom = useCallback((targetId) => {
    hasJoinedRef.current = true;
    const go = () => navigate(`/room/${encodeURIComponent(targetId)}`);
    leaveLobby().then(go, go);
  }, [leaveLobby, navigate]);

  useEffect(() => {
    if (!friendAttempt) return undefined;
    if (roomId) {
      setFriendAttempt(0);
      return undefined;
    }
    if (
      typeof message === 'string' &&
      message !== friendBaselineMsgRef.current &&
      !message.startsWith('Room ')
    ) {
      setFriendError('Could not make a room. Try again.');
      setFriendAttempt(0);
      setPendingAgentInvite(false);
      return undefined;
    }
    const timer = window.setTimeout(() => {
      setFriendError('Could not make a room. Try again.');
      setFriendAttempt(0);
      setPendingAgentInvite(false);
    }, 8000);
    return () => window.clearTimeout(timer);
  }, [friendAttempt, message, roomId]);

  useEffect(() => {
    if (!pendingAgentInvite || !roomId) return undefined;
    if (roomId === pendingAgentSnapshotRef.current) return undefined;
    markAgentInvite(roomId);
    setPendingAgentInvite(false);
    return undefined;
  }, [pendingAgentInvite, roomId]);

  const handlePlayComputer = useCallback(() => {
    hasJoinedRef.current = false;
    setFriendAttempt(0);
    setFriendError(null);
    setPendingAgentInvite(false);
    leaveLobby(); // fire and forget: the local game never waits on the network
    setOpponent({ mode: 'computer' });
    navigate(preferredGameId === 'ttt' ? '/' : `/?game=${preferredGameId}`);
  }, [leaveLobby, navigate, preferredGameId, setOpponent]);

  const handlePlayFriend = useCallback(async () => {
    hasJoinedRef.current = true;
    setFriendError(null);
    setPendingAgentInvite(false);
    friendBaselineMsgRef.current = message;
    setFriendAttempt((n) => n + 1);
    await leaveLobby();
    tally('cc', 'lobby_public');
    createRoom(preferredGameId, { listPublicly: true });
  }, [createRoom, leaveLobby, message, preferredGameId]);

  const handlePlayAgent = useCallback(async () => {
    hasJoinedRef.current = true;
    setFriendError(null);
    pendingAgentSnapshotRef.current = roomId;
    setPendingAgentInvite(true);
    friendBaselineMsgRef.current = message;
    setFriendAttempt((n) => n + 1);
    await leaveLobby();
    createRoom(preferredGameId);
  }, [createRoom, leaveLobby, message, preferredGameId, roomId]);

  const glowClass = getGamePalette(preferredGameId).p1.glow;

  return (
    <div className="relative flex min-h-screen flex-col overflow-hidden bg-background text-foreground font-sans selection:bg-foreground/10">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden"
      >
        <div
          className={`h-[60vw] w-[60vw] rounded-full opacity-[0.04] blur-[100px] transition-colors duration-1000 ${glowClass}`}
        />
      </div>
      <main className="relative z-10 flex flex-1 flex-col items-center justify-center gap-4 px-4 py-8">
        {!online && <NoSignal onPlay={handlePlayComputer}>The lobby needs a connection.</NoSignal>}
        <p className="max-w-2xl text-center text-xs text-foreground/55">Play a friend here makes a public room. Players in Find Match can join too.</p>
        <LobbyView
          lobbyQueue={lobbyQueue}
          isInLobby={isInLobby}
          onLeaveLobby={handleLeaveLobby}
          onJoinRoom={handleJoinRoom}
          socketId={socketId}
          displayName={displayName}
          connectionState={connectionState}
          preferredGameId={preferredGameId}
          onComputer={handlePlayComputer}
          onFriend={handlePlayFriend}
          onAgent={handlePlayAgent}
          online={online}
          friendError={friendError}
          ownRoomId={roomId}
        />
      </main>
    </div>
  );
};

export default Lobby;
