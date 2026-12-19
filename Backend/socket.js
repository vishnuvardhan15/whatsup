const { Server } = require("socket.io");
const jwt = require('jsonwebtoken');
const User = require('./model/user');

/*
=========================================
WEBSOCKET SERVER
=========================================
Every socket must send its JWT (socket.auth.token).
Each user joins a personal room "user:<id>", so messages,
typing events and presence reach them on every open tab.
*/
const userRoom = (id) => `user:${id}`;

function initSocket(httpServer, app) {

    const io = new Server(httpServer, {
        cors: {
            origin: '*'
        }
    });

    // userId -> number of open sockets (a user can have several tabs)
    const onlineUsers = new Map();

    io.use((socket, next) => {
        const token = socket.handshake.auth && socket.handshake.auth.token;
        if (!token) {
            return next(new Error("Unauthorized"));
        }
        try {
            const decoded = jwt.verify(token, process.env.JWT_SECRET);
            socket.userId = decoded.id;
            next();
        } catch (err) {
            next(new Error("Unauthorized"));
        }
    });

    io.on("connection",(socket)=>{

        const userId = socket.userId;

        socket.join(userRoom(userId));

        const openSockets = (onlineUsers.get(userId) || 0) + 1;
        onlineUsers.set(userId, openSockets);

        // tell this user who is online right now
        socket.emit("online-users", Array.from(onlineUsers.keys()));

        // tell everyone else this user came online (first tab only)
        if (openSockets === 1) {
            socket.broadcast.emit("user-online", { userId });
        }

        // No "join-chat" handler on purpose: clients must not choose their own
        // rooms, or anyone could join "user:<someoneElse>" and read their messages.
        // Every event reaches a user through the personal room joined above.

        // typing indicator: forward to the other person only.
        // Payloads come from the client, so check their shape first: a bad
        // payload must be ignored, never throw (a throw here stops the server).
        const relay = (event) => (payload) => {
            if (!payload || typeof payload !== "object") return;
            const { to, chatId } = payload;
            if (typeof to !== "string" || !to) return;
            io.to(userRoom(to)).emit(event, {
                from: userId,
                chatId: typeof chatId === "string" ? chatId : undefined
            });
        };

        socket.on("typing", relay("typing"));
        socket.on("stop-typing", relay("stop-typing"));

        socket.on("disconnect", async ()=>{
            const remaining = (onlineUsers.get(userId) || 1) - 1;

            if (remaining > 0) {
                onlineUsers.set(userId, remaining);
                return;
            }

            onlineUsers.delete(userId);
            const lastSeen = new Date();

            io.emit("user-offline", { userId, lastSeen });

            try {
                await User.findByIdAndUpdate(userId, { lastSeen });
            } catch (err) {
                console.log("Could not save lastSeen:", err.message);
            }
        });

    });

    // controllers use these to push events after saving to the database
    app.set("io", io);
    app.set("userRoom", userRoom);

    return io;
}

module.exports = initSocket;
