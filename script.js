// --- Definições de Estado Inicial ---
const boardSize = 9; // Tabuleiro 9x9
const initialPlayerPositions = {
    p1: { x: 4, y: 8 }, // Jogador 1 (azul) começa embaixo
    p2: { x: 4, y: 0 }  // Jogador 2 (vermelho) começa em cima
};
const initialPlayerBarriers = { p1: 8, p2: 8 };

let gameState = {}; // Objeto que armazenará todo o estado atual do jogo

// --- Elementos do DOM ---
const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const gameInfoDiv = document.getElementById('game-info');
const modeToggleBtn = document.getElementById('modeToggleBtn');
const orientationToggleBtn = document.getElementById('orientationToggleBtn');
const resetBtn = document.getElementById('resetBtn');

const CELL_SIZE = canvas.width / boardSize; // Tamanho de cada célula do tabuleiro

let gameMode = 'move'; // 'move' ou 'barrier'
let barrierOrientation = 'horizontal'; // 'horizontal' ou 'vertical'

// --- Funções Auxiliares (adaptadas de TypeScript para JavaScript puro) ---

// Normaliza uma aresta (segmento de caminho entre duas células) para uma representação string consistente
function normalizeEdge(x1, y1, x2, y2) {
    const pA = { x: x1, y: y1 };
    const pB = { x: x2, y: y2 };
    if (pA.x > pB.x || (pA.x === pB.x && pA.y > pB.y)) {
        return `${pB.x},${pB.y}-${pA.x},${pA.y}`;
    }
    return `${pA.x},${pA.y}-${pB.x},${pB.y}`;
}

// Gera as duas arestas bloqueadas por uma barreira
function getBlockedEdgesForBarrier(barrier) {
    const blockedEdges = new Set();
    const { r, c, orientation } = barrier; // r, c são 0-7

    if (orientation === 'horizontal') {
        blockedEdges.add(normalizeEdge(c, r, c, r + 1));
        blockedEdges.add(normalizeEdge(c + 1, r, c + 1, r + 1));
    } else { // vertical
        blockedEdges.add(normalizeEdge(c, r, c + 1, r));
        blockedEdges.add(normalizeEdge(c, r + 1, c + 1, r + 1));
    }
    return blockedEdges;
}

// Verifica se um movimento específico (entre from e to) é bloqueado
function isPathBlocked(from, to, allBlockedEdges) {
    const edgeKey = normalizeEdge(from.x, from.y, to.x, to.y);
    return allBlockedEdges.has(edgeKey);
}

// Algoritmo de Busca em Largura (BFS) para verificar caminho até o objetivo
function canReachGoal(player, playerPos, currentBarriers, boardSize) {
    const queue = [];
    const visited = new Set();

    queue.push(playerPos);
    visited.add(`${playerPos.x},${playerPos.y}`);

    const goalRow = (player === 'p1') ? 0 : boardSize - 1; // P1 mira na linha 0, P2 mira na linha 8

    const allCurrentBlockedEdges = new Set();
    for (const barrier of currentBarriers) {
        getBlockedEdgesForBarrier(barrier).forEach(edge => allCurrentBlockedEdges.add(edge));
    }

    while (queue.length > 0) {
        const current = queue.shift();

        if (current.y === goalRow) {
            return true;
        }

        const possibleMoves = [
            { dx: 0, dy: 1 },  // Baixo
            { dx: 0, dy: -1 }, // Cima
            { dx: 1, dy: 0 },  // Direita
            { dx: -1, dy: 0 }  // Esquerda
        ];

        for (const move of possibleMoves) {
            const next = { x: current.x + move.dx, y: current.y + move.dy };

            if (next.x >= 0 && next.x < boardSize && next.y >= 0 && next.y < boardSize) {
                if (!isPathBlocked(current, next, allCurrentBlockedEdges)) {
                    if (!visited.has(`${next.x},${next.y}`)) {
                        visited.add(`${next.x},${next.y}`);
                        queue.push(next);
                    }
                }
            }
        }
    }
    return false;
}

// --- Lógica Principal do Jogo ---

function initGame() {
    gameState = {
        playerPositions: { ...initialPlayerPositions }, // Copia para não modificar o original
        barriers: [],
        playerBarriersRemaining: { ...initialPlayerBarriers },
        currentPlayer: 'p1',
        winner: null
    };
    renderGame();
}

function isValidPlayerMove(targetX, targetY) {
    const player = gameState.currentPlayer;
    const currentPos = gameState.playerPositions[player];

    if (targetX < 0 || targetX >= boardSize || targetY < 0 || targetY >= boardSize) {
        return false;
    }

    const dx = Math.abs(currentPos.x - targetX);
    const dy = Math.abs(currentPos.y - targetY);
    if (!((dx === 0 && dy === 1) || (dx === 1 && dy === 0))) {
        return false;
    }

    const allBlockedEdges = new Set();
    for (const barrier of gameState.barriers) {
        getBlockedEdgesForBarrier(barrier).forEach(edge => allBlockedEdges.add(edge));
    }
    if (isPathBlocked(currentPos, { x: targetX, y: targetY }, allBlockedEdges)) {
        return false;
    }

    const otherPlayer = player === 'p1' ? 'p2' : 'p1';
    if (targetX === gameState.playerPositions[otherPlayer].x &&
        targetY === gameState.playerPositions[otherPlayer].y) {
        return false; // Não pode mover para a célula do outro jogador
    }

    return true;
}

function movePlayer(targetX, targetY) {
    if (!isValidPlayerMove(targetX, targetY)) {
        console.warn("Movimento inválido.");
        return false;
    }

    const player = gameState.currentPlayer;
    gameState.playerPositions[player] = { x: targetX, y: targetY };

    if (checkWinCondition(player)) {
        gameState.winner = player;
        return true;
    }

    switchPlayer();
    return true;
}

function isValidBarrierPlacement(r, c, orientation) {
    const player = gameState.currentPlayer;

    if (gameState.playerBarriersRemaining[player] <= 0) {
        console.warn("Nenhuma barreira restante para este jogador.");
        return false;
    }

    if (r < 0 || r > boardSize - 2 || c < 0 || c > boardSize - 2) {
        console.warn("Posição da barreira fora dos limites válidos (0-7).");
        return false;
    }

    const newBarrier = { r, c, orientation };
    const newBlockedEdges = getBlockedEdgesForBarrier(newBarrier);

    for (const existingBarrier of gameState.barriers) {
        const existingBlockedEdges = getBlockedEdgesForBarrier(existingBarrier);
        for (const newEdge of newBlockedEdges) {
            if (existingBlockedEdges.has(newEdge)) {
                console.warn("Barreira se sobrepõe a uma existente.");
                return false;
            }
        }
    }

    // **CRUCIAL:** Verifica se a barreira não bloqueia completamente o caminho
    const tempBarriers = [...gameState.barriers, newBarrier];
    const p1Pos = gameState.playerPositions.p1;
    const p2Pos = gameState.playerPositions.p2;

    if (!canReachGoal('p1', p1Pos, tempBarriers, boardSize) ||
        !canReachGoal('p2', p2Pos, tempBarriers, boardSize)) {
        console.warn("Barreira bloqueia completamente o caminho de um jogador.");
        return false;
    }

    return true;
}

function placeBarrier(r, c, orientation) {
    if (!isValidBarrierPlacement(r, c, orientation)) {
        return false;
    }

    const player = gameState.currentPlayer;
    gameState.barriers.push({ r, c, orientation });
    gameState.playerBarriersRemaining[player]--;

    switchPlayer();
    return true;
}

function checkWinCondition(player) {
    const pos = gameState.playerPositions[player];
    if (player === 'p1' && pos.y === 0) {
        return true;
    }
    if (player === 'p2' && pos.y === boardSize - 1) {
        return true;
    }
    return false;
}

function switchPlayer() {
    gameState.currentPlayer = gameState.currentPlayer === 'p1' ? 'p2' : 'p1';
}

// --- Funções de Renderização (Desenho no Canvas) ---

function drawBoard() {
    ctx.clearRect(0, 0, canvas.width, canvas.height); // Limpa o canvas

    // Desenha as células do tabuleiro
    ctx.strokeStyle = '#5c3e21'; // Cor da linha do tabuleiro
    ctx.lineWidth = 1;
    for (let r = 0; r < boardSize; r++) {
        for (let c = 0; c < boardSize; c++) {
            ctx.strokeRect(c * CELL_SIZE, r * CELL_SIZE, CELL_SIZE, CELL_SIZE);
        }
    }
}

function drawPlayers() {
    const { p1, p2 } = gameState.playerPositions;

    // Jogador 1 (Azul)
    ctx.beginPath();
    ctx.arc(p1.x * CELL_SIZE + CELL_SIZE / 2, p1.y * CELL_SIZE + CELL_SIZE / 2, CELL_SIZE / 3, 0, Math.PI * 2);
    ctx.fillStyle = 'blue';
    ctx.fill();
    ctx.strokeStyle = 'black';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Jogador 2 (Vermelho)
    ctx.beginPath();
    ctx.arc(p2.x * CELL_SIZE + CELL_SIZE / 2, p2.y * CELL_SIZE + CELL_SIZE / 2, CELL_SIZE / 3, 0, Math.PI * 2);
    ctx.fillStyle = 'red';
    ctx.fill();
    ctx.strokeStyle = 'black';
    ctx.lineWidth = 2;
    ctx.stroke();
}

function drawBarriers() {
    ctx.fillStyle = 'black';
    for (const barrier of gameState.barriers) {
        if (barrier.orientation === 'horizontal') {
            ctx.fillRect(
                (barrier.c * CELL_SIZE) + (CELL_SIZE * 0.1),
                ((barrier.r + 1) * CELL_SIZE) - (CELL_SIZE * 0.1),
                (CELL_SIZE * 2) - (CELL_SIZE * 0.2),
                CELL_SIZE * 0.2
            );
        } else { // vertical
            ctx.fillRect(
                ((barrier.c + 1) * CELL_SIZE) - (CELL_SIZE * 0.1),
                (barrier.r * CELL_SIZE) + (CELL_SIZE * 0.1),
                CELL_SIZE * 0.2,
                (CELL_SIZE * 2) - (CELL_SIZE * 0.2)
            );
        }
    }
}

function updateGameInfo() {
    if (!gameInfoDiv) return;
    let text = `É a vez do Jogador: ${gameState.currentPlayer === 'p1' ? 'Azul' : 'Vermelho'} | `;
    text += `Barreiras Azuis: ${gameState.playerBarriersRemaining.p1} | `;
    text += `Barreiras Vermelhas: ${gameState.playerBarriersRemaining.p2}`;

    if (gameState.winner) {
        text = `�� Vencedor: Jogador ${gameState.winner === 'p1' ? 'Azul' : 'Vermelho'}! 🏆`;
    }
    gameInfoDiv.textContent = text;
}

function renderGame() {
    drawBoard();
    drawBarriers();
    drawPlayers();
    updateGameInfo();
}

// --- Manipuladores de Eventos ---

canvas.addEventListener('click', (event) => {
    if (gameState.winner) return;

    const rect = canvas.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;

    const clickedCol = Math.floor(x / CELL_SIZE);
    const clickedRow = Math.floor(y / CELL_SIZE);

    if (gameMode === 'move') {
        movePlayer(clickedCol, clickedRow);
    } else { // barrier mode
        // Para a barreira, (r,c) é a posição do "canto" superior-esquerdo da barreira de 2x1.
        // Isso significa que se você clicar na célula (3,3) e for barreira horizontal,
        // ela cobrirá entre (3,3)-(4,3) e (3,4)-(4,4).
        // Se for barreira vertical, cobrirá entre (3,3)-(3,4) e (4,3)-(4,4).
        // A lógica abaixo tenta ser intuitiva para o clique.

        let barrierR = clickedRow;
        let barrierC = clickedCol;

        // Se a barreira é horizontal e estamos muito perto da borda inferior da célula,
        // ou se a barreira é vertical e estamos muito perto da borda direita da célula,
        // isso pode significar que o jogador quer colocar a barreira na *divisão* da célula.

        // Uma simplificação para o MVP: apenas coloca a barreira no canto da célula clicada.
        // Para uma UX mais refinada, você pode calcular se o clique foi mais perto
        // de uma linha horizontal ou vertical para inferir 'r' e 'c' mais precisamente.
        // Por exemplo, se o clique estiver na metade inferior de uma célula,
        // e a barreira for horizontal, significa que a barreira deveria começar na linha `clickedRow`.
        // Mas se o clique estiver na metade superior, a barreira deveria começar na linha `clickedRow - 1`.

        // Para simplificar, vamos assumir que o clique na célula (r, c) tenta colocar
        // a barreira na "quina" (r, c). A validação `isValidBarrierPlacement` já cuida dos limites (0-7).
        placeBarrier(barrierR, barrierC, barrierOrientation);
    }
    renderGame();
});

modeToggleBtn.addEventListener('click', () => {
    if (gameMode === 'move') {
        gameMode = 'barrier';
        modeToggleBtn.textContent = 'Modo: Barreira';
        orientationToggleBtn.style.display = 'inline-block'; // Mostra botão de orientação
    } else {
        gameMode = 'move';
        modeToggleBtn.textContent = 'Modo: Mover';
        orientationToggleBtn.style.display = 'none'; // Esconde botão de orientação
    }
});

orientationToggleBtn.addEventListener('click', () => {
    if (barrierOrientation === 'horizontal') {
        barrierOrientation = 'vertical';
        orientationToggleBtn.textContent = 'Orientação: Vertical';
    } else {
        barrierOrientation = 'horizontal';
        orientationToggleBtn.textContent = 'Orientação: Horizontal';
    }
});

resetBtn.addEventListener('click', initGame);

// --- Início do Jogo ---
initGame();