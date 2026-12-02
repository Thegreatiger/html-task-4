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


function pos(cell) {
    return { row: Number(cell.dataset.row), col: Number(cell.dataset.col) };
}


// Движение шашки (ход)
function movePiece(piece, newPosition) {
    const from = piece.getBoundingClientRect();
    const to   = newPosition.getBoundingClientRect();

    const dx = (to.left + to.width  / 2) - (from.left + from.width  / 2);
    const dy = (to.top  + to.height / 2) - (from.top  + from.height / 2);

    piece.style.transform = `translate(${dx}px, ${dy}px)`; // сдвиг

    piece.addEventListener("transitionend", () => {
        newPosition.append(piece);
        piece.style.transform = ""; // сброс
    }, { once: true });
}


// Убийство шашки
function capturePiece(piece) {
    piece.addEventListener("animationend", () => piece.remove(), { once: true }); // отложенное удаление
    piece.classList.add("captured"); // запуск анимации
}


// Возвращает массив из пар возможных прыжко и съеденных впоследствии шашек врага
function getCapturesFrom(cell) {
    const piece = cell.querySelector(".piece");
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

            const midPiece = board.children[midRow * 8 + midCol].querySelector(".piece");
            const target = board.children[toRow * 8 + toCol];

            if (midPiece && midPiece.dataset.color !== color && !target.querySelector(".piece")) {
                captures.push({ to: target, capture: midPiece });
            }
        }
    }
    return captures;
}


// Возвращает массив из пар возможных ходов без взятий
function getSimpleMovesFrom(cell) {
    const piece = cell.querySelector(".piece");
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
        if (!target.querySelector(".piece")) {
            moves.push({ to: target, capture: null });
        }
    }
    return moves;
}


// Булеан, если есть взятие, то обязан
function playerHasAnyCapture(color) {
    for (const piece of board.querySelectorAll(`.piece.${color}`)) {
        if (getCapturesFrom(piece.parentElement).length > 0) return true;
    }
    return false;
}


// Булеан, если есть вообще ход
function playerHasAnyMove(color) {
    for (const piece of board.querySelectorAll(`.piece.${color}`)) {
        const cell = piece.parentElement;
        if (getCapturesFrom(cell).length > 0) return true;
        if (getSimpleMovesFrom(cell).length > 0) return true;
    }
    return false;
}


board.addEventListener("click", (event) => {
    const cell = event.target.closest(".cell");
    if (!cell) {
        return;
    }

    const piece = cell.querySelector(".piece");

    // 1. Пустая клетка - снимаем выбор, если был, проверка на ход
    if (!piece) {
        if (selectedCell) {  // Попытка хода шашки, не дамки
            selectedCell.classList.remove("highlight");
            const from = pos(selectedCell);
            const to = pos(cell);
            const dr = to.row - from.row;
            const dc = to.col - from.col;
            console.log(dr, dc);
            if (Math.abs(dc) === 1 && ((dr === -1 && currentPlayer === "white") ||
                                       (dr === 1 && currentPlayer === "black"))) {
                // Ткнули по одной из пустых слева(справа) наискосок - ход
                // Проверка, что нельзя никого съесть
                if (!playerHasAnyCapture(currentPlayer)) {
                    movePiece(selectedCell.querySelector(".piece"), cell);
                    currentPlayer = currentPlayer === "white" ? "black" : "white";
                }
                // TODO Существует взятие (объявление)
            }
            if (Math.abs(dr) === 2 && Math.abs(dc) === 2) { // Ткнули по одной из четырех через одну
                const midRow = (from.row + to.row) / 2;
                const midCol = (from.col + to.col) / 2;
                const midCell = board.children[midRow * 8 + midCol];
                const midPiece = midCell.querySelector(".piece");

                if (midPiece && midPiece.dataset.color !== currentPlayer) { // была шашка и была вражеская
                    movePiece(selectedCell.querySelector(".piece"), cell); // ход
                    capturePiece(midPiece); // поедание
                    // проверка, что нельзя никого съесть -> смена хода
                    if (!playerHasAnyCapture(currentPlayer)) {
                        currentPlayer = currentPlayer === "white" ? "black" : "white";
                    }
                }
            }
            // ход не удался
        }
        selectedCell = null;
        return;
    }

    // 2. Повторный клик по той же шашке - снимаем выбор
    if (cell === selectedCell) {
        cell.classList.remove("highlight");
        selectedCell = null;
        return;
    }

    // 3. Чужая шашка снимаем выбор, если бы, но не красим
    if (piece.dataset.color !== currentPlayer) {
        if (selectedCell) selectedCell.classList.remove("highlight");
        selectedCell = null;
        return;
    }

    // 4. Своя другая шашка - переключаем выбор
    if (selectedCell) {
        selectedCell.classList.remove("highlight");
    }
    cell.classList.add("highlight");
    selectedCell = cell;

    if (!playerHasAnyMove(currentPlayer)) {
        // TODO конец игры
        declareVictory(justMovedColor);
    }
});
