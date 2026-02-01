const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const dotenv = require('dotenv');

dotenv.config();

const path = require('path');
const app = express();
app.use(cors());
app.use(express.static(path.join(__dirname, '../client/dist')));

const server = http.createServer(app);
const io = new Server(server, {
    cors: {
        origin: "*",
        methods: ["GET", "POST"]
    },
    maxHttpBufferSize: 5e6 // 5MB for file sharing
});

const users = new Map(); // Store users by socket ID
const roomMessages = new Map(); // Store messages by room for history
const messageReactions = new Map(); // Store reactions by message ID

io.on('connection', (socket) => {
    console.log('User connected:', socket.id);

    socket.on('join', ({ username, room }) => {
        socket.join(room);
        users.set(socket.id, { username, room, peerId: null });

        // Get full list of users in this room
        const usersInRoom = [];
        users.forEach((data, id) => {
            if (data.room === room) {
                usersInRoom.push({ id, username: data.username, peerId: data.peerId });
            }
        });

        // Initialize room messages if not exists
        if (!roomMessages.has(room)) {
            roomMessages.set(room, []);
        }

        // Send message history to the joining user (last 50 messages)
        const history = roomMessages.get(room).slice(-50);
        socket.emit('message-history', history);

        // Broadcast to everyone in the room (including the joiner)
        io.to(room).emit('room-users', usersInRoom);

        // Notify room with a system message
        const joinMessage = {
            id: Date.now().toString(),
            text: `${username} joined the chat`,
            system: true,
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        };
        roomMessages.get(room).push(joinMessage);
        socket.to(room).emit('user-joined', {
            id: socket.id,
            username,
            message: `${username} joined the chat`
        });
    });

    socket.on('peer-ready', ({ peerId, room }) => {
        const user = users.get(socket.id);
        if (user) {
            user.peerId = peerId;
            socket.to(room).emit('peer-update', { id: socket.id, peerId });
        }
    });

    socket.on('typing', ({ room, username }) => {
        socket.to(room).emit('user-typing', { id: socket.id, username });
    });

    socket.on('stop-typing', ({ room }) => {
        socket.to(room).emit('user-stop-typing', { id: socket.id });
    });

    socket.on('send-message', ({ room, message, username, image, fileData }) => {
        const timestamp = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        const msgId = Math.random().toString(36).substr(2, 9) + Date.now();

        const msgData = {
            id: msgId,
            username,
            text: message,
            timestamp,
            senderId: socket.id,
            image: image || null,
            fileData: fileData || null,
            reactions: [],
            readBy: [socket.id]
        };

        // Store message in history
        if (roomMessages.has(room)) {
            roomMessages.get(room).push(msgData);
            // Keep only last 100 messages per room
            if (roomMessages.get(room).length > 100) {
                roomMessages.get(room).shift();
            }
        }

        io.to(room).emit('message', msgData);
    });

    // Message reactions
    socket.on('add-reaction', ({ room, messageId, emoji, username }) => {
        const reaction = { emoji, username, oderId: socket.id };

        if (!messageReactions.has(messageId)) {
            messageReactions.set(messageId, []);
        }

        const reactions = messageReactions.get(messageId);
        // Check if user already reacted with this emoji
        const existingIndex = reactions.findIndex(r => r.oderId === socket.id && r.emoji === emoji);

        if (existingIndex >= 0) {
            // Remove reaction if already exists
            reactions.splice(existingIndex, 1);
        } else {
            // Add new reaction
            reactions.push(reaction);
        }

        io.to(room).emit('reaction-update', { messageId, reactions });
    });

    // Delete message
    socket.on('delete-message', ({ room, messageId }) => {
        const messages = roomMessages.get(room);
        if (messages) {
            const msgIndex = messages.findIndex(m => m.id === messageId && m.senderId === socket.id);
            if (msgIndex >= 0) {
                messages.splice(msgIndex, 1);
                io.to(room).emit('message-deleted', { messageId });
            }
        }
    });

    // Mark message as read
    socket.on('mark-read', ({ room, messageId }) => {
        const messages = roomMessages.get(room);
        if (messages) {
            const msg = messages.find(m => m.id === messageId);
            if (msg && !msg.readBy.includes(socket.id)) {
                msg.readBy.push(socket.id);
                io.to(room).emit('message-read', { messageId, readBy: msg.readBy });
            }
        }
    });

    // WebRTC Signaling
    socket.on('call-user', ({ userToCall, signalData, from, name }) => {
        io.to(userToCall).emit('incoming-call', { signal: signalData, from, name });
    });

    socket.on('answer-call', (data) => {
        io.to(data.to).emit('call-accepted', data.signal);
    });

    socket.on('ice-candidate', ({ to, candidate }) => {
        io.to(to).emit('ice-candidate', { from: socket.id, candidate });
    });

    socket.on('disconnect', () => {
        const user = users.get(socket.id);
        if (user) {
            const room = user.room;

            const leaveMessage = {
                id: Date.now().toString(),
                text: `${user.username} left the chat`,
                system: true,
                timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
            };

            if (roomMessages.has(room)) {
                roomMessages.get(room).push(leaveMessage);
            }

            socket.to(room).emit('user-left', {
                id: socket.id,
                username: user.username,
                message: `${user.username} left the chat`
            });
            users.delete(socket.id);

            // Send updated list to remaining users
            const usersInRoom = [];
            users.forEach((data, id) => {
                if (data.room === room) {
                    usersInRoom.push({ id, username: data.username, peerId: data.peerId });
                }
            });
            io.to(room).emit('room-users', usersInRoom);
        }
        console.log('User disconnected:', socket.id);
    });
});

app.get('/{*splat}', (req, res) => {
    res.sendFile(path.join(__dirname, '../client/dist/index.html'));
});

const PORT = process.env.PORT || 5000;
server.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});
