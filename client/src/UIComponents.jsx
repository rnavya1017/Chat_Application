import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

// --- 1. EncryptedText ---
export const EncryptedText = ({ text, revealDelayMs = 50, className }) => {
    const [displayText, setDisplayText] = useState('');
    const chars = '!@#$%^&*()_+{}:"<>?-=[];\',./';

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
        <div className="typing-indicator">
            {typingUsers.map(u => u.username).join(', ')} {typingUsers.length > 1 ? 'are' : 'is'} typing...
            <style>{`
        .typing-indicator { font-size: 0.75rem; color: var(--accent-green); margin-bottom: 5px; font-style: italic; }
      `}</style>
        </div>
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


