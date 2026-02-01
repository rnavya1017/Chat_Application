import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Search } from 'lucide-react';

// --- 1. EncryptedText ---
export const EncryptedText = ({ text, revealDelayMs = 50, className }) => {
    const [displayText, setDisplayText] = useState('');
    const chars = '!@#$%^&*()_+{}:"<>?-=[];\',./ ';

    useEffect(() => {
        let iteration = 0;
        const interval = setInterval(() => {
            setDisplayText(
                text.split('').map((char, index) => {
                    if (index < iteration) return text[index];
                    return chars[Math.floor(Math.random() * chars.length)];
                }).join('')
            );

            if (iteration >= text.length) clearInterval(interval);
            iteration += 1 / 3;
        }, revealDelayMs);

        return () => clearInterval(interval);
    }, [text, revealDelayMs]);

    return <span className={className}>{displayText}</span>;
};

// --- 2. StatefulButton ---
export const StatefulButton = ({ children, onClick, className }) => {
    const [status, setStatus] = useState('idle'); // idle, loading, success

    const handleClick = async () => {
        setStatus('loading');
        try {
            await onClick();
            setStatus('success');
            setTimeout(() => setStatus('idle'), 2000);
        } catch (e) {
            setStatus('idle');
        }
    };

    return (
        <button
            onClick={handleClick}
            disabled={status === 'loading'}
            className={`premium-button ${className} ${status}`}
        >
            {status === 'idle' && children}
            {status === 'loading' && <motion.div animate={{ rotate: 360 }} transition={{ repeat: Infinity, duration: 1 }}>⏳</motion.div>}
            {status === 'success' && '✓ Sent'}
        </button>
    );
};

// --- 3. MovingBorder ---
export const MovingBorder = ({ children, borderRadius = "1.75rem", className }) => {
    return (
        <div className="moving-border-container" style={{ borderRadius }}>
            <div className="moving-border-glow" />
            <div className={`moving-border-content ${className}`} style={{ borderRadius }}>
                {children}
            </div>
            <style>{`
        .moving-border-container {
          position: relative;
          padding: 2px;
          overflow: hidden;
          background: var(--glass-border);
        }
        .moving-border-glow {
          position: absolute;
          inset: -100%;
          background: conic-gradient(from 0deg, transparent, var(--primary), transparent 30%);
          animation: rotate 4s linear infinite;
        }
        @keyframes rotate {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
        .moving-border-content {
          position: relative;
          background: var(--bg-dark);
          z-index: 1;
          height: 100%;
          width: 100%;
          display: flex;
          align-items: center;
          justify-content: center;
        }
      `}</style>
        </div>
    );
};

// --- 4. StarsBackground ---
export const StarsBackground = () => {
    return (
        <div className="stars-container">
            {[...Array(100)].map((_, i) => (
                <div key={i} className="star" style={{
                    left: `${Math.random() * 100}%`,
                    top: `${Math.random() * 100}%`,
                    animationDelay: `${Math.random() * 5}s`,
                    opacity: Math.random()
                }} />
            ))}
            <style>{`
        .stars-container { position: absolute; inset: 0; z-index: 0; pointer-events: none; }
        .star { 
          position: absolute; width: 2px; height: 2px; background: white; border-radius: 50%;
          animation: blink 3s infinite;
        }
        @keyframes blink { 0%, 100% { opacity: 0.3; } 50% { opacity: 1; } }
      `}</style>
        </div>
    );
};

// --- 5. ShootingStars ---
export const ShootingStars = () => {
    return (
        <div className="shooting-stars-container">
            {[...Array(5)].map((_, i) => (
                <div key={i} className="shooting-star" style={{
                    left: `${Math.random() * 100}%`,
                    top: `${Math.random() * 100}%`,
                    animationDelay: `${Math.random() * 10}s`
                }} />
            ))}
            <style>{`
        .shooting-stars-container { position: absolute; inset: 0; z-index: 0; pointer-events: none; }
        .shooting-star {
          position: absolute; width: 100px; height: 2px;
          background: linear-gradient(90deg, var(--primary), transparent);
          transform: rotate(-45deg);
          animation: shoot 10s linear infinite;
          opacity: 0;
        }
        @keyframes shoot {
          0% { transform: translateX(0) translateY(0) rotate(-45deg); opacity: 0; }
          10% { opacity: 1; }
          20% { transform: translateX(-500px) translateY(500px) rotate(-45deg); opacity: 0; }
          100% { opacity: 0; }
        }
      `}</style>
        </div>
    );
};

// --- 6. TypingIndicator ---
export const TypingIndicator = ({ typingUsers }) => {
    if (typingUsers.length === 0) return null;
    return (
        <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="typing-indicator"
        >
            <div className="typing-dots">
                <span></span><span></span><span></span>
            </div>
            {typingUsers.map(u => u.username).join(', ')} {typingUsers.length > 1 ? 'are' : 'is'} typing...
            <style>{`
        .typing-indicator { 
            display: flex; align-items: center; gap: 8px;
            font-size: 0.75rem; color: var(--accent-green); margin-bottom: 5px; font-style: italic; 
        }
        .typing-dots { display: flex; gap: 3px; }
        .typing-dots span {
            width: 6px; height: 6px; background: var(--accent-green); border-radius: 50%;
            animation: typingBounce 1.4s infinite ease-in-out both;
        }
        .typing-dots span:nth-child(1) { animation-delay: -0.32s; }
        .typing-dots span:nth-child(2) { animation-delay: -0.16s; }
        @keyframes typingBounce {
            0%, 80%, 100% { transform: scale(0); }
            40% { transform: scale(1); }
        }
      `}</style>
        </motion.div>
    );
};

// --- 7. InviteLink ---
export const InviteLink = ({ room }) => {
    const [copied, setCopied] = useState(false);
    const link = `${window.location.origin}/?room=${room}`;

    const handleCopy = () => {
        navigator.clipboard.writeText(link);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
    };

    return (
        <div className="glass-card invite-box">
            <p>Invite friends to join room: <b>{room}</b></p>
            <div className="invite-actions">
                <input type="text" readOnly value={link} className="premium-input sm" />
                <button onClick={handleCopy} className="premium-button sm">
                    {copied ? 'Copied!' : 'Copy Link'}
                </button>
            </div>
            <style>{`
        .invite-box { padding: 15px; margin-bottom: 20px; text-align: left; }
        .invite-box p { font-size: 0.8rem; margin-bottom: 10px; }
        .invite-actions { display: flex; gap: 10px; }
        .premium-input.sm { font-size: 0.8rem; padding: 6px 12px; height: 32px; background: rgba(0,0,0,0.3); }
        .premium-button.sm { padding: 4px 12px; font-size: 0.75rem; min-width: 90px; }
      `}</style>
        </div>
    );
};

// --- 8. EmojiPicker ---
const EMOJI_CATEGORIES = {
    'Smileys': ['😀', '😃', '😄', '😁', '😆', '😅', '🤣', '😂', '🙂', '😊', '😇', '🥰', '😍', '🤩', '😘', '😗', '😚', '😙', '🥲', '😋', '😛', '😜', '🤪', '😝', '🤑', '🤗', '🤭', '🤫', '🤔', '🤐', '🤨', '😐', '😑', '😶', '😏', '😒', '🙄', '😬', '🤥', '😌', '😔', '😪', '🤤', '😴', '😷', '🤒', '🤕', '🤢', '🤮', '🤧', '🥵', '🥶', '🥴', '😵', '🤯', '🤠', '🥳', '🥸', '😎', '🤓', '🧐'],
    'Gestures': ['👋', '🤚', '🖐️', '✋', '🖖', '👌', '🤌', '🤏', '✌️', '🤞', '🤟', '🤘', '🤙', '👈', '👉', '👆', '🖕', '👇', '☝️', '👍', '👎', '✊', '👊', '🤛', '🤜', '👏', '🙌', '👐', '🤲', '🤝', '🙏', '💪', '🦵', '🦶'],
    'Hearts': ['❤️', '🧡', '💛', '💚', '💙', '💜', '🖤', '🤍', '🤎', '💔', '❣️', '💕', '💞', '💓', '💗', '💖', '💘', '💝', '💟', '♥️'],
    'Objects': ['🎁', '🎈', '🎉', '🎊', '🎄', '🎃', '🔔', '🔕', '🎵', '🎶', '💡', '🔦', '📱', '💻', '🖥️', '📷', '📹', '🎬', '📺', '📻', '🎮', '🕹️', '🎲', '♠️', '♥️', '♦️', '♣️', '🃏', '🎯', '🎱'],
    'Food': ['🍕', '🍔', '🍟', '🌭', '🍿', '🧂', '🥚', '🍳', '🧈', '🥞', '🧇', '🥓', '🥩', '🍗', '🍖', '🦴', '🌮', '🌯', '🥙', '🧆', '🥗', '🍝', '🍜', '🍲', '🍛', '🍣', '🍱', '🥟', '🦪', '🍤', '🍙', '🍚', '🍘', '🍥', '🥠', '🥮', '🍢', '🍡', '🍧', '🍨', '🍦', '🥧', '🧁', '🍰', '🎂', '🍮', '🍭', '🍬', '🍫', '🍩', '🍪'],
    'Animals': ['🐶', '🐱', '🐭', '🐹', '🐰', '🦊', '🐻', '🐼', '🐨', '🐯', '🦁', '🐮', '🐷', '🐸', '🐵', '🐔', '🐧', '🐦', '🐤', '🦆', '🦅', '🦉', '🦇', '🐺', '🐗', '🐴', '🦄', '🐝', '🦋', '🐌', '🐛', '🦂', '🐢', '🐍', '🦎', '🐙', '🦑', '🦐', '🦞', '🦀', '🐡', '🐠', '🐟', '🐬', '🐳', '🐋', '🦈', '🐊']
};

export const EmojiPicker = ({ onSelect, onClose }) => {
    const [activeCategory, setActiveCategory] = useState('Smileys');
    const [searchTerm, setSearchTerm] = useState('');

    const allEmojis = Object.values(EMOJI_CATEGORIES).flat();
    const filteredEmojis = searchTerm
        ? allEmojis
        : EMOJI_CATEGORIES[activeCategory];

    return (
        <motion.div
            initial={{ opacity: 0, scale: 0.9, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.9, y: 10 }}
            className="emoji-picker glass-card"
        >
            <div className="emoji-header">
                <div className="emoji-search">
                    <Search size={16} />
                    <input
                        type="text"
                        placeholder="Search emoji..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                    />
                </div>
                <button className="close-btn" onClick={onClose}><X size={16} /></button>
            </div>

            {!searchTerm && (
                <div className="emoji-categories">
                    {Object.keys(EMOJI_CATEGORIES).map(cat => (
                        <button
                            key={cat}
                            className={`cat-btn ${activeCategory === cat ? 'active' : ''}`}
                            onClick={() => setActiveCategory(cat)}
                        >
                            {EMOJI_CATEGORIES[cat][0]}
                        </button>
                    ))}
                </div>
            )}

            <div className="emoji-grid">
                {filteredEmojis.map((emoji, i) => (
                    <button
                        key={i}
                        className="emoji-btn-item"
                        onClick={() => { onSelect(emoji); onClose(); }}
                    >
                        {emoji}
                    </button>
                ))}
            </div>

            <style>{`
                .emoji-picker {
                    position: absolute;
                    bottom: 70px;
                    left: 20px;
                    width: 320px;
                    padding: 12px;
                    z-index: 100;
                    background: rgba(20, 20, 35, 0.98);
                }
                .emoji-header {
                    display: flex;
                    gap: 8px;
                    margin-bottom: 10px;
                }
                .emoji-search {
                    flex: 1;
                    display: flex;
                    align-items: center;
                    gap: 8px;
                    background: rgba(0,0,0,0.3);
                    padding: 6px 10px;
                    border-radius: 8px;
                    color: var(--nude-muted);
                }
                .emoji-search input {
                    border: none;
                    background: transparent;
                    color: white;
                    outline: none;
                    width: 100%;
                    font-size: 0.85rem;
                }
                .close-btn {
                    background: rgba(255,255,255,0.1);
                    border: none;
                    color: white;
                    padding: 6px;
                    border-radius: 6px;
                    cursor: pointer;
                }
                .emoji-categories {
                    display: flex;
                    gap: 4px;
                    margin-bottom: 10px;
                    padding-bottom: 10px;
                    border-bottom: 1px solid var(--glass-border);
                    overflow-x: auto;
                }
                .cat-btn {
                    background: transparent;
                    border: none;
                    font-size: 1.2rem;
                    padding: 6px 10px;
                    border-radius: 6px;
                    cursor: pointer;
                    transition: 0.2s;
                }
                .cat-btn.active, .cat-btn:hover {
                    background: var(--glass-hover);
                }
                .emoji-grid {
                    display: grid;
                    grid-template-columns: repeat(8, 1fr);
                    gap: 4px;
                    max-height: 200px;
                    overflow-y: auto;
                }
                .emoji-btn-item {
                    background: transparent;
                    border: none;
                    font-size: 1.3rem;
                    padding: 6px;
                    border-radius: 6px;
                    cursor: pointer;
                    transition: 0.2s;
                }
                .emoji-btn-item:hover {
                    background: var(--glass-hover);
                    transform: scale(1.2);
                }
            `}</style>
        </motion.div>
    );
};

// --- 9. ReactionPicker ---
const QUICK_REACTIONS = ['👍', '❤️', '😂', '😮', '😢', '😡', '🎉', '🔥'];

export const ReactionPicker = ({ onSelect, onClose }) => {
    return (
        <motion.div
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.8 }}
            className="reaction-picker glass-card"
        >
            {QUICK_REACTIONS.map((emoji, i) => (
                <button
                    key={i}
                    className="reaction-btn"
                    onClick={() => { onSelect(emoji); onClose(); }}
                >
                    {emoji}
                </button>
            ))}
            <style>{`
                .reaction-picker {
                    position: absolute;
                    bottom: 100%;
                    left: 0;
                    display: flex;
                    gap: 4px;
                    padding: 8px;
                    margin-bottom: 5px;
                    background: rgba(20, 20, 35, 0.98);
                }
                .reaction-btn {
                    background: transparent;
                    border: none;
                    font-size: 1.2rem;
                    padding: 6px;
                    border-radius: 6px;
                    cursor: pointer;
                    transition: 0.2s;
                }
                .reaction-btn:hover {
                    background: var(--glass-hover);
                    transform: scale(1.3);
                }
            `}</style>
        </motion.div>
    );
};

// --- 10. MessageReactions ---
export const MessageReactions = ({ reactions = [], onReactionClick }) => {
    if (!reactions || reactions.length === 0) return null;

    // Group reactions by emoji
    const grouped = reactions.reduce((acc, r) => {
        acc[r.emoji] = acc[r.emoji] || [];
        acc[r.emoji].push(r.username);
        return acc;
    }, {});

    return (
        <div className="message-reactions">
            {Object.entries(grouped).map(([emoji, users]) => (
                <button
                    key={emoji}
                    className="reaction-chip"
                    onClick={() => onReactionClick(emoji)}
                    title={users.join(', ')}
                >
                    {emoji} <span>{users.length}</span>
                </button>
            ))}
            <style>{`
                .message-reactions {
                    display: flex;
                    flex-wrap: wrap;
                    gap: 4px;
                    margin-top: 6px;
                }
                .reaction-chip {
                    display: flex;
                    align-items: center;
                    gap: 4px;
                    background: rgba(255,255,255,0.1);
                    border: 1px solid var(--glass-border);
                    padding: 2px 8px;
                    border-radius: 12px;
                    font-size: 0.8rem;
                    cursor: pointer;
                    transition: 0.2s;
                }
                .reaction-chip:hover {
                    background: rgba(255,255,255,0.2);
                }
                .reaction-chip span {
                    font-size: 0.7rem;
                    color: var(--nude-muted);
                }
            `}</style>
        </div>
    );
};

// --- 11. ThemeToggle ---
export const ThemeToggle = ({ isDark, onToggle }) => {
    return (
        <button className="theme-toggle" onClick={onToggle} title={isDark ? 'Light Mode' : 'Dark Mode'}>
            <motion.div
                animate={{ rotate: isDark ? 0 : 180 }}
                transition={{ duration: 0.3 }}
            >
                {isDark ? '🌙' : '☀️'}
            </motion.div>
            <style>{`
                .theme-toggle {
                    background: transparent;
                    border: none;
                    font-size: 1.4rem;
                    cursor: pointer;
                    padding: 8px;
                    border-radius: 10px;
                    transition: 0.2s;
                }
                .theme-toggle:hover {
                    background: var(--glass-hover);
                }
            `}</style>
        </button>
    );
};

// --- 12. SearchMessages ---
export const SearchMessages = ({ messages, onResultClick, onClose }) => {
    const [query, setQuery] = useState('');

    const results = query.length > 1
        ? messages.filter(m => !m.system && m.text?.toLowerCase().includes(query.toLowerCase()))
        : [];

    return (
        <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="search-panel glass-card"
        >
            <div className="search-header">
                <Search size={18} />
                <input
                    type="text"
                    placeholder="Search messages..."
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    autoFocus
                />
                <button onClick={onClose}><X size={18} /></button>
            </div>

            {results.length > 0 && (
                <div className="search-results">
                    {results.slice(0, 10).map(msg => (
                        <div key={msg.id} className="search-result" onClick={() => onResultClick(msg.id)}>
                            <span className="result-user">{msg.username}</span>
                            <span className="result-text">{msg.text}</span>
                            <span className="result-time">{msg.timestamp}</span>
                        </div>
                    ))}
                </div>
            )}

            {query.length > 1 && results.length === 0 && (
                <div className="no-results">No messages found</div>
            )}

            <style>{`
                .search-panel {
                    position: absolute;
                    top: 80px;
                    right: 20px;
                    width: 350px;
                    padding: 15px;
                    z-index: 100;
                    background: rgba(20, 20, 35, 0.98);
                }
                .search-header {
                    display: flex;
                    align-items: center;
                    gap: 10px;
                    color: var(--nude-muted);
                }
                .search-header input {
                    flex: 1;
                    background: transparent;
                    border: none;
                    color: white;
                    font-size: 1rem;
                    outline: none;
                }
                .search-header button {
                    background: transparent;
                    border: none;
                    color: var(--nude-muted);
                    cursor: pointer;
                    padding: 4px;
                }
                .search-results {
                    margin-top: 15px;
                    max-height: 300px;
                    overflow-y: auto;
                }
                .search-result {
                    padding: 10px;
                    border-radius: 8px;
                    cursor: pointer;
                    transition: 0.2s;
                    display: flex;
                    flex-direction: column;
                    gap: 4px;
                }
                .search-result:hover {
                    background: var(--glass-hover);
                }
                .result-user {
                    font-size: 0.75rem;
                    color: var(--primary);
                    font-weight: 600;
                }
                .result-text {
                    font-size: 0.85rem;
                    color: var(--nude-light);
                    white-space: nowrap;
                    overflow: hidden;
                    text-overflow: ellipsis;
                }
                .result-time {
                    font-size: 0.7rem;
                    color: var(--nude-muted);
                }
                .no-results {
                    text-align: center;
                    color: var(--nude-muted);
                    padding: 20px;
                    font-size: 0.9rem;
                }
            `}</style>
        </motion.div>
    );
};

// --- 13. ImagePreview ---
export const ImagePreview = ({ src, onClose }) => {
    return (
        <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="image-preview-overlay"
            onClick={onClose}
        >
            <img src={src} alt="Preview" />
            <button className="close-preview" onClick={onClose}><X size={24} /></button>
            <style>{`
                .image-preview-overlay {
                    position: fixed;
                    inset: 0;
                    background: rgba(0,0,0,0.9);
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    z-index: 1000;
                    cursor: zoom-out;
                }
                .image-preview-overlay img {
                    max-width: 90%;
                    max-height: 90%;
                    border-radius: 12px;
                    box-shadow: 0 20px 60px rgba(0,0,0,0.5);
                }
                .close-preview {
                    position: absolute;
                    top: 20px;
                    right: 20px;
                    background: rgba(255,255,255,0.1);
                    border: none;
                    color: white;
                    padding: 10px;
                    border-radius: 50%;
                    cursor: pointer;
                }
            `}</style>
        </motion.div>
    );
};

// --- 14. NotificationSound ---
export const useNotificationSound = () => {
    const audioRef = useRef(null);

    useEffect(() => {
        // Create audio context for notification sound
        audioRef.current = new Audio('data:audio/wav;base64,UklGRnoGAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQoGAACBhYqFbF1fdJivrJBhNjVgodDbsGAxHxJJhrPT2aNeNR0EKWmYzODcrW1DJgkld6bR3tOifE0mBxhtp87h2rKIXC8LEFqNwtnh06WBWy4KBUl9t9La0p+CYDUNAzlqpMvV1qCCYzgOAy1em8HO0JuAYjkPBC9boLvJy5Z7XzcQBTRhpLrFxJF2WzYQBjhjp7nCwI1xVzMPBzpnqrnAvYpuUy8NBj1rrrrBvotvUi0LBD9trrm/vopuUS0KAkFvsLm/volvUS0JAkJwsLm/vYhuUCwIAURxsLi+vIduTywHAEVysbi9u4ZtTisGAEdzsbm9uoVsTSoFAEh0sbm8uYRrTCkEAEl1sbm8uINqSygDAAp2sbi7t4JpSicCAAx3sbm7toFoSCYBAAx4sbq6tYBnRyUAAA55srq6tH9mRiQAABB6sru6s35lRSMAABF7sru5sn1kRCIAABJ8s7u5sXxjQyEAABN9s7u4sHtiQiAAABR+s7u4r3phQR8AABV/tLu3rnlgQB4AABaAtLy3rXheP');
    }, []);

    const playSound = () => {
        if (audioRef.current) {
            audioRef.current.currentTime = 0;
            audioRef.current.play().catch(() => { });
        }
    };

    return playSound;
};
