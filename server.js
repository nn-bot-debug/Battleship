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

  socket.on('updateField', (boardData) => {
    for (const roomId in games) {
      const room = games[roomId];
      
      if (room.player1 === socket.id) {
        room.board1 = boardData; 
        console.log(`Player 1 saved board in room ${roomId}`);
        checkBothBoardsReady(roomId);
        break;
      } 
      else if (room.player2 === socket.id) {
        room.board2 = boardData; 
        console.log(`Player 2 saved board in room ${roomId}`);
        checkBothBoardsReady(roomId);
        break;
      }
    }
  });

  socket.on('makeShot', (data) => {
    let currentRoomId = null;
    let isPlayer1 = false;

    for (const roomId in games) {
      if (games[roomId].player1 === socket.id) {
        currentRoomId = roomId;
        isPlayer1 = true;
        break;
      } else if (games[roomId].player2 === socket.id) {
        currentRoomId = roomId;
        isPlayer1 = false;
        break;
      }
    }

    if (!currentRoomId) return;

    const room = games[currentRoomId];

    if (room.currentTurn !== socket.id) {
        return;
    }

    const targetBoard = isPlayer1 ? room.board2 : room.board1;
    const targetSocketId = isPlayer1 ? room.player2 : room.player1;

    if (!targetBoard) return;

    const cellIndex = targetBoard.findIndex(c => c.Row === data.row && c.Column === data.col);

    if (cellIndex !== -1) {
      const cell = targetBoard[cellIndex];
      let newStatus = cell.Status;
      let nextTurn = room.currentTurn;

      if (cell.Status === 1) { 
        newStatus = 2; 
        console.log(`Player ${socket.id} HIT at ${data.row}x${data.col}!`);
      } else if (cell.Status === 0) { 
        newStatus = 3; 
        nextTurn = isPlayer1 ? room.player2 : room.player1;
        room.currentTurn = nextTurn;
        console.log(`Player ${socket.id} MISSED at ${data.row}x${data.col}!`);
      }

      targetBoard[cellIndex].Status = newStatus;

      io.to(currentRoomId).emit('shotResult', {
        row: data.row,
        col: data.col,
        status: newStatus,
        shooter: socket.id,
        target: targetSocketId,
        nextTurn: nextTurn
      });
    }
  });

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

function checkBothBoardsReady(roomId) {
    const room = games[roomId];
    
    if (room.board1 && room.board2) {
        console.log(`In room ${roomId} both players are ready!`);
        
        room.currentTurn = room.player1;

        io.to(roomId).emit('gameStarted', { 
            message: "Both players have placed their ships! The battle begins.",
            turn: room.currentTurn
        });
    }
}