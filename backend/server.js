// import app from "./app.js" 
// const PORT=5000; 
// app.listen(PORT,()=>{
//     console.log(`server running on Port ${PORT}`)
// }) 

import dotenv from "dotenv";
import { createServer } from "node:http";
import { Server } from "socket.io";
dotenv.config();
import app from "./app.js";
import connectDB from "./config/db.js";
import socketAuth from "./middleware/socketAuth.js";

const PORT = process.env.PORT || 5000;

import dns from 'node:dns';
dns.setServers(['8.8.8.8', '1.1.1.1']);

// ... rest of your imports and mongoose.connect()

// Create HTTP Server 
const server = createServer(app);
// Attach Socket.IO to the HTTP Server... 
const io = new Server(server, {
    cors: {
        origin: [
            "http://localhost:5173",
            "http://localhost:5174",
            process.env.CLIENT_URL
        ],
        credentials: true
    }
})
// app.listen(PORT, () => {
//       console.log(`Server running on port ${PORT}`);
//     });
// Check JWT before allowing connection 
io.use(socketAuth);


// When frontend Connects ... 
io.on("connection", (socket) => {
    console.log("User Connected", socket.id);
    // When frontend Disconnects 
    socket.on("disconnect", () => {
        console.log("User Disconnected ... ");
    });
});


// Start Backend 
async function startServer() {
    await connectDB();
    server.listen(PORT, () => {
        console.log(`Server is running on port ${PORT}`);
    })
}

startServer();

