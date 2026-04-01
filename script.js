// script.js - Логика игры "Лабиринт" (С ПЛАВНОЙ АНИМАЦИЕЙ ДВИЖЕНИЯ)

// ------------------- ГЛОБАЛЬНЫЕ ПЕРЕМЕННЫЕ -------------------
const canvas = document.getElementById('mazeCanvas');
const ctx = canvas.getContext('2d');

// Размеры лабиринта
const MAZE_SIZE = 20; // 20x20 клеток
const CELL_SIZE = canvas.width / MAZE_SIZE; // 30px

// Игровые переменные
let maze = [];
let playerPos = { x: 1, y: 1 };
let playerTargetPos = { x: 1, y: 1 }; // Целевая позиция для анимации
let playerCurrentPos = { x: 1, y: 1 }; // Текущая позиция для анимации
let exitPos = { x: 18, y: 18 };
let steps = 0;
let gameActive = true;
let gameWon = false;
let currentDifficulty = 'easy';
let isMoving = false; // Флаг анимации движения
let animationProgress = 0; // Прогресс анимации (0-1)
let animationSpeed = 0.15; // Скорость анимации (чем меньше, тем плавнее)

// Переменные для монет
let coins = [];
let coinsCollected = 0;
let totalCoins = 0;

// Таймер
let timerSeconds = 0;
let timerInterval = null;
let isTimerRunning = false;

// Изображения
let playerImg = null;
let coinImg = null;
let doorImg = null;
let wallImg = null;
let floorImg = null;
let imagesLoaded = false;

// Элементы DOM
const stepCounterElement = document.getElementById('stepCounter');
const timerDisplayElement = document.getElementById('timerDisplay');
const coinCounterElement = document.getElementById('coinCounter');
const easyBtn = document.getElementById('easyBtn');
const mediumBtn = document.getElementById('mediumBtn');
const hardBtn = document.getElementById('hardBtn');
const resetBtn = document.getElementById('resetBtn');
const recordsBody = document.getElementById('recordsBody');

// Анимационный фрейм
let animationFrameId = null;

// ------------------- ЗАГРУЗКА ИЗОБРАЖЕНИЙ -------------------

/**
 * Загрузка изображения
 */
function loadImage(src, name) {
    return new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => {
            console.log(`✅ Загружено: ${name}`);
            resolve(img);
        };
        img.onerror = () => {
            console.error(`❌ Ошибка загрузки: ${name} (${src})`);
            // Создаём заглушку
            const canvas = document.createElement('canvas');
            canvas.width = CELL_SIZE;
            canvas.height = CELL_SIZE;
            const ctx = canvas.getContext('2d');
            ctx.fillStyle = '#ff0000';
            ctx.fillRect(0, 0, CELL_SIZE, CELL_SIZE);
            ctx.fillStyle = '#ffffff';
            ctx.font = '20px Arial';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('?', CELL_SIZE/2, CELL_SIZE/2);
            const fallbackImg = new Image();
            fallbackImg.src = canvas.toDataURL();
            resolve(fallbackImg);
        };
        img.src = src;
    });
}

/**
 * Создание текстуры для стены
 */
function createWallTexture() {
    return new Promise((resolve) => {
        const canvas = document.createElement('canvas');
        canvas.width = CELL_SIZE;
        canvas.height = CELL_SIZE;
        const ctx = canvas.getContext('2d');
        
        ctx.fillStyle = '#2d2d3a';
        ctx.fillRect(0, 0, CELL_SIZE, CELL_SIZE);
        
        ctx.fillStyle = '#1a1a2a';
        const brickWidth = CELL_SIZE / 4;
        const brickHeight = CELL_SIZE / 5;
        
        for (let row = 0; row < 5; row++) {
            const offset = (row % 2 === 0) ? 0 : brickWidth / 2;
            for (let col = 0; col < 5; col++) {
                ctx.fillRect(
                    offset + col * brickWidth, 
                    row * brickHeight, 
                    brickWidth - 2, 
                    brickHeight - 2
                );
            }
        }
        
        const img = new Image();
        img.src = canvas.toDataURL();
        resolve(img);
    });
}

/**
 * Создание текстуры для пола
 */
function createFloorTexture() {
    return new Promise((resolve) => {
        const canvas = document.createElement('canvas');
        canvas.width = CELL_SIZE;
        canvas.height = CELL_SIZE;
        const ctx = canvas.getContext('2d');
        
        ctx.fillStyle = '#3a3a4e';
        ctx.fillRect(0, 0, CELL_SIZE, CELL_SIZE);
        
        ctx.strokeStyle = '#2a2a3a';
        ctx.lineWidth = 1;
        
        for (let i = 0; i <= 3; i++) {
            ctx.beginPath();
            ctx.moveTo(0, i * CELL_SIZE / 3);
            ctx.lineTo(CELL_SIZE, i * CELL_SIZE / 3);
            ctx.stroke();
            
            ctx.beginPath();
            ctx.moveTo(i * CELL_SIZE / 3, 0);
            ctx.lineTo(i * CELL_SIZE / 3, CELL_SIZE);
            ctx.stroke();
        }
        
        const img = new Image();
        img.src = canvas.toDataURL();
        resolve(img);
    });
}

/**
 * Загрузка всех изображений
 */
async function loadAllImages() {
    try {
        playerImg = await loadImage('images/player.png', 'Игрок');
        coinImg = await loadImage('images/coin.png', 'Монета');
        doorImg = await loadImage('images/door.png', 'Дверь');
        wallImg = await createWallTexture();
        floorImg = await createFloorTexture();
        
        imagesLoaded = true;
        console.log('✅ Все изображения загружены!');
        initGame();
    } catch (error) {
        console.error('Ошибка при загрузке изображений:', error);
        imagesLoaded = true;
        initGame();
    }
}

// ------------------- ГЕНЕРАЦИЯ ЛАБИРИНТА -------------------

/**
 * Генерация лабиринта
 */
function generateMaze(size) {
    const maze = Array(size).fill().map(() => Array(size).fill(1));
    const startX = 1;
    const startY = 1;
    maze[startY][startX] = 0;
    
    const stack = [{ x: startX, y: startY }];
    
    while (stack.length > 0) {
        const current = stack[stack.length - 1];
        const { x, y } = current;
        
        const neighbors = [];
        
        if (y - 2 > 0 && maze[y - 2][x] === 1) neighbors.push({ x, y: y - 2, wallX: x, wallY: y - 1 });
        if (y + 2 < size - 1 && maze[y + 2][x] === 1) neighbors.push({ x, y: y + 2, wallX: x, wallY: y + 1 });
        if (x - 2 > 0 && maze[y][x - 2] === 1) neighbors.push({ x: x - 2, y, wallX: x - 1, wallY: y });
        if (x + 2 < size - 1 && maze[y][x + 2] === 1) neighbors.push({ x: x + 2, y, wallX: x + 1, wallY: y });
        
        if (neighbors.length > 0) {
            const randomNeighbor = neighbors[Math.floor(Math.random() * neighbors.length)];
            maze[randomNeighbor.wallY][randomNeighbor.wallX] = 0;
            maze[randomNeighbor.y][randomNeighbor.x] = 0;
            stack.push({ x: randomNeighbor.x, y: randomNeighbor.y });
        } else {
            stack.pop();
        }
    }
    
    return maze;
}

/**
 * Гарантирует доступность выхода
 */
function ensureExitAccessible(maze, exitPos) {
    const { x, y } = exitPos;
    
    if (maze[y][x] === 0 || maze[y][x] === 2) {
        return maze;
    }
    
    maze[y][x] = 0;
    
    const directions = [
        { dx: 0, dy: -1 }, { dx: 0, dy: 1 },
        { dx: -1, dy: 0 }, { dx: 1, dy: 0 }
    ];
    
    for (const dir of directions) {
        const newX = x + dir.dx;
        const newY = y + dir.dy;
        
        if (newX >= 0 && newX < MAZE_SIZE && newY >= 0 && newY < MAZE_SIZE) {
            if (maze[newY][newX] === 0 || maze[newY][newX] === 2) {
                return maze;
            }
            if (maze[newY][newX] === 1) {
                maze[newY][newX] = 0;
                return maze;
            }
        }
    }
    
    return maze;
}

/**
 * Генерация монет
 */
function generateCoins(maze, difficulty) {
    const coinsArray = [];
    let coinsCount = 0;
    
    switch(difficulty) {
        case 'easy': coinsCount = 5; break;
        case 'medium': coinsCount = 10; break;
        case 'hard': coinsCount = 15; break;
        default: coinsCount = 5;
    }
    
    const freeCells = [];
    for (let y = 0; y < MAZE_SIZE; y++) {
        for (let x = 0; x < MAZE_SIZE; x++) {
            if (maze[y][x] === 0 && !(x === playerPos.x && y === playerPos.y) && 
                !(x === exitPos.x && y === exitPos.y)) {
                freeCells.push({ x, y });
            }
        }
    }
    
    for (let i = freeCells.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [freeCells[i], freeCells[j]] = [freeCells[j], freeCells[i]];
    }
    
    for (let i = 0; i < Math.min(coinsCount, freeCells.length); i++) {
        const cell = freeCells[i];
        coinsArray.push({ x: cell.x, y: cell.y });
        maze[cell.y][cell.x] = 3;
    }
    
    return coinsArray;
}

// ------------------- АНИМАЦИЯ ДВИЖЕНИЯ -------------------

/**
 * Запуск анимации движения игрока
 * @param {number} targetX - Целевая координата X
 * @param {number} targetY - Целевая координата Y
 */
function startAnimation(targetX, targetY) {
    if (isMoving) return;
    
    playerTargetPos = { x: targetX, y: targetY };
    isMoving = true;
    animationProgress = 0;
    
    // Запускаем анимационный цикл
    if (animationFrameId) {
        cancelAnimationFrame(animationFrameId);
    }
    animate();
}

/**
 * Анимационный цикл
 */
function animate() {
    if (!isMoving) {
        animationFrameId = null;
        return;
    }
    
    // Увеличиваем прогресс анимации
    animationProgress += animationSpeed;
    
    if (animationProgress >= 1) {
        // Анимация завершена
        animationProgress = 1;
        playerCurrentPos.x = playerTargetPos.x;
        playerCurrentPos.y = playerTargetPos.y;
        isMoving = false;
        
        // Обновляем фактическую позицию игрока
        playerPos.x = playerTargetPos.x;
        playerPos.y = playerTargetPos.y;
        
        // Перерисовываем финальный кадр
        drawMaze();
        
        // Проверяем сбор монеты
        collectCoin(playerPos.x, playerPos.y);
        
        // Проверяем победу
        checkWin();
        
        animationFrameId = null;
        return;
    }
    
    // Интерполяция позиции
    playerCurrentPos.x = playerPos.x + (playerTargetPos.x - playerPos.x) * animationProgress;
    playerCurrentPos.y = playerPos.y + (playerTargetPos.y - playerPos.y) * animationProgress;
    
    // Перерисовываем сцену
    drawMaze();
    
    // Продолжаем анимацию
    animationFrameId = requestAnimationFrame(animate);
}

/**
 * Отрисовка лабиринта с плавной анимацией игрока
 */
function drawMaze() {
    // Отрисовка всех клеток
    for (let y = 0; y < MAZE_SIZE; y++) {
        for (let x = 0; x < MAZE_SIZE; x++) {
            const cell = maze[y][x];
            const drawX = x * CELL_SIZE;
            const drawY = y * CELL_SIZE;
            
            // Рисуем пол
            if (floorImg) {
                ctx.drawImage(floorImg, drawX, drawY, CELL_SIZE, CELL_SIZE);
            } else {
                ctx.fillStyle = '#3a3a4e';
                ctx.fillRect(drawX, drawY, CELL_SIZE, CELL_SIZE);
            }
            
            // Рисуем содержимое клетки
            if (cell === 1) {
                // Стена
                if (wallImg) {
                    ctx.drawImage(wallImg, drawX, drawY, CELL_SIZE, CELL_SIZE);
                } else {
                    ctx.fillStyle = '#2d2d3a';
                    ctx.fillRect(drawX, drawY, CELL_SIZE, CELL_SIZE);
                }
            } else if (cell === 2) {
                // Выход (дверь)
                if (doorImg) {
                    ctx.drawImage(doorImg, drawX, drawY, CELL_SIZE, CELL_SIZE);
                } else {
                    ctx.fillStyle = '#4c9aff';
                    ctx.fillRect(drawX, drawY, CELL_SIZE, CELL_SIZE);
                    ctx.fillStyle = 'white';
                    ctx.font = `${CELL_SIZE * 0.6}px Arial`;
                    ctx.textAlign = 'center';
                    ctx.textBaseline = 'middle';
                    ctx.fillText('🚪', drawX + CELL_SIZE / 2, drawY + CELL_SIZE / 2);
                }
            } else if (cell === 3) {
                // Монета
                if (coinImg) {
                    ctx.drawImage(coinImg, drawX, drawY, CELL_SIZE, CELL_SIZE);
                } else {
                    ctx.fillStyle = '#f5b042';
                    ctx.fillRect(drawX, drawY, CELL_SIZE, CELL_SIZE);
                }
            }
        }
    }
    
    // Рисуем игрока с плавной интерполяцией позиции
    const playerDrawX = playerCurrentPos.x * CELL_SIZE;
    const playerDrawY = playerCurrentPos.y * CELL_SIZE;
    
    if (playerImg) {
        // Добавляем эффект свечения во время движения
        if (isMoving) {
            ctx.save();
            ctx.shadowBlur = 15;
            ctx.shadowColor = '#c77dff';
            ctx.drawImage(playerImg, playerDrawX, playerDrawY, CELL_SIZE, CELL_SIZE);
            ctx.restore();
        } else {
            ctx.drawImage(playerImg, playerDrawX, playerDrawY, CELL_SIZE, CELL_SIZE);
        }
    } else {
        // Запасной вариант
        ctx.fillStyle = '#9b59b6';
        ctx.fillRect(playerDrawX + 2, playerDrawY + 2, CELL_SIZE - 4, CELL_SIZE - 4);
        
        if (isMoving) {
            ctx.fillStyle = '#c77dff';
            ctx.fillRect(playerDrawX + 2, playerDrawY + 2, CELL_SIZE - 4, CELL_SIZE - 4);
        }
    }
    
    // Добавляем эффект "следа" при движении (опционально)
    if (isMoving && animationProgress < 0.8) {
        ctx.save();
        ctx.globalAlpha = 0.3 - animationProgress * 0.3;
        ctx.fillStyle = '#c77dff';
        ctx.fillRect(playerDrawX, playerDrawY, CELL_SIZE, CELL_SIZE);
        ctx.restore();
    }
}

/**
 * Сбор монеты с эффектом
 */
function collectCoin(x, y) {
    if (maze[y][x] === 3) {
        maze[y][x] = 0;
        coinsCollected++;
        updateCoinCounter();
        
        // Визуальный эффект сбора монеты
        showCoinCollectEffect(x, y);
        
        const coinIndex = coins.findIndex(coin => coin.x === x && coin.y === y);
        if (coinIndex !== -1) {
            coins.splice(coinIndex, 1);
        }
        
        return true;
    }
    return false;
}

/**
 * Эффект сбора монеты
 */
function showCoinCollectEffect(x, y) {
    const drawX = x * CELL_SIZE;
    const drawY = y * CELL_SIZE;
    
    // Создаём временный эффект
    let opacity = 1;
    let size = 0.5;
    
    function animateEffect() {
        opacity -= 0.05;
        size += 0.05;
        
        if (opacity <= 0) return;
        
        // Сохраняем текущее состояние canvas
        ctx.save();
        ctx.globalAlpha = opacity;
        ctx.fillStyle = '#ffd966';
        ctx.beginPath();
        ctx.arc(drawX + CELL_SIZE / 2, drawY + CELL_SIZE / 2, CELL_SIZE * size * 0.3, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        
        requestAnimationFrame(animateEffect);
    }
    
    requestAnimationFrame(animateEffect);
}

// ------------------- ИГРОВАЯ ЛОГИКА -------------------

/**
 * Инициализация игры
 */
function initGame() {
    if (!imagesLoaded) return;
    
    steps = 0;
    coinsCollected = 0;
    gameActive = true;
    gameWon = false;
    isMoving = false;
    
    playerPos = { x: 1, y: 1 };
    playerTargetPos = { x: 1, y: 1 };
    playerCurrentPos = { x: 1, y: 1 };
    
    updateStepCounter();
    updateCoinCounter();
    
    maze = generateMaze(MAZE_SIZE);
    maze = ensureExitAccessible(maze, exitPos);
    maze[exitPos.y][exitPos.x] = 2;
    
    coins = generateCoins(maze, currentDifficulty);
    totalCoins = coins.length;
    
    updateCoinCounter();
    
    stopTimer();
    timerSeconds = 0;
    updateTimerDisplay();
    
    drawMaze();
    startTimer();
}

/**
 * Движение игрока с анимацией
 */
function movePlayer(dx, dy) {
    if (!gameActive || gameWon || isMoving) return;
    
    const newX = playerPos.x + dx;
    const newY = playerPos.y + dy;
    
    // Проверка границ и стен
    if (newX < 0 || newX >= MAZE_SIZE || newY < 0 || newY >= MAZE_SIZE) return;
    if (maze[newY][newX] === 1) return;
    
    // Увеличиваем счётчик шагов
    steps++;
    updateStepCounter();
    
    // Запускаем анимацию движения
    startAnimation(newX, newY);
}

/**
 * Проверка победы
 */
function checkWin() {
    if (gameWon) return;
    
    const allCoinsCollected = (coinsCollected === totalCoins);
    const isOnExit = (playerPos.x === exitPos.x && playerPos.y === exitPos.y);
    
    if (allCoinsCollected && isOnExit && !isMoving) {
        gameActive = false;
        gameWon = true;
        stopTimer();
        saveRecord();
        
        // Показываем эффект победы
        showWinEffect();
        
        setTimeout(() => {
            alert(`🎉 ПОБЕДА! 🎉\nШагов: ${steps}\nВремя: ${timerDisplayElement.textContent}\nМонеты: ${coinsCollected}/${totalCoins}\n\nРекорд сохранён!`);
        }, 100);
        
        return true;
    }
    
    if (isOnExit && !allCoinsCollected && !isMoving) {
        setTimeout(() => {
            alert(`⚠️ Соберите все монеты (${coinsCollected}/${totalCoins}) перед выходом! ⚠️`);
        }, 50);
        return false;
    }
    
    return false;
}

/**
 * Эффект победы
 */
function showWinEffect() {
    let particles = [];
    const centerX = canvas.width / 2;
    const centerY = canvas.height / 2;
    
    // Создаём частицы
    for (let i = 0; i < 50; i++) {
        particles.push({
            x: centerX,
            y: centerY,
            vx: (Math.random() - 0.5) * 10,
            vy: (Math.random() - 0.5) * 10,
            life: 1,
            color: `hsl(${Math.random() * 360}, 100%, 50%)`
        });
    }
    
    function animateWinEffect() {
        let allDead = true;
        
        ctx.fillStyle = 'rgba(0, 0, 0, 0.1)';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        
        for (let i = 0; i < particles.length; i++) {
            const p = particles[i];
            if (p.life > 0) {
                allDead = false;
                p.x += p.vx;
                p.y += p.vy;
                p.life -= 0.02;
                
                ctx.fillStyle = p.color;
                ctx.beginPath();
                ctx.arc(p.x, p.y, 5 * p.life, 0, Math.PI * 2);
                ctx.fill();
            }
        }
        
        if (!allDead) {
            requestAnimationFrame(animateWinEffect);
        } else {
            drawMaze();
        }
    }
    
    animateWinEffect();
}

// ------------------- ВСПОМОГАТЕЛЬНЫЕ ФУНКЦИИ -------------------

function updateStepCounter() {
    stepCounterElement.textContent = steps;
}

function updateCoinCounter() {
    coinCounterElement.textContent = `${coinsCollected}/${totalCoins}`;
}

function updateTimerDisplay() {
    const minutes = Math.floor(timerSeconds / 60);
    const seconds = timerSeconds % 60;
    timerDisplayElement.textContent = `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
}

function startTimer() {
    if (timerInterval) clearInterval(timerInterval);
    isTimerRunning = true;
    timerInterval = setInterval(() => {
        if (gameActive && isTimerRunning && !gameWon && !isMoving) {
            timerSeconds++;
            updateTimerDisplay();
        }
    }, 1000);
}

function stopTimer() {
    if (timerInterval) {
        clearInterval(timerInterval);
        timerInterval = null;
    }
    isTimerRunning = false;
}

function restartGame() {
    if (isMoving) return;
    initGame();
}

function saveRecord() {
    const now = new Date();
    const dateStr = `${now.getDate().toString().padStart(2, '0')}.${(now.getMonth() + 1).toString().padStart(2, '0')}.${now.getFullYear()}`;
    
    let difficultyName = '';
    switch(currentDifficulty) {
        case 'easy': difficultyName = 'Лёгкий'; break;
        case 'medium': difficultyName = 'Средний'; break;
        case 'hard': difficultyName = 'Сложный'; break;
    }
    
    const newRecord = {
        difficulty: difficultyName,
        steps: steps,
        time: timerDisplayElement.textContent,
        coins: `${coinsCollected}/${totalCoins}`,
        date: dateStr
    };
    
    let records = [];
    const storedRecords = localStorage.getItem('mazeRecords');
    if (storedRecords) records = JSON.parse(storedRecords);
    
    records.unshift(newRecord);
    if (records.length > 10) records = records.slice(0, 10);
    
    localStorage.setItem('mazeRecords', JSON.stringify(records));
    displayRecords();
}

function displayRecords() {
    const records = localStorage.getItem('mazeRecords');
    if (!records) {
        recordsBody.innerHTML = '<tr class="empty-row"><td colspan="5">✨ Пока нет рекордов. Пройдите лабиринт! ✨</td></tr>';
        return;
    }
    
    const recordsArray = JSON.parse(records);
    if (recordsArray.length === 0) {
        recordsBody.innerHTML = '<tr class="empty-row"><td colspan="5">✨ Пока нет рекордов. Пройдите лабиринт! ✨</td></tr>';
        return;
    }
    
    let html = '';
    recordsArray.forEach(record => {
        html += `<tr><td>${record.difficulty}</td><td>${record.steps}</td><td>${record.time}</td><td>${record.coins}</td><td>${record.date}</td></tr>`;
    });
    recordsBody.innerHTML = html;
}

function setDifficulty(difficulty) {
    if (isMoving) return;
    currentDifficulty = difficulty;
    [easyBtn, mediumBtn, hardBtn].forEach(btn => btn.classList.remove('active'));
    switch(difficulty) {
        case 'easy': easyBtn.classList.add('active'); break;
        case 'medium': mediumBtn.classList.add('active'); break;
        case 'hard': hardBtn.classList.add('active'); break;
    }
    restartGame();
}

function handleKeyPress(e) {
    if (isMoving) return; // Блокируем ввод во время анимации
    
    const key = e.key;
    switch(key) {
        case 'ArrowUp': case 'w': case 'W': movePlayer(0, -1); break;
        case 'ArrowDown': case 's': case 'S': movePlayer(0, 1); break;
        case 'ArrowLeft': case 'a': case 'A': movePlayer(-1, 0); break;
        case 'ArrowRight': case 'd': case 'D': movePlayer(1, 0); break;
        default: return;
    }
    e.preventDefault();
}

// ------------------- ИНИЦИАЛИЗАЦИЯ -------------------

easyBtn.addEventListener('click', () => setDifficulty('easy'));
mediumBtn.addEventListener('click', () => setDifficulty('medium'));
hardBtn.addEventListener('click', () => setDifficulty('hard'));
resetBtn.addEventListener('click', () => restartGame());
document.addEventListener('keydown', handleKeyPress);

displayRecords();
loadAllImages();