import React, { useState, useEffect, useRef } from 'react';
import { BrowserRouter as Router, Routes, Route, useNavigate, useLocation } from 'react-router-dom';
import { MessageSquare, Video, Phone, Users, Send, LogOut, Plus, Smile, X, PhoneOff, Link as LinkIcon } from 'lucide-react';
import { io } from 'socket.io-client';
import { motion } from 'framer-motion';
import Peer from 'peerjs';
import { EncryptedText, StatefulButton, MovingBorder, StarsBackground, ShootingStars, TypingIndicator, InviteLink } from './UIComponents';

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

  const scrollRef = useRef();
  const peerRef = useRef();
  const typingTimeoutRef = useRef();
  const navigate = useNavigate();

  useEffect(() => {
    if (!user) { navigate('/'); return; }
    const handleJoin = () => socket.emit('join', { username: user.name, room: user.room });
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

    socket.on('message', (msg) => setMessages((prev) => [...prev, msg]));
    socket.on('room-users', (users) => setOnlineUsers(users));
    socket.on('user-joined', (data) => setMessages((prev) => [...prev, { id: Date.now(), text: data.message, system: true }]));
    socket.on('user-left', (data) => setMessages((prev) => [...prev, { id: Date.now(), text: `${data.username || 'Someone'} left the chat`, system: true }]));
    socket.on('user-typing', (data) => setTypingUsers((prev) => [...prev.filter(u => u.id !== data.id), data]));
    socket.on('user-stop-typing', (data) => setTypingUsers((prev) => prev.filter(u => u.id !== data.id)));
    socket.on('peer-update', (data) => setOnlineUsers((prev) => prev.map(u => u.id === data.id ? { ...u, peerId: data.peerId } : u)));

    return () => { socket.off('connect'); socket.off('message'); socket.off('room-users'); socket.off('user-joined'); socket.off('user-left'); socket.off('user-typing'); socket.off('user-stop-typing'); socket.off('peer-update'); peer.destroy(); };
  }, [user, navigate]);

  useEffect(() => { scrollRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [messages, typingUsers]);

  const handleInputChange = (e) => {
    setInput(e.target.value);
    socket.emit('typing', { room: user.room, username: user.name });
    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    typingTimeoutRef.current = setTimeout(() => socket.emit('stop-typing', { room: user.room }), 2000);
  };

  const sendMessage = () => {
    if (input.trim()) {
      socket.emit('send-message', { room: user.room, message: input, username: user.name });
      setInput('');
      socket.emit('stop-typing', { room: user.room });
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

  if (!user) return null;

  return (
    <div className="app-layout">
      {/* Sidebar */}
      <nav className="glass-card sidebar">
        <div className="nav-items">
          <div className="sidebar-logo"><MessageSquare size={32} color="var(--primary)" /></div>
          <div className="nav-item active"><MessageSquare size={24} /></div>
          <div className="nav-item"><Phone size={24} /></div>
          <div className="nav-item"><Users size={24} /></div>
        </div>
        <div className="logout-btn" onClick={() => window.location.reload()}><LogOut size={24} /></div>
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
            <div key={u.id} className="user-item">
              <div className="avatar squircle" style={{ background: u.id === socket.id ? 'linear-gradient(135deg, #ff9a9e 0%, #fecfef 100%)' : 'linear-gradient(135deg, #10b981 0%, #059669 100%)' }}>{u.username ? u.username[0].toUpperCase() : '?'}</div>
              <div className="user-info"><p className="user-name">{u.username} {u.id === socket.id ? '(You)' : ''}</p></div>
              <div className="status-dot" />
            </div>
          ))}
        </div>
      </div>

      {/* Main Chat Area */}
      <main className="chat-main">
        <header className="glass-card chat-header">
          <div className="header-info"><h2><EncryptedText text={user.room.toUpperCase()} /></h2><div className="status-row"><div className="online-dot" /><span>{onlineUsers.length} connected</span></div></div>
          <div className="header-actions">
            <button className="icon-btn" onClick={startGroupCall}><Phone size={22} /></button>
            <button className="icon-btn" onClick={startGroupCall}><Video size={22} /></button>
            <button className={`premium-button sm invite-toggle ${showInvite ? 'active' : ''}`} onClick={() => setShowInvite(!showInvite)}><LinkIcon size={16} /> {showInvite ? 'Hide' : 'Invite'}</button>
          </div>
        </header>

        <div className="messages-area">
          {messages.map((msg) => (
            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} key={msg.id} className={`message-wrapper ${msg.system ? 'system' : msg.senderId === socket.id ? 'sent' : 'received'}`}>
              {msg.system ? (
                <div className="system-pill">{msg.text}</div>
              ) : (
                <div className="msg-row">
                  <div className="msg-content">
                    <div className="msg-header"><span className="timestamp">{msg.timestamp}</span><span className="sender-name">{msg.username}</span></div>
                    <div className="message-bubble">{msg.text}</div>
                  </div>
                  <div className="msg-avatar">{msg.username ? msg.username[0].toUpperCase() : 'U'}</div>
                </div>
              )}
            </motion.div>
          ))}
          <TypingIndicator typingUsers={typingUsers} />
          <div ref={scrollRef} />
        </div>

        <div className="glass-card input-area">
          <input type="text" placeholder="Type your message..." className="premium-input main-input" value={input} onChange={handleInputChange} onKeyPress={(e) => e.key === 'Enter' && sendMessage()} />
          <button className="emoji-btn"><Smile size={24} /></button>
          <button onClick={sendMessage} className="send-btn"><Send size={24} /></button>
        </div>
      </main>

      <VideoCallModal isOpen={isCallOpen} onClose={hangUp} stream={myStream} remoteStreams={remoteStreams} myName={user.name} onHangUp={hangUp} />

      <style>{`
        .app-layout { display: grid; grid-template-columns: 80px 280px 1fr; height: 100vh; padding: 20px; gap: 20px; }

        .sidebar { display: flex; flex-direction: column; align-items: center; justify-content: space-between; padding: 30px 0; background: rgba(0,0,0,0.3); }
        .sidebar-logo { margin-bottom: 30px; }
        .nav-items { display: flex; flex-direction: column; gap: 25px; align-items: center; }
        .nav-item { color: var(--nude-light); opacity: 0.4; cursor: pointer; transition: 0.3s; padding: 12px; border-radius: 14px; }
        .nav-item.active, .nav-item:hover { color: var(--primary); opacity: 1; background: var(--glass-hover); }
        .logout-btn { color: #f87171; opacity: 0.6; cursor: pointer; }

        .user-panel { padding: 20px; display: flex; flex-direction: column; background: rgba(0,0,0,0.3); overflow: hidden; }
        .panel-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px; }
        .header-text-icon { display: flex; align-items: center; gap: 10px; }
        .header-text-icon h3 { font-size: 0.75rem; color: var(--nude-muted); letter-spacing: 1px; }
        .badge-circle { background: var(--primary); color: white; width: 28px; height: 28px; display: flex; align-items: center; justify-content: center; border-radius: 50%; font-size: 0.75rem; font-weight: bold; }
        .user-list { overflow-y: auto; flex: 1; display: flex; flex-direction: column; gap: 12px; }
        .user-item { display: flex; align-items: center; gap: 12px; padding: 8px; border-radius: 12px; }
        .avatar { width: 44px; height: 44px; display: flex; align-items: center; justify-content: center; font-weight: 800; color: white; flex-shrink: 0; border-radius: 12px; font-size: 1.1rem; }
        .user-name { font-size: 0.95rem; color: var(--nude-light); font-weight: 500; }
        .status-dot { width: 10px; height: 10px; background: var(--accent-green); border-radius: 50%; margin-left: auto; box-shadow: 0 0 8px var(--accent-green); }

        .chat-main { display: flex; flex-direction: column; gap: 15px; height: 100%; }
        .chat-header { padding: 15px 25px; display: flex; justify-content: space-between; align-items: center; background: rgba(0,0,0,0.2); }
        .header-info h2 { font-size: 1.2rem; color: #fff; font-family: 'Orbitron'; letter-spacing: 2px; }
        .status-row { display: flex; align-items: center; gap: 8px; font-size: 0.75rem; color: #fff; opacity: 0.5; margin-top: 4px; }
        .online-dot { width: 8px; height: 8px; background: var(--accent-green); border-radius: 50%; }
        .header-actions { display: flex; gap: 10px; align-items: center; }
        .icon-btn { background: transparent; border: none; color: var(--nude-light); cursor: pointer; padding: 8px; border-radius: 10px; transition: 0.2s; }
        .icon-btn:hover { background: var(--glass-hover); }
        .invite-toggle { font-size: 0.75rem; padding: 6px 14px; }

        .messages-area { flex: 1; overflow-y: auto; padding: 15px; display: flex; flex-direction: column; gap: 15px; }

        .message-wrapper { display: flex; flex-direction: column; }
        .message-wrapper.sent { align-items: flex-end; }
        .message-wrapper.received { align-items: flex-start; }
        .message-wrapper.system { align-items: center; }

        .system-pill { background: rgba(16, 185, 129, 0.15); border: 1px solid rgba(16, 185, 129, 0.3); color: #10b981; padding: 8px 20px; border-radius: 20px; font-size: 0.8rem; }

        .msg-row { display: flex; gap: 10px; align-items: flex-start; max-width: 75%; }
        .sent .msg-row { flex-direction: row-reverse; }

        .msg-content { display: flex; flex-direction: column; gap: 4px; }
        .msg-header { display: flex; gap: 10px; font-size: 0.7rem; color: rgba(255,255,255,0.6); }
        .sent .msg-header { flex-direction: row-reverse; text-align: right; }
        .sender-name { font-weight: 600; color: #fff; }

        .message-bubble { padding: 12px 18px; border-radius: 18px; font-size: 0.9rem; line-height: 1.4; max-width: 100%; word-wrap: break-word; }
        .sent .message-bubble { background: #6366f1; color: white; border-bottom-right-radius: 4px; }
        .received .message-bubble { background: rgba(30, 27, 75, 0.8); border: 1px solid var(--glass-border); color: white; border-bottom-left-radius: 4px; }

        .msg-avatar { width: 36px; height: 36px; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-weight: bold; font-size: 0.85rem; flex-shrink: 0; }
        .sent .msg-avatar { background: #6366f1; color: white; }
        .received .msg-avatar { background: #10b981; color: white; }

        .input-area { padding: 12px 20px; display: flex; align-items: center; gap: 12px; background: rgba(0,0,0,0.3); border-radius: 25px !important; }
        .main-input { flex: 1; border: none !important; background: transparent !important; font-size: 0.95rem; }
        .emoji-btn { background: transparent; border: none; color: #fbbf24; cursor: pointer; padding: 8px; }
        .send-btn { background: #6366f1; border: none; color: white; cursor: pointer; padding: 10px 12px; border-radius: 50%; transition: 0.2s; }
        .send-btn:hover { transform: scale(1.1); background: #818cf8; }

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
