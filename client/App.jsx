import React, { useState, useEffect, useRef, useCallback } from 'react';
import { BrowserRouter as Router, Routes, Route, useNavigate, useLocation } from 'react-router-dom';
import { MessageSquare, Video, Phone, Users, Send, LogOut, Smile, X, PhoneOff, Link as LinkIcon, Search, Image, Trash2, MoreHorizontal, Moon, Sun } from 'lucide-react';
import { io } from 'socket.io-client';
import { motion, AnimatePresence } from 'framer-motion';
import Peer from 'peerjs';
import {
  EncryptedText, StatefulButton, MovingBorder, StarsBackground, ShootingStars,
  TypingIndicator, InviteLink, EmojiPicker, ReactionPicker, MessageReactions,
  ThemeToggle, SearchMessages, ImagePreview, useNotificationSound
} from './UIComponents';

const socket = io(import.meta.env.PROD ? window.location.origin : 'http://localhost:5000');

const VideoCallModal = ({ isOpen, onClose, stream, remoteStreams, myName, onHangUp }) => {
  if (!isOpen) return null;
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="call-overlay">
      <div className="glass-card call-container">
        <div className="call-header"><h3>Group Meeting</h3><button className="icon-btn" onClick={onHangUp}><X /></button></div>
        <div className="video-grid">
          <div className="video-box my-video"><video ref={el => { if (el) el.srcObject = stream }} autoPlay muted playsInline /><span className="name-tag">{myName} (You)</span></div>
          {remoteStreams.map((rs, idx) => (<div key={idx} className="video-box"><video ref={el => { if (el) el.srcObject = rs.stream }} autoPlay playsInline /><span className="name-tag">{rs.name}</span></div>))}
          {remoteStreams.length === 0 && <div className="video-box placeholder"><p>Waiting for others...</p></div>}
        </div>
        <div className="call-controls"><button className="control-btn hangup" onClick={onHangUp}><PhoneOff /></button></div>
      </div>
    </motion.div>
  );
};

const Login = ({ setUser }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const queryParams = new URLSearchParams(location.search);
  const [name, setName] = useState('');
  const [room, setRoom] = useState(queryParams.get('room') || 'Global');

  const handleJoin = async () => {
    return new Promise((resolve) => {
      setTimeout(() => {
        if (name.trim()) {
          setUser({ name, room });
          navigate('/chat');
        }
        resolve();
      }, 500);
    });
  };

  return (
    <div className="login-container">
      <StarsBackground />
      <ShootingStars />
      <motion.div initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} className="glass-card login-card" style={{ position: 'relative', zIndex: 10 }}>
        <div className="logo-section">
          <motion.div animate={{ rotate: 360 }} transition={{ duration: 25, repeat: Infinity, ease: "linear" }} className="logo-glow"><MessageSquare size={48} color="var(--primary)" /></motion.div>
          <h1><EncryptedText text="CHITCHATTY" revealDelayMs={80} /></h1>
          <p className="subtitle">Premium Space for Seamless Ideas</p>
        </div>
        <div className="login-form">
          <div className="input-group"><label>Your Name</label><input type="text" className="premium-input" placeholder="Enter your name..." value={name} onChange={(e) => setName(e.target.value)} required /></div>
          <div className="input-group"><label>Room ID</label><input type="text" className="premium-input" placeholder="Global" value={room} onChange={(e) => setRoom(e.target.value)} /></div>
          <MovingBorder borderRadius="14px" className="w-full"><StatefulButton onClick={handleJoin} className="w-full join-btn">Join Chat</StatefulButton></MovingBorder>
        </div>
      </motion.div>
      <style>{`
        .login-container { height: 100vh; display: flex; align-items: center; justify-content: center; padding: 20px; overflow: hidden; position: relative; }
        .login-card { padding: 50px 40px; width: 100%; max-width: 420px; text-align: center; }
        .logo-glow { filter: drop-shadow(0 0 10px var(--primary-glow)); margin-bottom: 20px; }
        .logo-section h1 { font-size: 2.2rem; margin-bottom: 10px; font-family: 'Orbitron'; letter-spacing: 4px; background: linear-gradient(to right, var(--primary), #fff); -webkit-background-clip: text; -webkit-text-fill-color: transparent; }
        .subtitle { color: var(--nude-light); opacity: 0.6; font-size: 0.9rem; margin-bottom: 35px; }
        .input-group { text-align: left; margin-bottom: 20px; }
        .input-group label { display: block; margin-bottom: 8px; font-size: 0.75rem; color: var(--nude-light); opacity: 0.7; text-transform: uppercase; letter-spacing: 1px; }
        .join-btn { background: transparent !important; color: white !important; font-size: 1rem; letter-spacing: 1px; }
        .w-full { width: 100%; }
      `}</style>
    </div>
  );
};

const ChatApp = ({ user }) => {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [onlineUsers, setOnlineUsers] = useState([]);
  const [typingUsers, setTypingUsers] = useState([]);
  const [isCallOpen, setIsCallOpen] = useState(false);
  const [showInvite, setShowInvite] = useState(false);
  const [myStream, setMyStream] = useState(null);
  const [remoteStreams, setRemoteStreams] = useState([]);

  // New feature states
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [showSearch, setShowSearch] = useState(false);
  const [isDarkTheme, setIsDarkTheme] = useState(true);
  const [previewImage, setPreviewImage] = useState(null);
  const [activeReactionMsg, setActiveReactionMsg] = useState(null);
  const [messageReactions, setMessageReactions] = useState({});
  const [contextMenu, setContextMenu] = useState(null);
  const [showScrollBottom, setShowScrollBottom] = useState(false);

  const scrollRef = useRef(); // Ref for the last message to scroll into view
  const messagesContainerRef = useRef(); // Ref for the messages area container
  const peerRef = useRef();
  const typingTimeoutRef = useRef();
  const fileInputRef = useRef();
  const hasJoinedRef = useRef(false);
  const navigate = useNavigate();
  const playNotification = useNotificationSound();

  // Smart Scroll Logic
  const handleScroll = () => {
    if (messagesContainerRef.current) {
      const { scrollTop, scrollHeight, clientHeight } = messagesContainerRef.current;
      const isNearBottom = scrollHeight - scrollTop - clientHeight < 100; // 100px threshold
      setShowScrollBottom(!isNearBottom);
    }
  };

  const scrollToBottom = () => {
    scrollRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    if (!user) { navigate('/'); return; }

    // Prevent multiple join events
    const handleJoin = () => {
      if (!hasJoinedRef.current) {
        hasJoinedRef.current = true;
        socket.emit('join', { username: user.name, room: user.room });
      }
    };

    if (socket.connected) handleJoin();
    socket.on('connect', handleJoin);

    const peer = new Peer();
    peerRef.current = peer;
    peer.on('open', (id) => socket.emit('peer-ready', { peerId: id, room: user.room }));
    peer.on('call', (call) => {
      navigator.mediaDevices.getUserMedia({ video: true, audio: true }).then((stream) => {
        call.answer(stream);
        call.on('stream', (userVideoStream) => setRemoteStreams(prev => prev.find(s => s.id === call.peer) ? prev : [...prev, { id: call.peer, stream: userVideoStream, name: 'Guest' }]));
      });
    });

    socket.on('message-history', (history) => {
      setMessages(history);
      setTimeout(scrollToBottom, 100); // Scroll to bottom after history loads
    });
    socket.on('message', (msg) => {
      setMessages((prev) => {
        // Prevent duplicate messages
        if (prev.some(m => m.id === msg.id)) return prev;
        return [...prev, msg];
      });
      if (msg.senderId !== socket.id) {
        playNotification();
      }
    });
    socket.on('room-users', (users) => setOnlineUsers(users));
    socket.on('user-joined', (data) => {
      setMessages((prev) => {
        // Prevent duplicate join messages
        const msgText = data.message;
        if (prev.some(m => m.system && m.text === msgText)) return prev;
        return [...prev, { id: `join-${data.id}-${Date.now()}`, text: msgText, system: true }];
      });
    });
    socket.on('user-left', (data) => {
      setMessages((prev) => {
        const msgText = `${data.username || 'Someone'} left the chat`;
        if (prev.some(m => m.system && m.text === msgText)) return prev;
        return [...prev, { id: `left-${data.id}-${Date.now()}`, text: msgText, system: true }];
      });
    });
    socket.on('user-typing', (data) => setTypingUsers((prev) => [...prev.filter(u => u.id !== data.id), data]));
    socket.on('user-stop-typing', (data) => setTypingUsers((prev) => prev.filter(u => u.id !== data.id)));
    socket.on('peer-update', (data) => setOnlineUsers((prev) => prev.map(u => u.id === data.id ? { ...u, peerId: data.peerId } : u)));
    socket.on('reaction-update', ({ messageId, reactions }) => {
      setMessageReactions(prev => ({ ...prev, [messageId]: reactions }));
    });
    socket.on('message-deleted', ({ messageId }) => {
      setMessages(prev => prev.filter(m => m.id !== messageId));
    });

    return () => {
      socket.off('connect'); socket.off('message'); socket.off('room-users');
      socket.off('user-joined'); socket.off('user-left'); socket.off('user-typing');
      socket.off('user-stop-typing'); socket.off('peer-update'); socket.off('message-history');
      socket.off('reaction-update'); socket.off('message-deleted');
      peer.destroy();
    };
  }, [user, navigate, playNotification]);



  // Theme effect
  useEffect(() => {
    document.body.setAttribute('data-theme', isDarkTheme ? 'dark' : 'light');
  }, [isDarkTheme]);

  const handleInputChange = (e) => {
    setInput(e.target.value);
    socket.emit('typing', { room: user.room, username: user.name });
    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    typingTimeoutRef.current = setTimeout(() => socket.emit('stop-typing', { room: user.room }), 2000);
  };

  const sendMessage = (text = input, image = null) => {
    if (text.trim() || image) {
      socket.emit('send-message', {
        room: user.room,
        message: text.trim(),
        username: user.name,
        image: image
      });
      setInput('');
      socket.emit('stop-typing', { room: user.room });
    }
  };

  const handleEmojiSelect = (emoji) => {
    setInput(prev => prev + emoji);
  };

  const handleImageUpload = (e) => {
    const file = e.target.files[0];
    if (file && file.type.startsWith('image/')) {
      const reader = new FileReader();
      reader.onload = (event) => {
        sendMessage('', event.target.result);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleReaction = (messageId, emoji) => {
    socket.emit('add-reaction', { room: user.room, messageId, emoji, username: user.name });
    setActiveReactionMsg(null);
  };

  const handleDeleteMessage = (messageId) => {
    socket.emit('delete-message', { room: user.room, messageId });
    setContextMenu(null);
  };

  const handleContextMenu = (e, msg) => {
    e.preventDefault();
    if (msg.senderId === socket.id) {
      setContextMenu({ x: e.clientX, y: e.clientY, messageId: msg.id });
    }
  };

  const startGroupCall = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
      setMyStream(stream);
      setIsCallOpen(true);
      onlineUsers.forEach(u => { if (u.peerId) { const call = peerRef.current.call(u.peerId, stream); call.on('stream', (s) => setRemoteStreams(prev => [...prev, { id: u.peerId, stream: s, name: u.username }])); } });
    } catch (err) { console.error('Failed to get local stream', err); }
  };

  const hangUp = () => { if (myStream) myStream.getTracks().forEach(track => track.stop()); setMyStream(null); setRemoteStreams([]); setIsCallOpen(false); };

  const scrollToMessage = (messageId) => {
    const element = document.getElementById(`msg-${messageId}`);
    if (element) {
      element.scrollIntoView({ behavior: 'smooth', block: 'center' });
      element.classList.add('highlight');
      setTimeout(() => element.classList.remove('highlight'), 2000);
    }
    setShowSearch(false);
  };

  if (!user) return null;

  return (
    <div className={`app-layout ${isDarkTheme ? 'dark-theme' : 'light-theme'}`}>
      {/* Sidebar */}
      <nav className="glass-card sidebar">
        <div className="nav-items">
          <div className="sidebar-logo"><MessageSquare size={32} color="var(--primary)" /></div>
          <div className="nav-item active"><MessageSquare size={24} /></div>
          <div className="nav-item"><Phone size={24} /></div>
          <div className="nav-item"><Users size={24} /></div>
        </div>
        <div className="sidebar-bottom">
          <ThemeToggle isDark={isDarkTheme} onToggle={() => setIsDarkTheme(!isDarkTheme)} />
          <div className="logout-btn" onClick={() => window.location.reload()}><LogOut size={24} /></div>
        </div>
      </nav>

      {/* User List Panel */}
      <div className="glass-card user-panel">
        <div className="panel-header">
          <div className="header-text-icon"><Users size={20} color="var(--nude-muted)" /><h3>ONLINE USERS</h3></div>
          <span className="badge-circle">{onlineUsers.length}</span>
        </div>
        {showInvite && <InviteLink room={user.room} />}
        <div className="user-list">
          {onlineUsers.map(u => (
            <motion.div
              key={u.id}
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              className="user-item"
            >
              <div className="avatar squircle" style={{ background: u.id === socket.id ? 'linear-gradient(135deg, #ff9a9e 0%, #fecfef 100%)' : 'linear-gradient(135deg, #10b981 0%, #059669 100%)' }}>{u.username ? u.username[0].toUpperCase() : '?'}</div>
              <div className="user-info"><p className="user-name">{u.username} {u.id === socket.id ? '(You)' : ''}</p></div>
              <div className="status-dot" />
            </motion.div>
          ))}
        </div>
      </div>

      {/* Main Chat Area */}
      <main className="chat-main">
        <header className="glass-card chat-header">
          <div className="header-info"><h2><EncryptedText text={user.room.toUpperCase()} /></h2><div className="status-row"><div className="online-dot" /><span>{onlineUsers.length} connected</span></div></div>
          <div className="header-actions">
            <button className="icon-btn" onClick={() => setShowSearch(!showSearch)} title="Search"><Search size={22} /></button>
            <button className="icon-btn" onClick={startGroupCall}><Phone size={22} /></button>
            <button className="icon-btn" onClick={startGroupCall}><Video size={22} /></button>
            <button className={`premium-button sm invite-toggle ${showInvite ? 'active' : ''}`} onClick={() => setShowInvite(!showInvite)}><LinkIcon size={16} /> {showInvite ? 'Hide' : 'Invite'}</button>
          </div>
        </header>

        <AnimatePresence>
          {showSearch && (
            <SearchMessages
              messages={messages}
              onResultClick={scrollToMessage}
              onClose={() => setShowSearch(false)}
            />
          )}
        </AnimatePresence>

        <div className="messages-area" ref={messagesContainerRef} onScroll={handleScroll} onClick={() => setContextMenu(null)}>
          <AnimatePresence>
            {showScrollBottom && (
              <motion.button
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 10 }}
                className="scroll-bottom-btn"
                onClick={scrollToBottom}
              >
                Let's go down ⬇️
              </motion.button>
            )}
          </AnimatePresence>
          {messages.length === 0 && (
            <div className="empty-chat">
              <motion.div
                animate={{ y: [0, -10, 0] }}
                transition={{ duration: 2, repeat: Infinity }}
              >
                <MessageSquare size={64} color="var(--primary)" style={{ opacity: 0.3 }} />
              </motion.div>
              <p>No messages yet. Start the conversation!</p>
            </div>
          )}

          {messages.map((msg) => (
            <motion.div
              id={`msg-${msg.id}`}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              key={msg.id}
              className={`message-wrapper ${msg.system ? 'system' : msg.senderId === socket.id ? 'sent' : 'received'}`}
              onContextMenu={(e) => !msg.system && handleContextMenu(e, msg)}
            >
              {msg.system ? (
                <div className="system-pill">{msg.text}</div>
              ) : (
                <div className="msg-row">
                  <div className="msg-content">
                    <div className="msg-header"><span className="timestamp">{msg.timestamp}</span><span className="sender-name">{msg.username}</span></div>
                    <div className="message-bubble">
                      {msg.image && (
                        <img
                          src={msg.image}
                          alt="Shared"
                          className="msg-image"
                          onClick={() => setPreviewImage(msg.image)}
                        />
                      )}
                      {msg.text && <span>{msg.text}</span>}

                      {/* Reaction button */}
                      <button
                        className="add-reaction-btn"
                        onClick={() => setActiveReactionMsg(activeReactionMsg === msg.id ? null : msg.id)}
                      >
                        😊
                      </button>

                      <AnimatePresence>
                        {activeReactionMsg === msg.id && (
                          <ReactionPicker
                            onSelect={(emoji) => handleReaction(msg.id, emoji)}
                            onClose={() => setActiveReactionMsg(null)}
                          />
                        )}
                      </AnimatePresence>
                    </div>

                    <MessageReactions
                      reactions={messageReactions[msg.id] || msg.reactions}
                      onReactionClick={(emoji) => handleReaction(msg.id, emoji)}
                    />
                  </div>
                  <div className="msg-avatar">{msg.username ? msg.username[0].toUpperCase() : 'U'}</div>
                </div>
              )}
            </motion.div>
          ))}

          <TypingIndicator typingUsers={typingUsers} />
          <div ref={scrollRef} />
        </div>

        {/* Context Menu */}
        <AnimatePresence>
          {contextMenu && (
            <motion.div
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.8 }}
              className="context-menu glass-card"
              style={{ top: contextMenu.y, left: contextMenu.x }}
            >
              <button onClick={() => handleDeleteMessage(contextMenu.messageId)}>
                <Trash2 size={16} /> Delete Message
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        <div className="glass-card input-area">
          <AnimatePresence>
            {showEmojiPicker && (
              <EmojiPicker
                onSelect={handleEmojiSelect}
                onClose={() => setShowEmojiPicker(false)}
              />
            )}
          </AnimatePresence>

          <input type="file" ref={fileInputRef} accept="image/*" onChange={handleImageUpload} style={{ display: 'none' }} />
          <button className="attach-btn" onClick={() => fileInputRef.current?.click()} title="Share Image"><Image size={22} /></button>
          <button className="emoji-toggle" onClick={() => setShowEmojiPicker(!showEmojiPicker)}><Smile size={24} /></button>
          <input type="text" placeholder="Type your message..." className="premium-input main-input" value={input} onChange={handleInputChange} onKeyPress={(e) => e.key === 'Enter' && sendMessage()} />
          <button onClick={() => sendMessage()} className="send-btn"><Send size={24} /></button>
        </div>
      </main>

      {/* Image Preview Modal */}
      <AnimatePresence>
        {previewImage && (
          <ImagePreview src={previewImage} onClose={() => setPreviewImage(null)} />
        )}
      </AnimatePresence>

      <VideoCallModal isOpen={isCallOpen} onClose={hangUp} stream={myStream} remoteStreams={remoteStreams} myName={user.name} onHangUp={hangUp} />

      <style>{`
        .app-layout { 
          display: grid; 
          grid-template-columns: 80px 280px 1fr; 
          height: 100vh; 
          max-height: 100vh;
          overflow: hidden;
          padding: 20px; 
          gap: 20px; 
        }
        
        .app-layout.light-theme {
          --bg-dark: #f5f7fa;
          --nude-light: #1a1a2e;
          --nude-muted: #64748b;
          --glass: rgba(255, 255, 255, 0.7);
          --glass-border: rgba(0, 0, 0, 0.1);
          --glass-hover: rgba(0, 0, 0, 0.05);
        }

        .sidebar { 
          display: flex; 
          flex-direction: column; 
          align-items: center; 
          justify-content: space-between; 
          padding: 30px 0; 
          background: rgba(0,0,0,0.3); 
          height: 100%;
          overflow: hidden;
        }
        .sidebar-logo { margin-bottom: 30px; }
        .nav-items { display: flex; flex-direction: column; gap: 25px; align-items: center; }
        .nav-item { color: var(--nude-light); opacity: 0.4; cursor: pointer; transition: 0.3s; padding: 12px; border-radius: 14px; }
        .nav-item.active, .nav-item:hover { color: var(--primary); opacity: 1; background: var(--glass-hover); }
        .sidebar-bottom { display: flex; flex-direction: column; align-items: center; gap: 15px; }
        .logout-btn { color: #f87171; opacity: 0.6; cursor: pointer; }

        .user-panel { 
          padding: 20px; 
          display: flex; 
          flex-direction: column; 
          background: rgba(0,0,0,0.3); 
          overflow: hidden; 
          height: 100%;
        }
        .panel-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px; flex-shrink: 0; }
        .header-text-icon { display: flex; align-items: center; gap: 10px; }
        .header-text-icon h3 { font-size: 0.75rem; color: var(--nude-muted); letter-spacing: 1px; }
        .badge-circle { background: var(--primary); color: white; width: 28px; height: 28px; display: flex; align-items: center; justify-content: center; border-radius: 50%; font-size: 0.75rem; font-weight: bold; }
        .user-list { overflow-y: auto; flex: 1; display: flex; flex-direction: column; gap: 12px; }
        /* Custom scrollbar for user list */
        .user-list::-webkit-scrollbar { width: 4px; }
        .user-list::-webkit-scrollbar-thumb { background: rgba(255,255,255,0.1); border-radius: 4px; }
        
        .user-item { display: flex; align-items: center; gap: 12px; padding: 8px; border-radius: 12px; }
        .avatar { width: 44px; height: 44px; display: flex; align-items: center; justify-content: center; font-weight: 800; color: white; flex-shrink: 0; border-radius: 12px; font-size: 1.1rem; }
        .user-name { font-size: 0.95rem; color: var(--nude-light); font-weight: 500; }
        .status-dot { width: 10px; height: 10px; background: var(--accent-green); border-radius: 50%; margin-left: auto; box-shadow: 0 0 8px var(--accent-green); }

        .chat-main { 
          display: flex; 
          flex-direction: column; 
          gap: 15px; 
          height: 100%; 
          position: relative; 
          overflow: hidden; 
          min-width: 0; /* Prevents flex overflow */
        }
        .chat-header { padding: 15px 25px; display: flex; justify-content: space-between; align-items: center; background: rgba(0,0,0,0.2); flex-shrink: 0; }
        .header-info h2 { font-size: 1.2rem; color: #fff; font-family: 'Orbitron'; letter-spacing: 2px; }
        .status-row { display: flex; align-items: center; gap: 8px; font-size: 0.75rem; color: #fff; opacity: 0.5; margin-top: 4px; }
        .online-dot { width: 8px; height: 8px; background: var(--accent-green); border-radius: 50%; }
        .header-actions { display: flex; gap: 10px; align-items: center; }
        .icon-btn { background: transparent; border: none; color: var(--nude-light); cursor: pointer; padding: 8px; border-radius: 10px; transition: 0.2s; }
        .icon-btn:hover { background: var(--glass-hover); }
        .invite-toggle { font-size: 0.75rem; padding: 6px 14px; }

        .messages-area { 
          flex: 1; 
          overflow-y: auto; 
          padding: 15px; 
          display: flex; 
          flex-direction: column; 
          gap: 15px; 
          min-height: 0; 
          scroll-behavior: smooth; 
        }
        
        .empty-chat {
          flex: 1;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          gap: 15px;
          color: var(--nude-muted);
        }

        .message-wrapper { display: flex; flex-direction: column; }
        .message-wrapper.sent { align-items: flex-end; }
        .message-wrapper.received { align-items: flex-start; }
        .message-wrapper.system { align-items: center; }
        .message-wrapper.highlight .message-bubble {
          animation: highlightPulse 2s ease;
        }
        @keyframes highlightPulse {
          0%, 100% { box-shadow: none; }
          50% { box-shadow: 0 0 20px var(--primary); }
        }

        .system-pill { background: rgba(16, 185, 129, 0.15); border: 1px solid rgba(16, 185, 129, 0.3); color: #10b981; padding: 8px 20px; border-radius: 20px; font-size: 0.8rem; }

        .msg-row { display: flex; gap: 10px; align-items: flex-start; max-width: 75%; }
        .sent .msg-row { flex-direction: row-reverse; }

        .msg-content { display: flex; flex-direction: column; gap: 4px; }
        .msg-header { display: flex; gap: 10px; font-size: 0.7rem; color: rgba(255,255,255,0.6); }
        .sent .msg-header { flex-direction: row-reverse; text-align: right; }
        .sender-name { font-weight: 600; color: #fff; }

        .message-bubble { 
          padding: 12px 18px; border-radius: 18px; font-size: 0.9rem; line-height: 1.4; 
          max-width: 100%; word-wrap: break-word; position: relative;
        }
        .sent .message-bubble { background: #6366f1; color: white; border-bottom-right-radius: 4px; }
        .received .message-bubble { background: rgba(30, 27, 75, 0.8); border: 1px solid var(--glass-border); color: white; border-bottom-left-radius: 4px; }

        .msg-image {
          max-width: 280px;
          max-height: 200px;
          border-radius: 12px;
          cursor: pointer;
          transition: 0.3s;
          display: block;
          margin-bottom: 8px;
        }
        .msg-image:hover { transform: scale(1.02); }

        .add-reaction-btn {
          position: absolute;
          bottom: -8px;
          right: -8px;
          background: rgba(30, 30, 50, 0.9);
          border: 1px solid var(--glass-border);
          border-radius: 50%;
          width: 28px;
          height: 28px;
          font-size: 0.8rem;
          cursor: pointer;
          opacity: 0;
          transition: 0.2s;
          display: flex;
          align-items: center;
          justify-content: center;
        }
        .message-bubble:hover .add-reaction-btn { opacity: 1; }

        .msg-avatar { width: 36px; height: 36px; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-weight: bold; font-size: 0.85rem; flex-shrink: 0; }
        .sent .msg-avatar { background: #6366f1; color: white; }
        .received .msg-avatar { background: #10b981; color: white; }

        .input-area { 
          padding: 12px 20px; 
          display: flex; 
          align-items: center; 
          gap: 12px; 
          background: rgba(0,0,0,0.3); 
          border-radius: 25px !important; 
          position: relative; 
          flex-shrink: 0; 
          z-index: 10; 
        }
        .main-input { flex: 1; border: none !important; background: transparent !important; font-size: 0.95rem; }
        .emoji-toggle, .attach-btn { background: transparent; border: none; color: #fbbf24; cursor: pointer; padding: 8px; transition: 0.2s; border-radius: 8px; }
        .attach-btn { color: var(--primary); }
        .emoji-toggle:hover, .attach-btn:hover { background: var(--glass-hover); }
        .send-btn { background: #6366f1; border: none; color: white; cursor: pointer; padding: 10px 12px; border-radius: 50%; transition: 0.2s; }
        .send-btn:hover { transform: scale(1.1); background: #818cf8; }

        .context-menu {
          position: fixed;
          padding: 8px;
          z-index: 1000;
          min-width: 150px;
        }
        .context-menu button {
          display: flex;
          align-items: center;
          gap: 8px;
          width: 100%;
          padding: 10px 14px;
          background: transparent;
          border: none;
          color: #f87171;
          cursor: pointer;
          border-radius: 8px;
          font-size: 0.85rem;
          transition: 0.2s;
        }
        .context-menu button:hover {
          background: rgba(248, 113, 113, 0.1);
        }

        .call-overlay { position: fixed; inset: 0; background: rgba(0,0,0,0.85); z-index: 1000; display: flex; align-items: center; justify-content: center; }
        .call-container { width: 90%; max-width: 900px; height: 75vh; display: flex; flex-direction: column; padding: 20px; }
        .call-header { display: flex; justify-content: space-between; margin-bottom: 15px; }
        .video-grid { flex: 1; display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap: 15px; }
        .video-box { background: #000; border-radius: 12px; position: relative; overflow: hidden; min-height: 200px; }
        .video-box video { width: 100%; height: 100%; object-fit: cover; }
        .name-tag { position: absolute; bottom: 10px; left: 10px; background: rgba(0,0,0,0.6); padding: 4px 12px; border-radius: 15px; font-size: 0.75rem; }
        .placeholder { display: flex; align-items: center; justify-content: center; color: var(--nude-muted); }
        .call-controls { display: flex; justify-content: center; margin-top: 15px; }
        .control-btn { width: 50px; height: 50px; border-radius: 50%; border: none; cursor: pointer; display: flex; align-items: center; justify-content: center; }
        .control-btn.hangup { background: #ef4444; color: white; }

        @media (max-width: 900px) { .user-panel { display: none; } .app-layout { grid-template-columns: 80px 1fr; } }
      `}</style>
    </div>
  );
};

function App() {
  const [user, setUser] = useState(null);
  return (
    <Router>
      <Routes>
        <Route path="/" element={<Login setUser={setUser} />} />
        <Route path="/chat" element={<ChatApp user={user} />} />
      </Routes>
    </Router>
  );
}

export default App;
