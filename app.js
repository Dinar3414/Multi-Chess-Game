const express = require('express');
const http = require('http');
const path = require('path');
const { Server } = require("socket.io");
const { Chess } = require('chess.js');

const app = express();
const server = http.createServer(app);
const io = new Server(server);

app.set("view engine", "ejs");
app.use(express.static(path.join(__dirname, "public")));

// Game state
const games = {
  main: {
    chess: new Chess(),
    players: {},
    spectators: new Set(),
    gameOver: false,
    winner: null
  }
};

app.get('/', (req, res) => {
  res.render('index', { title: "Chess Game" });
});

io.on("connection", (socket) => {
  console.log("Player connected:", socket.id);

  const game = games.main;

  // Assign player role
  if (!game.players.white) {
    game.players.white = socket.id;
    socket.emit("playerRole", "w");
    console.log("Assigned white to:", socket.id);
  } else if (!game.players.black) {
    game.players.black = socket.id;
    socket.emit("playerRole", "b");
    console.log("Assigned black to:", socket.id);
  } else {
    game.spectators.add(socket.id);
    socket.emit("spectatorRole");
    console.log("Assigned spectator to:", socket.id);
  }

  // Send initial game state
  sendGameState(socket);

  socket.on("disconnect", () => {
    console.log("Player disconnected:", socket.id);
    
    if (socket.id === game.players.white) {
      delete game.players.white;
      // If a player disconnects, end the game
      if (!game.gameOver) {
        game.gameOver = true;
        game.winner = 'black';
        io.emit("gameOver", { winner: 'black', reason: 'White player disconnected' });
      }
    } else if (socket.id === game.players.black) {
      delete game.players.black;
      if (!game.gameOver) {
        game.gameOver = true;
        game.winner = 'white';
        io.emit("gameOver", { winner: 'white', reason: 'Black player disconnected' });
      }
    } else {
      game.spectators.delete(socket.id);
    }
  });

  socket.on("move", (move) => {
    try {
      const game = games.main;
      
      // Don't allow moves if game is over
      if (game.gameOver) {
        socket.emit("invalidMove", "Game is over");
        return;
      }
      
      // Validate player turn
      if (game.chess.turn() === "w" && socket.id !== game.players.white) {
        socket.emit("invalidMove", "Not your turn");
        return;
      }
      if (game.chess.turn() === "b" && socket.id !== game.players.black) {
        socket.emit("invalidMove", "Not your turn");
        return;
      }

      // Attempt to make the move
      const result = game.chess.move(move);
      
      if (result) {
        // Check game state after move
        checkGameState();
        
        // Broadcast successful move
        io.emit("move", move);
        io.emit("boardState", game.chess.fen());
        io.emit("gameStatus", getGameStatus(game.chess));
        
        console.log(`Move made: ${move.from} to ${move.to} by ${socket.id}`);
      } else {
        socket.emit("invalidMove", "Invalid move");
        console.log("Invalid move attempted:", move);
      }
    } catch (err) {
      console.error("Move error:", err);
      socket.emit("invalidMove", "Move error occurred");
    }
  });

  socket.on("resetGame", () => {
    // Only allow players to reset
    if (socket.id === game.players.white || socket.id === game.players.black) {
      resetGame();
      console.log("Game reset by:", socket.id);
    }
  });

  socket.on("surrender", () => {
    if (!game.gameOver) {
      if (socket.id === game.players.white) {
        game.gameOver = true;
        game.winner = 'black';
        io.emit("gameOver", { winner: 'black', reason: 'White surrendered' });
      } else if (socket.id === game.players.black) {
        game.gameOver = true;
        game.winner = 'white';
        io.emit("gameOver", { winner: 'white', reason: 'Black surrendered' });
      }
    }
  });
});

function checkGameState() {
  const game = games.main;
  
  if (game.chess.isCheckmate()) {
    game.gameOver = true;
    game.winner = game.chess.turn() === 'w' ? 'black' : 'white';
    io.emit("gameOver", { 
      winner: game.winner, 
      reason: 'checkmate' 
    });
  } else if (game.chess.isStalemate()) {
    game.gameOver = true;
    io.emit("gameOver", { 
      winner: null, 
      reason: 'stalemate' 
    });
  } else if (game.chess.isDraw()) {
    game.gameOver = true;
    let reason = 'draw';
    if (game.chess.isThreefoldRepetition()) reason = 'threefold repetition';
    if (game.chess.isInsufficientMaterial()) reason = 'insufficient material';
    if (game.chess.isFiftyMove()) reason = 'fifty-move rule';
    
    io.emit("gameOver", { 
      winner: null, 
      reason: reason 
    });
  }
}

function resetGame() {
  const game = games.main;
  game.chess.reset();
  game.gameOver = false;
  game.winner = null;
  
  io.emit("boardState", game.chess.fen());
  io.emit("gameStatus", getGameStatus(game.chess));
  io.emit("gameReset");
  io.emit("clearGameOver");
}

function getGameStatus(chess) {
  if (chess.isCheckmate()) {
    return `Checkmate! ${chess.turn() === 'w' ? 'Black' : 'White'} wins!`;
  } else if (chess.isDraw()) {
    if (chess.isStalemate()) return "Stalemate! Game drawn.";
    if (chess.isThreefoldRepetition()) return "Threefold repetition! Game drawn.";
    if (chess.isInsufficientMaterial()) return "Insufficient material! Game drawn.";
    if (chess.isFiftyMove()) return "Fifty-move rule! Game drawn.";
    return "Game drawn!";
  } else if (chess.isCheck()) {
    return `Check! ${chess.turn() === 'w' ? 'White' : 'Black'} is in check.`;
  } else {
    return `${chess.turn() === 'w' ? 'White' : 'Black'} to move`;
  }
}

function sendGameState(socket) {
  const game = games.main;
  socket.emit("boardState", game.chess.fen());
  socket.emit("gameStatus", getGameStatus(game.chess));
  
  if (game.gameOver) {
    socket.emit("gameOver", { 
      winner: game.winner, 
      reason: 'game in progress when connected' 
    });
  }
}

server.listen(3000, () => {
  console.log("Chess server running on http://localhost:3000");
});