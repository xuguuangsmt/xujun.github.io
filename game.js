// ============================================================
// 经典俄罗斯方块 - 完整游戏逻辑
// 支持键盘方向键 + Gamepad手柄控制
// ============================================================

(function () {
    'use strict';

    // ---- 常量 ----
    const COLS = 10;
    const ROWS = 20;
    const BLOCK_SIZE = 28;
    const NEXT_BLOCK = 18;
    const CANVAS_W = COLS * BLOCK_SIZE;
    const CANVAS_H = ROWS * BLOCK_SIZE;

    // 经典 NES 俄罗斯方块配色
    const COLORS = {
        I: '#00d4ff',
        O: '#ffdd00',
        T: '#b030ff',
        S: '#00ff66',
        Z: '#ff3333',
        J: '#3366ff',
        L: '#ff8800',
    };

    // 方块暗色（边框用）
    const DARK_COLORS = {
        I: '#0099bb',
        O: '#bbaa00',
        T: '#7722bb',
        S: '#00bb44',
        Z: '#bb2222',
        J: '#2244bb',
        L: '#bb6600',
    };

    // 亮色（高光用）
    const LIGHT_COLORS = {
        I: '#66eeff',
        O: '#ffee66',
        T: '#cc77ff',
        S: '#66ff99',
        Z: '#ff7777',
        J: '#6699ff',
        L: '#ffaa44',
    };

    // 7种经典方块形状（使用SRS旋转系统的初始状态）
    const SHAPES = {
        I: [[0,0,0,0],[1,1,1,1],[0,0,0,0],[0,0,0,0]],
        O: [[1,1],[1,1]],
        T: [[0,1,0],[1,1,1],[0,0,0]],
        S: [[0,1,1],[1,1,0],[0,0,0]],
        Z: [[1,1,0],[0,1,1],[0,0,0]],
        J: [[1,0,0],[1,1,1],[0,0,0]],
        L: [[0,0,1],[1,1,1],[0,0,0]],
    };

    const PIECE_NAMES = ['I','O','T','S','Z','J','L'];

    // SRS Wall Kick 数据
    const WALL_KICKS = {
        normal: {
            '0>1': [[ 0,0],[-1,0],[-1, 1],[ 0,-2],[-1,-2]],
            '1>0': [[ 0,0],[ 1,0],[ 1,-1],[ 0, 2],[ 1, 2]],
            '1>2': [[ 0,0],[ 1,0],[ 1,-1],[ 0, 2],[ 1, 2]],
            '2>1': [[ 0,0],[-1,0],[-1, 1],[ 0,-2],[-1,-2]],
            '2>3': [[ 0,0],[ 1,0],[ 1, 1],[ 0,-2],[ 1,-2]],
            '3>2': [[ 0,0],[-1,0],[-1,-1],[ 0, 2],[-1, 2]],
            '3>0': [[ 0,0],[-1,0],[-1,-1],[ 0, 2],[-1, 2]],
            '0>3': [[ 0,0],[ 1,0],[ 1, 1],[ 0,-2],[ 1,-2]],
        },
        I: {
            '0>1': [[ 0,0],[-2,0],[ 1,0],[-2,-1],[ 1, 2]],
            '1>0': [[ 0,0],[ 2,0],[-1,0],[ 2, 1],[-1,-2]],
            '1>2': [[ 0,0],[-1,0],[ 2,0],[-1, 2],[ 2,-1]],
            '2>1': [[ 0,0],[ 1,0],[-2,0],[ 1,-2],[-2, 1]],
            '2>3': [[ 0,0],[ 2,0],[-1,0],[ 2, 1],[-1,-2]],
            '3>2': [[ 0,0],[-2,0],[ 1,0],[-2,-1],[ 1, 2]],
            '3>0': [[ 0,0],[ 1,0],[-2,0],[ 1,-2],[-2, 1]],
            '0>3': [[ 0,0],[-1,0],[ 2,0],[-1, 2],[ 2,-1]],
        }
    };

    // 等级对应的下落速度（毫秒），模拟NES原版
    const LEVEL_SPEEDS = [
        800, 720, 630, 550, 470, 380, 300, 220, 150, 100,
        83,  83,  83,  67,  67,  67,  50,  50,  50,  33
    ];

    // 行消除得分（NES原版）
    const LINE_SCORES = [0, 40, 100, 300, 1200];

    // ---- 音频系统 ----
    class SoundFX {
        constructor() {
            this.ctx = null;
            this.enabled = true;
        }

        init() {
            try {
                this.ctx = new (window.AudioContext || window.webkitAudioContext)();
            } catch(e) {
                this.enabled = false;
            }
        }

        play(type) {
            if (!this.enabled || !this.ctx) return;
            try {
                const osc = this.ctx.createOscillator();
                const gain = this.ctx.createGain();
                osc.connect(gain);
                gain.connect(this.ctx.destination);
                const now = this.ctx.currentTime;

                switch(type) {
                    case 'move':
                        osc.type = 'square';
                        osc.frequency.setValueAtTime(200, now);
                        gain.gain.setValueAtTime(0.08, now);
                        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
                        osc.start(now);
                        osc.stop(now + 0.05);
                        break;
                    case 'rotate':
                        osc.type = 'square';
                        osc.frequency.setValueAtTime(300, now);
                        gain.gain.setValueAtTime(0.08, now);
                        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
                        osc.start(now);
                        osc.stop(now + 0.06);
                        break;
                    case 'drop':
                        osc.type = 'triangle';
                        osc.frequency.setValueAtTime(120, now);
                        osc.frequency.exponentialRampToValueAtTime(40, now + 0.15);
                        gain.gain.setValueAtTime(0.15, now);
                        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
                        osc.start(now);
                        osc.stop(now + 0.15);
                        break;
                    case 'clear':
                        osc.type = 'square';
                        osc.frequency.setValueAtTime(523, now);
                        osc.frequency.setValueAtTime(659, now + 0.08);
                        osc.frequency.setValueAtTime(784, now + 0.16);
                        gain.gain.setValueAtTime(0.12, now);
                        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
                        osc.start(now);
                        osc.stop(now + 0.3);
                        break;
                    case 'tetris':
                        osc.type = 'square';
                        osc.frequency.setValueAtTime(523, now);
                        osc.frequency.setValueAtTime(659, now + 0.06);
                        osc.frequency.setValueAtTime(784, now + 0.12);
                        osc.frequency.setValueAtTime(1047, now + 0.18);
                        gain.gain.setValueAtTime(0.15, now);
                        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.4);
                        osc.start(now);
                        osc.stop(now + 0.4);
                        break;
                    case 'gameover':
                        osc.type = 'sawtooth';
                        osc.frequency.setValueAtTime(440, now);
                        osc.frequency.exponentialRampToValueAtTime(80, now + 0.8);
                        gain.gain.setValueAtTime(0.12, now);
                        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.8);
                        osc.start(now);
                        osc.stop(now + 0.8);
                        break;
                    case 'levelup':
                        osc.type = 'square';
                        osc.frequency.setValueAtTime(440, now);
                        osc.frequency.setValueAtTime(554, now + 0.08);
                        osc.frequency.setValueAtTime(659, now + 0.16);
                        osc.frequency.setValueAtTime(880, now + 0.24);
                        gain.gain.setValueAtTime(0.12, now);
                        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.4);
                        osc.start(now);
                        osc.stop(now + 0.4);
                        break;
                }
            } catch(e) {}
        }
    }

    // ---- 游戏主类 ----
    class Tetris {
        constructor() {
            // Canvas
            this.canvas = document.getElementById('game-canvas');
            this.ctx = this.canvas.getContext('2d');
            this.canvas.width = CANVAS_W;
            this.canvas.height = CANVAS_H;

            this.nextCanvas = document.getElementById('next-canvas');
            this.nextCtx = this.nextCanvas.getContext('2d');
            this.nextCanvas.width = NEXT_BLOCK * 4 + 8;
            this.nextCanvas.height = NEXT_BLOCK * 4 + 8;

            // 音效
            this.sfx = new SoundFX();

            // 游戏状态
            this.board = [];
            this.score = 0;
            this.level = 0;
            this.lines = 0;
            this.state = 'start'; // start, playing, paused, gameover

            // 当前方块
            this.current = null;
            this.next = null;
            this.bag = [];

            // 计时
            this.dropTimer = 0;
            this.lastTime = 0;
            this.lockDelay = 0;
            this.lockDelayMax = 500;
            this.isLocking = false;

            // 消行动画
            this.clearingLines = [];
            this.clearAnimTimer = 0;
            this.clearAnimDuration = 300;

            // DAS (Delayed Auto Shift) - 模拟NES手感
            this.das = {
                left: 0, right: 0, down: 0,
                delay: 170,    // 首次延迟
                repeat: 50,    // 重复间隔
                active: { left: false, right: false, down: false }
            };

            // 输入
            this.keys = {};
            this.gamepadIndex = null;

            // 绑定事件
            this.bindEvents();

            // 开始游戏循环
            requestAnimationFrame((t) => this.gameLoop(t));
        }

        // ---- 初始化棋盘 ----
        initBoard() {
            this.board = [];
            for (let r = 0; r < ROWS; r++) {
                this.board[r] = new Array(COLS).fill(0);
            }
        }

        // ---- 7-bag随机方块生成 ----
        getNextPiece() {
            if (this.bag.length === 0) {
                this.bag = [...PIECE_NAMES];
                // Fisher-Yates洗牌
                for (let i = this.bag.length - 1; i > 0; i--) {
                    const j = Math.floor(Math.random() * (i + 1));
                    [this.bag[i], this.bag[j]] = [this.bag[j], this.bag[i]];
                }
            }
            return this.bag.pop();
        }

        // ---- 创建方块对象 ----
        createPiece(name) {
            const shape = SHAPES[name].map(row => [...row]);
            return {
                name: name,
                shape: shape,
                rotation: 0,
                x: Math.floor((COLS - shape[0].length) / 2),
                y: name === 'I' ? -1 : 0,
            };
        }

        // ---- 旋转矩阵（顺时针） ----
        rotateMatrix(matrix) {
            const N = matrix.length;
            const rotated = [];
            for (let c = 0; c < N; c++) {
                rotated[c] = [];
                for (let r = N - 1; r >= 0; r--) {
                    rotated[c].push(matrix[r][c]);
                }
            }
            return rotated;
        }

        // ---- 碰撞检测 ----
        collides(shape, px, py) {
            for (let r = 0; r < shape.length; r++) {
                for (let c = 0; c < shape[r].length; c++) {
                    if (!shape[r][c]) continue;
                    const nx = px + c;
                    const ny = py + r;
                    if (nx < 0 || nx >= COLS || ny >= ROWS) return true;
                    if (ny >= 0 && this.board[ny][nx]) return true;
                }
            }
            return false;
        }

        // ---- SRS旋转 + Wall Kick ----
        tryRotate(dir) {
            const p = this.current;
            const oldRot = p.rotation;
            const newRot = (oldRot + dir + 4) % 4;
            const newShape = this.rotateMatrix(p.shape);

            const kickKey = `${oldRot}>${newRot}`;
            const kickTable = p.name === 'I' ? WALL_KICKS.I : WALL_KICKS.normal;
            const kicks = kickTable[kickKey] || [[0,0]];

            for (const [kx, ky] of kicks) {
                if (!this.collides(newShape, p.x + kx, p.y - ky)) {
                    p.shape = newShape;
                    p.x += kx;
                    p.y -= ky;
                    p.rotation = newRot;
                    this.sfx.play('rotate');
                    this.resetLockDelay();
                    return true;
                }
            }
            return false;
        }

        // ---- 移动方块 ----
        movePiece(dx, dy) {
            const p = this.current;
            if (!this.collides(p.shape, p.x + dx, p.y + dy)) {
                p.x += dx;
                p.y += dy;
                if (dx !== 0) {
                    this.sfx.play('move');
                    this.resetLockDelay();
                }
                return true;
            }
            return false;
        }

        // ---- 硬降（直接落底） ----
        hardDrop() {
            const p = this.current;
            let dropDist = 0;
            while (!this.collides(p.shape, p.x, p.y + 1)) {
                p.y++;
                dropDist++;
            }
            this.score += dropDist * 2;
            this.sfx.play('drop');
            this.lockPiece();
        }

        // ---- 获取Ghost位置（投影） ----
        getGhostY() {
            const p = this.current;
            let gy = p.y;
            while (!this.collides(p.shape, p.x, gy + 1)) {
                gy++;
            }
            return gy;
        }

        // ---- 锁定方块到棋盘 ----
        lockPiece() {
            const p = this.current;
            for (let r = 0; r < p.shape.length; r++) {
                for (let c = 0; c < p.shape[r].length; c++) {
                    if (!p.shape[r][c]) continue;
                    const ny = p.y + r;
                    const nx = p.x + c;
                    if (ny < 0) {
                        this.gameOver();
                        return;
                    }
                    this.board[ny][nx] = p.name;
                }
            }
            this.checkLines();
            this.spawnPiece();

            // 检测游戏结束（新方块无法放置）
            if (this.collides(this.current.shape, this.current.x, this.current.y)) {
                this.gameOver();
                return;
            }
        }

        // ---- 重置锁定延迟 ----
        resetLockDelay() {
            if (this.isLocking) {
                this.lockDelay = 0;
            }
        }

        // ---- 检测消行 ----
        checkLines() {
            const linesToClear = [];
            for (let r = ROWS - 1; r >= 0; r--) {
                if (this.board[r].every(cell => cell !== 0)) {
                    linesToClear.push(r);
                }
            }

            if (linesToClear.length > 0) {
                this.clearingLines = linesToClear;
                this.clearAnimTimer = 0;

                // 延迟消除（动画）
                setTimeout(() => {
                    this.removeLines(linesToClear);
                    this.clearingLines = [];
                }, this.clearAnimDuration);

                const count = linesToClear.length;
                this.lines += count;
                this.score += LINE_SCORES[Math.min(count, 4)] * (this.level + 1);

                // 升级
                const newLevel = Math.floor(this.lines / 10);
                if (newLevel > this.level) {
                    this.level = newLevel;
                    this.sfx.play('levelup');
                }

                if (count === 4) {
                    this.sfx.play('tetris');
                } else {
                    this.sfx.play('clear');
                }
            }
        }

        // ---- 移除已满的行 ----
        removeLines(lineRows) {
            for (const row of lineRows.sort((a,b) => a - b)) {
                this.board.splice(row, 1);
                this.board.unshift(new Array(COLS).fill(0));
            }
        }

        // ---- 生成新方块 ----
        spawnPiece() {
            this.current = this.next || this.createPiece(this.getNextPiece());
            this.next = this.createPiece(this.getNextPiece());
            this.isLocking = false;
            this.lockDelay = 0;
            this.dropTimer = 0;
        }

        // ---- 开始游戏 ----
        startGame() {
            this.sfx.init();
            this.initBoard();
            this.score = 0;
            this.level = 0;
            this.lines = 0;
            this.bag = [];
            this.clearingLines = [];
            this.current = null;
            this.next = null;
            this.state = 'playing';
            this.dropTimer = 0;
            this.isLocking = false;
            this.lockDelay = 0;

            this.spawnPiece();

            // 检测游戏结束（方块无法放置）
            if (this.collides(this.current.shape, this.current.x, this.current.y)) {
                this.gameOver();
                return;
            }

            document.getElementById('start-screen').classList.add('hidden');
            document.getElementById('gameover-screen').classList.add('hidden');
            document.getElementById('pause-screen').classList.add('hidden');
            this.updateUI();

            // 立即渲染一次，无需等待下一帧
            this.render();
        }

        // ---- 暂停 ----
        togglePause() {
            if (this.state === 'playing') {
                this.state = 'paused';
                document.getElementById('pause-screen').classList.remove('hidden');
            } else if (this.state === 'paused') {
                this.state = 'playing';
                document.getElementById('pause-screen').classList.add('hidden');
            }
        }

        // ---- 游戏结束 ----
        gameOver() {
            this.state = 'gameover';
            this.sfx.play('gameover');
            document.getElementById('final-score').textContent = this.score;
            document.getElementById('gameover-screen').classList.remove('hidden');
        }

        // ---- 更新UI显示 ----
        updateUI() {
            document.getElementById('score-display').textContent = this.score;
            document.getElementById('level-display').textContent = this.level;
            document.getElementById('lines-display').textContent = this.lines;
        }

        // ---- 绘制单个方块 ----
        drawBlock(ctx, x, y, size, name, alpha) {
            alpha = alpha || 1;
            const color = COLORS[name];
            const dark = DARK_COLORS[name];
            const light = LIGHT_COLORS[name];

            ctx.globalAlpha = alpha;

            // 主体
            ctx.fillStyle = color;
            ctx.fillRect(x, y, size, size);

            // 高光（上、左边缘）
            ctx.fillStyle = light;
            ctx.fillRect(x, y, size, 2);
            ctx.fillRect(x, y, 2, size);

            // 阴影（下、右边缘）
            ctx.fillStyle = dark;
            ctx.fillRect(x, y + size - 2, size, 2);
            ctx.fillRect(x + size - 2, y, 2, size);

            // 内部高光点
            ctx.fillStyle = light;
            ctx.globalAlpha = alpha * 0.3;
            ctx.fillRect(x + 4, y + 4, size - 10, size - 10);

            ctx.globalAlpha = 1;
        }

        // ---- 渲染游戏画面 ----
        render() {
            const ctx = this.ctx;

            // 清空画布
            ctx.fillStyle = '#000';
            ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

            // 绘制网格线（微弱）
            ctx.strokeStyle = 'rgba(255,255,255,0.03)';
            ctx.lineWidth = 1;
            for (let c = 1; c < COLS; c++) {
                ctx.beginPath();
                ctx.moveTo(c * BLOCK_SIZE, 0);
                ctx.lineTo(c * BLOCK_SIZE, CANVAS_H);
                ctx.stroke();
            }
            for (let r = 1; r < ROWS; r++) {
                ctx.beginPath();
                ctx.moveTo(0, r * BLOCK_SIZE);
                ctx.lineTo(CANVAS_W, r * BLOCK_SIZE);
                ctx.stroke();
            }

            // 绘制已锁定的方块
            for (let r = 0; r < ROWS; r++) {
                for (let c = 0; c < COLS; c++) {
                    if (this.board[r][c]) {
                        // 消行动画：闪烁效果
                        if (this.clearingLines.includes(r)) {
                            const flash = Math.sin(this.clearAnimTimer / 30 * Math.PI * 4);
                            if (flash > 0) {
                                ctx.fillStyle = '#fff';
                                ctx.fillRect(c * BLOCK_SIZE, r * BLOCK_SIZE, BLOCK_SIZE, BLOCK_SIZE);
                            }
                            continue;
                        }
                        this.drawBlock(ctx, c * BLOCK_SIZE, r * BLOCK_SIZE, BLOCK_SIZE, this.board[r][c]);
                    }
                }
            }

            if (this.current && this.state === 'playing') {
                // 绘制Ghost（投影）
                const ghostY = this.getGhostY();
                const p = this.current;
                for (let r = 0; r < p.shape.length; r++) {
                    for (let c = 0; c < p.shape[r].length; c++) {
                        if (!p.shape[r][c]) continue;
                        const px = (p.x + c) * BLOCK_SIZE;
                        const py = (ghostY + r) * BLOCK_SIZE;
                        if (ghostY + r >= 0) {
                            ctx.strokeStyle = COLORS[p.name];
                            ctx.globalAlpha = 0.25;
                            ctx.lineWidth = 2;
                            ctx.strokeRect(px + 1, py + 1, BLOCK_SIZE - 2, BLOCK_SIZE - 2);
                            ctx.globalAlpha = 1;
                        }
                    }
                }

                // 绘制当前方块
                for (let r = 0; r < p.shape.length; r++) {
                    for (let c = 0; c < p.shape[r].length; c++) {
                        if (!p.shape[r][c]) continue;
                        const px = (p.x + c) * BLOCK_SIZE;
                        const py = (p.y + r) * BLOCK_SIZE;
                        if (p.y + r >= 0) {
                            this.drawBlock(ctx, px, py, BLOCK_SIZE, p.name);
                        }
                    }
                }
            }

            // 绘制下一个方块
            this.renderNext();
        }

        // ---- 渲染下一个方块预览 ----
        renderNext() {
            const ctx = this.nextCtx;
            const cw = this.nextCanvas.width;
            const ch = this.nextCanvas.height;

            ctx.fillStyle = 'transparent';
            ctx.clearRect(0, 0, cw, ch);

            if (!this.next) return;

            const shape = this.next.shape;
            const bw = shape[0].length * NEXT_BLOCK;
            const bh = shape.length * NEXT_BLOCK;
            const ox = (cw - bw) / 2;
            const oy = (ch - bh) / 2;

            for (let r = 0; r < shape.length; r++) {
                for (let c = 0; c < shape[r].length; c++) {
                    if (shape[r][c]) {
                        this.drawBlock(ctx, ox + c * NEXT_BLOCK, oy + r * NEXT_BLOCK, NEXT_BLOCK, this.next.name);
                    }
                }
            }
        }

        // ---- 游戏逻辑更新 ----
        update(dt) {
            if (this.state !== 'playing') return;
            if (this.clearingLines.length > 0) {
                this.clearAnimTimer += dt;
                return;
            }

            const p = this.current;
            if (!p) return;

            // DAS处理
            this.handleDAS(dt);

            // 自动下落
            const speed = LEVEL_SPEEDS[Math.min(this.level, LEVEL_SPEEDS.length - 1)];
            this.dropTimer += dt;

            if (this.dropTimer >= speed) {
                this.dropTimer = 0;
                if (!this.movePiece(0, 1)) {
                    // 碰到底部，开始锁定延迟
                    if (!this.isLocking) {
                        this.isLocking = true;
                        this.lockDelay = 0;
                    }
                } else {
                    this.isLocking = false;
                    this.lockDelay = 0;
                }
            }

            // 锁定延迟
            if (this.isLocking) {
                this.lockDelay += dt;
                if (this.lockDelay >= this.lockDelayMax) {
                    this.lockPiece();
                }
            }

            this.updateUI();
        }

        // ---- DAS (Delayed Auto Shift) 处理 ----
        handleDAS(dt) {
            const dirs = ['left', 'right', 'down'];
            for (const dir of dirs) {
                if (this.das.active[dir]) {
                    this.das[dir] += dt;
                    const isFirst = this.das[dir] < this.das.delay + this.das.repeat;
                    if (this.das[dir] >= this.das.delay) {
                        const elapsed = this.das[dir] - this.das.delay;
                        const repeats = Math.floor(elapsed / this.das.repeat);
                        const lastRepeat = this.das[dir] - this.das.delay - (repeats - 1) * this.das.repeat;
                        if (lastRepeat >= this.das.repeat - dt) {
                            if (dir === 'left') this.movePiece(-1, 0);
                            else if (dir === 'right') this.movePiece(1, 0);
                            else if (dir === 'down') {
                                if (this.movePiece(0, 1)) {
                                    this.score += 1;
                                    this.dropTimer = 0;
                                }
                            }
                        }
                    }
                }
            }
        }

        // ---- 输入：按下 ----
        handleKeyDown(action) {
            if (this.state === 'start' || this.state === 'gameover') {
                if (action === 'start' || action === 'rotate') {
                    this.startGame();
                }
                return;
            }

            if (action === 'start') {
                this.togglePause();
                return;
            }

            if (this.state !== 'playing') return;

            switch (action) {
                case 'left':
                    this.das.active.left = true;
                    this.das.left = 0;
                    this.movePiece(-1, 0);
                    break;
                case 'right':
                    this.das.active.right = true;
                    this.das.right = 0;
                    this.movePiece(1, 0);
                    break;
                case 'down':
                    this.das.active.down = true;
                    this.das.down = 0;
                    if (this.movePiece(0, 1)) {
                        this.score += 1;
                        this.dropTimer = 0;
                    }
                    break;
                case 'rotate':
                    this.tryRotate(1);
                    break;
                case 'rotateCCW':
                    this.tryRotate(-1);
                    break;
                case 'drop':
                    this.hardDrop();
                    break;
            }
        }

        // ---- 输入：松开 ----
        handleKeyUp(action) {
            switch (action) {
                case 'left':
                    this.das.active.left = false;
                    this.das.left = 0;
                    break;
                case 'right':
                    this.das.active.right = false;
                    this.das.right = 0;
                    break;
                case 'down':
                    this.das.active.down = false;
                    this.das.down = 0;
                    break;
            }
        }

        // ---- 事件绑定 ----
        bindEvents() {
            // 键盘
            document.addEventListener('keydown', (e) => {
                if (e.repeat) return;
                const action = this.keyToAction(e.code);
                if (action) {
                    e.preventDefault();
                    this.keys[e.code] = true;
                    this.handleKeyDown(action);
                }
            });

            document.addEventListener('keyup', (e) => {
                const action = this.keyToAction(e.code);
                if (action) {
                    e.preventDefault();
                    this.keys[e.code] = false;
                    this.handleKeyUp(action);
                }
            });

            // 手柄
            window.addEventListener('gamepadconnected', (e) => {
                console.log('手柄已连接:', e.gamepad.id);
                this.gamepadIndex = e.gamepad.index;
            });

            window.addEventListener('gamepaddisconnected', (e) => {
                console.log('手柄已断开:', e.gamepad.id);
                if (this.gamepadIndex === e.gamepad.index) {
                    this.gamepadIndex = null;
                }
            });

            // 移动端触控
            document.querySelectorAll('.mobile-btn').forEach(btn => {
                const action = btn.dataset.action;
                btn.addEventListener('touchstart', (e) => {
                    e.preventDefault();
                    this.handleKeyDown(action);
                });
                btn.addEventListener('touchend', (e) => {
                    e.preventDefault();
                    this.handleKeyUp(action);
                });
            });
        }

        // ---- 键盘映射 ----
        keyToAction(code) {
            switch (code) {
                case 'ArrowLeft':  return 'left';
                case 'ArrowRight': return 'right';
                case 'ArrowDown':  return 'down';
                case 'ArrowUp':    return 'rotate';
                case 'KeyZ':       return 'rotateCCW';
                case 'KeyX':       return 'rotate';
                case 'Space':      return 'drop';
                case 'Escape':     return 'start';
                case 'Enter':      return 'start';
                case 'NumpadEnter': return 'start';
                case 'KeyP':       return 'start';
                default: return null;
            }
        }

        // ---- 手柄轮询 ----
        pollGamepad() {
            const gamepads = navigator.getGamepads ? navigator.getGamepads() : [];
            if (!gamepads || typeof gamepads.length === 'undefined') return;
            let gp = null;

            // 优先使用已连接的手柄，否则寻找任意手柄
            if (this.gamepadIndex !== null && gamepads[this.gamepadIndex]) {
                gp = gamepads[this.gamepadIndex];
            } else {
                for (let i = 0; i < gamepads.length; i++) {
                    if (gamepads[i]) {
                        gp = gamepads[i];
                        this.gamepadIndex = i;
                        break;
                    }
                }
            }

            if (!gp) return;

            // 按钮 mapping (标准手柄布局)
            // 0: A/交叉, 1: B/圆圈, 2: X/方块, 3: Y/三角
            // 4: LB, 5: RB, 6: LT, 7: RT
            // 8: Back/Select, 9: Start, 10: L3, 11: R3
            // 12: DPad Up, 13: DPad Down, 14: DPad Left, 15: DPad Right
            // 16: Home/Guide

            const prevButtons = this._gpButtons || new Array(gp.buttons.length).fill(false);
            const currButtons = Array.from(gp.buttons).map(b => b.pressed);
            this._gpButtons = currButtons;

            // 检测新按下的按钮
            const justPressed = (i) => currButtons[i] && !prevButtons[i];
            const justReleased = (i) => !currButtons[i] && prevButtons[i];

            // A - 旋转
            if (justPressed(0)) this.handleKeyDown('rotate');
            if (justReleased(0)) this.handleKeyUp('rotate');

            // B - 逆时针旋转
            if (justPressed(1)) this.handleKeyDown('rotateCCW');

            // X - 旋转（备用）
            if (justPressed(2)) this.handleKeyDown('rotate');
            if (justReleased(2)) this.handleKeyUp('rotate');

            // RB/RT - 硬降
            if (justPressed(5) || justPressed(7)) this.handleKeyDown('drop');

            // Start - 暂停/开始
            if (justPressed(9)) this.handleKeyDown('start');

            // DPad
            if (justPressed(12)) { this.handleKeyDown('rotate'); this.handleKeyUp('rotate'); }
            if (justPressed(13)) this.handleKeyDown('down');
            if (justReleased(13)) this.handleKeyUp('down');
            if (justPressed(14)) this.handleKeyDown('left');
            if (justReleased(14)) this.handleKeyUp('left');
            if (justPressed(15)) this.handleKeyDown('right');
            if (justReleased(15)) this.handleKeyUp('right');

            // 左摇杆
            const deadzone = 0.5;
            const lx = gp.axes[0] || 0;
            const ly = gp.axes[1] || 0;

            // 水平
            if (!this._gpAxisLeft && lx < -deadzone) {
                this._gpAxisLeft = true;
                this.handleKeyDown('left');
            } else if (this._gpAxisLeft && lx >= -deadzone) {
                this._gpAxisLeft = false;
                this.handleKeyUp('left');
            }

            if (!this._gpAxisRight && lx > deadzone) {
                this._gpAxisRight = true;
                this.handleKeyDown('right');
            } else if (this._gpAxisRight && lx <= deadzone) {
                this._gpAxisRight = false;
                this.handleKeyUp('right');
            }

            // 垂直
            if (!this._gpAxisDown && ly > deadzone) {
                this._gpAxisDown = true;
                this.handleKeyDown('down');
            } else if (this._gpAxisDown && ly <= deadzone) {
                this._gpAxisDown = false;
                this.handleKeyUp('down');
            }

            if (!this._gpAxisUp && ly < -deadzone) {
                this._gpAxisUp = true;
                this.handleKeyDown('rotate');
            } else if (this._gpAxisUp && ly >= -deadzone) {
                this._gpAxisUp = false;
            }
        }

        // ---- 主游戏循环 ----
        gameLoop(timestamp) {
            try {
                const dt = timestamp - this.lastTime;
                this.lastTime = timestamp;

                // 限制dt防止切换标签页后跳帧
                const cappedDt = Math.min(dt, 100);

                // 手柄轮询
                this.pollGamepad();

                // 更新
                this.update(cappedDt);

                // 渲染
                this.render();
            } catch (e) {
                console.error('Tetris error:', e);
            }

            requestAnimationFrame((t) => this.gameLoop(t));
        }
    }

    // ---- 启动（脚本位于body末尾，DOM已就绪） ----
    new Tetris();
})();
