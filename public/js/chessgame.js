const socket = io();
const chess = new Chess();
const boardElement = document.getElementById('chessBoard');
const statusElement = document.getElementById('gameStatus');
const playerRoleElement = document.getElementById('playerRole');
const resetBtn = document.getElementById('resetBtn');
const historyList = document.getElementById('historyList');

let playerRole = null;
let selectedSquare = null;
let validMoves = [];
let isGameOver = false;
let lastMove = null;

// Initialize the game
function initGame() {
    renderBoard();
    setupEventListeners();
    addBoardCoordinates();
}

// Render the chess board
function renderBoard() {
    boardElement.innerHTML = '';
    const board = chess.board();
    
    board.forEach((row, rowIndex) => {
        row.forEach((square, colIndex) => {
            const squareElement = createSquareElement(rowIndex, colIndex, square);
            boardElement.appendChild(squareElement);
        });
    });

    // Flip board for black player
    if (playerRole === 'b') {
        boardElement.classList.add('flipped');
    } else {
        boardElement.classList.remove('flipped');
    }

    addBoardCoordinates();
}

// Create a square element
function createSquareElement(row, col, piece) {
    const isLight = (row + col) % 2 === 0;
    const squareElement = document.createElement('div');
    squareElement.className = `square ${isLight ? 'light' : 'dark'}`;
    squareElement.dataset.row = row;
    squareElement.dataset.col = col;

    // Add last move highlight
    if (lastMove && (
        (lastMove.from.row === row && lastMove.from.col === col) ||
        (lastMove.to.row === row && lastMove.to.col === col)
    )) {
        squareElement.classList.add('last-move');
    }

    // Add check highlight
    if (piece && piece.type === 'k' && chess.in_check() && piece.color === chess.turn()) {
        squareElement.classList.add('check');
    }

    // Add click event for piece selection and movement
    squareElement.addEventListener('click', () => handleSquareClick(row, col));

    // Add piece if present
    if (piece) {
        const pieceElement = document.createElement('div');
        pieceElement.className = `piece ${piece.color === 'w' ? 'white' : 'black'}`;
        pieceElement.textContent = getPieceUnicode(piece);
        pieceElement.draggable = !isGameOver && playerRole && playerRole === piece.color;
        
        // Drag events
        pieceElement.addEventListener('dragstart', (e) => handleDragStart(e, row, col));
        pieceElement.addEventListener('dragend', handleDragEnd);
        
        squareElement.appendChild(pieceElement);
    }

    // Drag and drop events for the square
    squareElement.addEventListener('dragover', (e) => e.preventDefault());
    squareElement.addEventListener('drop', (e) => handleDrop(e, row, col));

    // Highlight selected square and valid moves
    if (selectedSquare && selectedSquare.row === row && selectedSquare.col === col) {
        squareElement.classList.add('selected');
    }

    if (validMoves.some(move => 
        move.to.row === row && move.to.col === col
    )) {
        squareElement.classList.add('valid-move');
    }

    return squareElement;
}

// Add board coordinates
function addBoardCoordinates() {
    const files = 'abcdefgh';
    const ranks = '87654321';
    
    // Remove existing coordinates
    document.querySelectorAll('.coordinates').forEach(el => el.remove());
    
    // Add file coordinates (a-h)
    for (let i = 0; i < 8; i++) {
        const fileCoord = document.createElement('div');
        fileCoord.className = 'coordinates file-coordinates';
        fileCoord.textContent = files[i];
        fileCoord.style.cssText = `
            position: absolute;
            ${playerRole === 'b' ? 'top: 4px; left: 6px;' : 'bottom: 4px; right: 6px;'}
            font-size: 12px;
            font-weight: 600;
            color: rgba(255, 255, 255, 0.7);
            pointer-events: none;
            z-index: 5;
        `;
        
        const square = boardElement.children[i + (playerRole === 'b' ? 56 : 0)];
        if (square) {
            square.style.position = 'relative';
            square.appendChild(fileCoord);
        }
    }
    
    // Add rank coordinates (1-8)
    for (let i = 0; i < 8; i++) {
        const rankCoord = document.createElement('div');
        rankCoord.className = 'coordinates rank-coordinates';
        rankCoord.textContent = ranks[i];
        rankCoord.style.cssText = `
            position: absolute;
            ${playerRole === 'b' ? 'bottom: 4px; right: 6px;' : 'top: 4px; left: 6px;'}
            font-size: 12px;
            font-weight: 600;
            color: rgba(255, 255, 255, 0.7);
            pointer-events: none;
            z-index: 5;
        `;
        
        const square = boardElement.children[i * 8 + (playerRole === 'b' ? 7 : 0)];
        if (square) {
            square.style.position = 'relative';
            square.appendChild(rankCoord);
        }
    }
}

// Handle square click
function handleSquareClick(row, col) {
    if (!playerRole || isGameOver) return;

    const piece = chess.board()[row][col];
    
    // If clicking on own piece, select it
    if (piece && piece.color === playerRole) {
        selectedSquare = { row, col };
        validMoves = getValidMoves(row, col);
        renderBoard();
        return;
    }

    // If a piece is selected and clicking on valid move square
    if (selectedSquare && validMoves.some(move => 
        move.to.row === row && move.to.col === col
    )) {
        const move = {
            from: coordinatesToAlgebraic(selectedSquare),
            to: coordinatesToAlgebraic({ row, col }),
            promotion: 'q'
        };
        
        makeMove(move);
    } else {
        // Deselect if clicking elsewhere
        selectedSquare = null;
        validMoves = [];
        renderBoard();
    }
}

// Handle drag start
function handleDragStart(e, row, col) {
    if (isGameOver) {
        e.preventDefault();
        return;
    }
    
    const piece = chess.board()[row][col];
    if (piece && piece.color === playerRole) {
        e.dataTransfer.setData('text/plain', `${row},${col}`);
        setTimeout(() => {
            e.target.classList.add('dragging');
        }, 0);
    }
}

// Handle drag end
function handleDragEnd(e) {
    e.target.classList.remove('dragging');
}

// Handle drop
function handleDrop(e, toRow, toCol) {
    if (isGameOver) return;
    
    e.preventDefault();
    const data = e.dataTransfer.getData('text/plain');
    const [fromRow, fromCol] = data.split(',').map(Number);
    
    const move = {
        from: coordinatesToAlgebraic({ row: fromRow, col: fromCol }),
        to: coordinatesToAlgebraic({ row: toRow, col: toCol }),
        promotion: 'q'
    };
    
    makeMove(move);
}

// Convert coordinates to algebraic notation
function coordinatesToAlgebraic(coords) {
    const files = 'abcdefgh';
    const ranks = '87654321';
    return files[coords.col] + ranks[coords.row];
}

// Convert algebraic notation to coordinates
function algebraicToCoordinates(algebraic) {
    const files = 'abcdefgh';
    const ranks = '87654321';
    return {
        row: ranks.indexOf(algebraic[1]),
        col: files.indexOf(algebraic[0])
    };
}

// Get valid moves for a piece
function getValidMoves(row, col) {
    const moves = [];
    const from = coordinatesToAlgebraic({ row, col });
    
    try {
        // Get all possible moves for the piece
        const possibleMoves = chess.moves({ 
            square: from, 
            verbose: true 
        });
        
        possibleMoves.forEach(move => {
            const toCoords = algebraicToCoordinates(move.to);
            moves.push({
                from: { row, col },
                to: toCoords,
                algebraic: move
            });
        });
    } catch (err) {
        console.log('Error getting valid moves:', err);
    }
    
    return moves;
}

// Make a move
function makeMove(move) {
    try {
        const result = chess.move(move);
        if (result) {
            socket.emit('move', move);
            lastMove = {
                from: algebraicToCoordinates(move.from),
                to: algebraicToCoordinates(move.to)
            };
            selectedSquare = null;
            validMoves = [];
            addMoveToHistory(result);
            return true;
        }
    } catch (err) {
        console.log('Invalid move:', move);
    }
    
    selectedSquare = null;
    validMoves = [];
    renderBoard();
    return false;
}

// Add move to history
function addMoveToHistory(move) {
    const moveElement = document.createElement('div');
    moveElement.className = 'flex justify-between py-1 border-b border-slate-700 last:border-b-0 move-item';
    
    const moveNumber = Math.ceil(chess.history().length / 2);
    const isWhiteMove = chess.history().length % 2 === 1;
    
    if (isWhiteMove) {
        moveElement.innerHTML = `
            <span class="text-cyan-400">${moveNumber}.</span>
            <span class="text-white">${move.san}</span>
            <span></span>
        `;
    } else {
        // For black moves, update the previous move element
        const lastMoveElement = historyList.lastElementChild;
        if (lastMoveElement) {
            lastMoveElement.innerHTML = `
                <span class="text-cyan-400">${moveNumber-1}.</span>
                <span class="text-white">${chess.history({verbose: true})[chess.history().length-2].san}</span>
                <span class="text-gray-400">${move.san}</span>
            `;
        }
    }
    
    if (isWhiteMove) {
        historyList.appendChild(moveElement);
    }
    historyList.scrollTop = historyList.scrollHeight;
}

// Get piece Unicode character
function getPieceUnicode(piece) {
    const unicodePieces = {
        'p': '♟', 'r': '♜', 'n': '♞', 'b': '♝', 'q': '♛', 'k': '♚',
        'P': '♙', 'R': '♖', 'N': '♘', 'B': '♗', 'Q': '♕', 'K': '♔'
    };
    return unicodePieces[piece.type] || '';
}

// Show game over modal
function showGameOverModal(result) {
    isGameOver = true;
    
    let message = '';
    let title = '';
    
    if (result.winner) {
        title = `🎉 ${result.winner === 'white' ? 'White' : 'Black'} Wins!`;
        if (result.reason === 'checkmate') {
            message = `By Checkmate!`;
        } else if (result.reason.includes('surrendered')) {
            message = `Opponent surrendered`;
        } else if (result.reason.includes('disconnected')) {
            message = `Opponent disconnected`;
        }
    } else {
        title = '🤝 Game Drawn';
        switch (result.reason) {
            case 'stalemate':
                message = 'Stalemate';
                break;
            case 'threefold repetition':
                message = 'Threefold Repetition';
                break;
            case 'insufficient material':
                message = 'Insufficient Material';
                break;
            case 'fifty-move rule':
                message = 'Fifty-Move Rule';
                break;
            default:
                message = 'Draw';
        }
    }
    
    // Create modal
    const modal = document.createElement('div');
    modal.className = 'fixed inset-0 bg-black bg-opacity-75 flex items-center justify-center z-50';
    modal.innerHTML = `
        <div class="glass-effect p-8 rounded-2xl max-w-md mx-4 text-center transform scale-95 animate-scaleIn">
            <div class="text-4xl mb-4">${result.winner ? '🏆' : '🤝'}</div>
            <h2 class="text-3xl font-bold mb-2 bg-gradient-to-r from-yellow-400 to-orange-500 bg-clip-text text-transparent">
                ${title}
            </h2>
            <p class="text-xl text-gray-300 mb-6">${message}</p>
            <div class="flex gap-4 justify-center">
                <button id="newGameBtn" class="btn bg-gradient-to-r from-green-500 to-emerald-600">
                    New Game
                </button>
                <button id="closeModalBtn" class="btn bg-gradient-to-r from-gray-600 to-gray-700">
                    Close
                </button>
            </div>
        </div>
    `;
    
    document.body.appendChild(modal);
    
    // Add styles for animation
    const style = document.createElement('style');
    style.textContent = `
        @keyframes scaleIn {
            from { transform: scale(0.8); opacity: 0; }
            to { transform: scale(1); opacity: 1; }
        }
        .animate-scaleIn { animation: scaleIn 0.3s ease-out; }
    `;
    document.head.appendChild(style);
    
    // Event listeners for modal buttons
    modal.querySelector('#newGameBtn').addEventListener('click', () => {
        socket.emit('resetGame');
        document.body.removeChild(modal);
        document.head.removeChild(style);
    });
    
    modal.querySelector('#closeModalBtn').addEventListener('click', () => {
        document.body.removeChild(modal);
        document.head.removeChild(style);
    });
}

// Setup event listeners
function setupEventListeners() {
    resetBtn.addEventListener('click', () => {
        socket.emit('resetGame');
    });
    
    // Add surrender button
    const surrenderBtn = document.createElement('button');
    surrenderBtn.className = 'btn bg-gradient-to-r from-red-500 to-pink-600';
    surrenderBtn.textContent = '🏳️ Surrender';
    surrenderBtn.addEventListener('click', () => {
        if (confirm('Are you sure you want to surrender?')) {
            socket.emit('surrender');
        }
    });
    
    document.querySelector('#playerInfo').parentElement.appendChild(surrenderBtn);
}

// Socket event handlers
socket.on('playerRole', (role) => {
    playerRole = role;
    playerRoleElement.textContent = role === 'w' ? 'White' : 'Black';
    playerRoleElement.className = `player-badge ${role === 'w' ? 'bg-blue-500' : 'bg-red-500'}`;
    renderBoard();
});

socket.on('spectatorRole', () => {
    playerRole = null;
    playerRoleElement.textContent = 'Spectator';
    playerRoleElement.className = 'player-badge bg-gray-500';
    renderBoard();
});

socket.on('boardState', (fen) => {
    chess.load(fen);
    renderBoard();
});

socket.on('move', (move) => {
    const result = chess.move(move);
    if (result) {
        lastMove = {
            from: algebraicToCoordinates(move.from),
            to: algebraicToCoordinates(move.to)
        };
        addMoveToHistory(result);
    }
    renderBoard();
});

socket.on('gameStatus', (status) => {
    statusElement.textContent = status;
});

socket.on('gameOver', (result) => {
    showGameOverModal(result);
});

socket.on('gameReset', () => {
    chess.reset();
    historyList.innerHTML = '';
    selectedSquare = null;
    validMoves = [];
    lastMove = null;
    isGameOver = false;
    renderBoard();
});

socket.on('clearGameOver', () => {
    isGameOver = false;
    // Remove any existing modals
    document.querySelectorAll('.fixed.inset-0').forEach(modal => modal.remove());
});

socket.on('invalidMove', (message) => {
    // Show temporary error message
    const errorDiv = document.createElement('div');
    errorDiv.className = 'fixed top-4 left-1/2 transform -translate-x-1/2 bg-red-500 text-white px-6 py-3 rounded-lg shadow-lg z-50';
    errorDiv.textContent = message;
    document.body.appendChild(errorDiv);
    
    setTimeout(() => {
        document.body.removeChild(errorDiv);
    }, 3000);
    
    renderBoard();
});

// Initialize the game when page loads
document.addEventListener('DOMContentLoaded', initGame);