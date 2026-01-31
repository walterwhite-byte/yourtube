const express = require("express");
const app = express();
const http = require("http").createServer(app);
const io = require("socket.io")(http);
const path = require("path");

const PORT = process.env.PORT || 3000;
const PASSWORD = "1234"; // Set your chat password here

app.use(express.static(path.join(__dirname,"public")));
app.use(express.json());

// Optional: simple password check API
app.post("/check-password",(req,res)=>{
    const { password } = req.body;
    if(password === PASSWORD) res.json({ ok:true });
    else res.json({ ok:false });
});

const users = {}; // socket.id => room

io.on("connection", socket=>{
    console.log("New connection:", socket.id);

    // -------------------- JOIN ROOM --------------------
    socket.on("join-room", room=>{
        socket.join(room);
        users[socket.id] = room;

        // Notify others that this user is online
        socket.to(room).emit("user-online");

        // -------------------- CHAT MESSAGE --------------------
        socket.on("chat-message", data=>{
            // Broadcast to others in the room
            socket.to(room).emit("chat-message", data);
        });

        // -------------------- MEDIA MESSAGE --------------------
        socket.on("chat-media", data=>{
            socket.to(room).emit("chat-media", data);
        });

        // -------------------- EDIT MESSAGE --------------------
        socket.on("edit-message", data=>{
            socket.to(room).emit("edit-message", data);
        });

        // -------------------- MESSAGE SEEN --------------------
        socket.on("message-seen", msgId=>{
            socket.to(room).emit("message-seen", msgId);
        });

        // -------------------- TYPING --------------------
        socket.on("typing",()=>socket.to(room).emit("typing"));
        socket.on("stop-typing",()=>socket.to(room).emit("stop-typing"));

        // -------------------- VIDEO / VOICE CALL --------------------
        socket.on("offer", offer=>socket.to(room).emit("offer", offer));
        socket.on("answer", answer=>socket.to(room).emit("answer", answer));
        socket.on("ice-candidate", candidate=>socket.to(room).emit("ice-candidate", candidate));

        // -------------------- DISCONNECT --------------------
        socket.on("disconnect", ()=>{
            socket.to(room).emit("user-offline");
            delete users[socket.id];
        });
    });
});

http.listen(PORT, ()=>console.log(`Server running on port ${PORT}`));
