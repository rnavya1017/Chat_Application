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
    }
});

const users = new Map(); // Store users by socket ID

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

        // Broadcast to everyone in the room (including the joiner)
        io.to(room).emit('room-users', usersInRoom);

        // Notify room with a system message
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

    socket.on('send-message', ({ room, message, username }) => {
        const timestamp = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        io.to(room).emit('message', {
            id: Math.random().toString(36).substr(2, 9),
            username,
            text: message,
            timestamp,
            senderId: socket.id
        });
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
