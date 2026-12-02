const board = document.getElementById("board");

function createPiece(color) {
    const piece = document.createElement("span");
    piece.className = "piece " + color;
    piece.dataset.color = color;
    return piece;
}

for (let row = 0; row < 8; row++) {
    for (let col = 0; col < 8; col++) {
        const cell = document.createElement("button");
        const dark = (row + col) % 2 === 1;
        cell.className = dark ? "cell dark" : "cell";
        cell.dataset.row = row;
        cell.dataset.col = col;
        cell.setAttribute("aria-label", "Клетка " + "abcdefgh"[col] + (8 - row));
        if (dark && (row < 3 || row > 4)) {
            cell.append(createPiece(row < 3 ? "black" : "white"));
        }
        board.append(cell);
    }
}

let selectedCell = null;
let currentPlayer = "white";
let isAnimating = false;
let chainCaptureInProgress = false;


// Возвращает шашку, которая пока в игре
function getPiece(cell) {
    return cell.querySelector(".piece:not([data-captured])");
}


// Возвращает координаты клетки
function pos(cell) {
    return { row: Number(cell.dataset.row), col: Number(cell.dataset.col) };
}


// Движение шашки (ход)
function movePiece(piece, newPosition, onComplete) {
    const from = piece.getBoundingClientRect();
    const to   = newPosition.getBoundingClientRect();

    const dx = (to.left + to.width  / 2) - (from.left + from.width  / 2);
    const dy = (to.top  + to.height / 2) - (from.top  + from.height / 2);

    isAnimating = true;
    piece.style.transform = `translate(${dx}px, ${dy}px)`; // сдвиг

    piece.addEventListener("transitionend", () => {
        newPosition.append(piece);
        piece.style.transform = ""; // сброс
        isAnimating = false;
        if (onComplete) onComplete();
    }, { once: true });
}


// Убийство шашки
function capturePiece(piece) {
    piece.dataset.captured = "true";
    piece.addEventListener("animationend", () => piece.remove(), { once: true }); // отложенное удаление
    piece.classList.add("captured"); // запуск анимации
}


// Возвращает массив из пар возможных прыжко и съеденных впоследствии шашек врага
function getCapturesFrom(cell) {
    const piece = getPiece(cell);
    const captures = [];
    if (!piece) return captures;

    const color = piece.dataset.color;
    const { row, col } = pos(cell);

    for (const dr of [-1, 1]) {
        for (const dc of [-1, 1]) {
            const midRow = row + dr;
            const midCol = col + dc;
            const toRow = row + 2 * dr
            const toCol = col + 2 * dc;
            if (toRow < 0 || toRow > 7 || toCol < 0 || toCol > 7) continue; // вне доски взм взятие

            const midPiece = getPiece(board.children[midRow * 8 + midCol]);
            const target = board.children[toRow * 8 + toCol];

            if (midPiece && midPiece.dataset.color !== color && !getPiece(target)) {
                captures.push({ to: target, capture: midPiece });
            }
        }
    }
    return captures;
}


// Возвращает массив из пар возможных ходов без взятий
function getSimpleMovesFrom(cell) {
    const piece = getPiece(cell);
    const moves = [];
    if (!piece) return moves;

    const color = piece.dataset.color;
    const { row, col } = pos(cell);
    const forward = color === "white" ? -1 : 1;

    for (const dc of [-1, 1]) {
        const r = row + forward
        const c = col + dc;
        if (r < 0 || r > 7 || c < 0 || c > 7) continue;

        const target = board.children[r * 8 + c];
        if (!getPiece(target)) {
            moves.push({ to: target, capture: null });
        }
    }
    return moves;
}


// Булеан, если есть взятие, то обязан
function playerHasAnyCapture(color) {
    for (const piece of board.querySelectorAll(`.piece.${color}:not([data-captured])`)) {
        if (getCapturesFrom(piece.parentElement).length > 0) return true;
    }
    return false;
}


// Булеан, если есть вообще ход
function playerHasAnyMove(color) {
    for (const piece of board.querySelectorAll(`.piece.${color}:not([data-captured])`)) {
        const cell = piece.parentElement;
        if (getCapturesFrom(cell).length > 0) return true;
        if (getSimpleMovesFrom(cell).length > 0) return true;
    }
    return false;
}


// Объявление победы
function declareVictory(color) {
    if (document.querySelector(".victory")) return;

    const msg = document.createElement("div");
    msg.className = "victory";
    msg.textContent = (color === "white" ? "Белые" : "Чёрные") + " победили!";
    document.querySelector("main").append(msg);
}


// Проверка конца
function checkGameEnd() {
    if (!playerHasAnyMove(currentPlayer)) {
        declareVictory(currentPlayer === "white" ? "black" : "white");
    }
}


board.addEventListener("click", (event) => {
    if (isAnimating) return;

    const cell = event.target.closest(".cell");
    if (!cell) {
        return;
    }

    const piece = getPiece(cell);

    // Пустая клетка - снимаем выбор, если был, проверка на ход
    if (!piece) {
        if (!selectedCell) return;

        const fromCell = selectedCell;
        const from = pos(fromCell);
        const to = pos(cell);
        const dr = to.row - from.row;
        const dc = to.col - from.col;

        // Ткнули по одной из пустых слева(справа) наискосок - ход
        // Проверка, что нельзя никого съесть
        if (Math.abs(dc) === 1 && ((dr === -1 && currentPlayer === "white") ||
                                   (dr === 1 && currentPlayer === "black"))) {
            if (!chainCaptureInProgress && !playerHasAnyCapture(currentPlayer)) {
                fromCell.classList.remove("highlight");
                selectedCell = null;
                movePiece(getPiece(fromCell), cell, () => {
                    currentPlayer = currentPlayer === "white" ? "black" : "white";
                    checkGameEnd();
                });
                return;
            }
        }

        // Ткнули по одной из четырех через одну
        if (Math.abs(dr) === 2 && Math.abs(dc) === 2) {
            const midRow = (from.row + to.row) / 2;
            const midCol = (from.col + to.col) / 2;
            const midCell = board.children[midRow * 8 + midCol];
            const midPiece = getPiece(midCell);

            if (midPiece && midPiece.dataset.color !== currentPlayer) { // была шашка и была вражеская
                fromCell.classList.remove("highlight");
                selectedCell = null;
                capturePiece(midPiece); // поедание
                movePiece(getPiece(fromCell), cell, () => {
                    // проверка, что нельзя никого съесть -> смена хода
                    // иначе цепное взятие
                    if (getCapturesFrom(cell).length > 0) {
                        chainCaptureInProgress = true;
                        cell.classList.add("highlight");
                        selectedCell = cell;
                    } else {
                        chainCaptureInProgress = false;
                        currentPlayer = currentPlayer === "white" ? "black" : "white";
                        checkGameEnd();
                    }
                });
                return;
            }
        }

        // Во время цепного взятия выбор отменить нельзя
        if (!chainCaptureInProgress) {
            fromCell.classList.remove("highlight");
            selectedCell = null;
        }
        return;
    }

    // Повторный клик по той же шашке - снимаем выбор
    if (cell === selectedCell) {
        if (chainCaptureInProgress) return;
        cell.classList.remove("highlight");
        selectedCell = null;
        return;
    }

    // Чужая шашка снимаем выбор, если бы, но не красим
    if (piece.dataset.color !== currentPlayer) {
        if (chainCaptureInProgress) return;
        if (selectedCell) selectedCell.classList.remove("highlight");
        selectedCell = null;
        return;
    }

    // Во время цепного взятия нельзя переключиться на другую шашку
    if (chainCaptureInProgress) return;

    // Своя другая шашка - переключаем выбор
    if (selectedCell) {
        selectedCell.classList.remove("highlight");
    }
    cell.classList.add("highlight");
    selectedCell = cell;
});
