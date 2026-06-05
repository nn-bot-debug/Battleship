const express = require('express');
const http = require('http');
const { Server } = require('socket.io');

const app = express();
const server = http.createServer(app);
const io = new Server(server);
app.use(express.static('public'));

server.listen(3000, () => {
    console.log('Server is running on http://localhost:3000');
});

io.on('connection', (socket) => {
  console.log("New player connected: " + socket.id);
  const roomId = joinOrCreateGame(socket.id);
  socket.join(roomId);
  console.log("Player " + socket.id + " joined room: " + roomId);
  const room = games[roomId];
  if (room.player1 && room.player2) {
      console.log("Game ready in room: " + roomId);
      io.to(roomId).emit('gameReady', { message: "Game is ready!"});
  }
  socket.on('disconnect', () => {
    console.log("Player disconnected: " + socket.id);
    for (const roomId in games) {
      const room = games[roomId];
      if (room.player1 === socket.id || room.player2 === socket.id) {
        console.log("Room " + roomId + " is affected by disconnection of player: " + socket.id);
        io.to(roomId).emit('opponentLeft', { message: "Your opponent has left the game." });
        delete games[roomId]; 
        break; 
      }
    }
  });
});

const games = {};

function joinOrCreateGame(socketId) {

    for (const roomId in games) {
        const room = games[roomId];
        
        if (room.player1 && !room.player2) {
          room.player2 = socketId;
          return roomId;
        }
    }

    const newRoomId = "game_" + Date.now(); 
    games[newRoomId] = {
        player1: socketId,
        player2: null
    };
    
    return newRoomId;
}