let currentRoom = null;
let currentBattleMode = 'choice';

function onArenaModeChange() {
    const mode = document.getElementById('arena-mode').value;
    document.getElementById('arena-team-size-wrap').style.display = mode === 'team' ? 'block' : 'none';
}

function startMatchmaking() {
    if (!getStoredUsername()) return showToast('Пожалуйста, авторизуйтесь!', 'error');
    const socket = getSocket();
    if (!socket) return showToast('Нет соединения с сервером, попробуйте войти заново.', 'error');

    const mode = document.getElementById('arena-mode').value;
    const teamSize = document.getElementById('arena-team-size').value;
    const cardSetId = document.getElementById('arena-cardset').value;
    const questionMode = document.getElementById('arena-question-mode').value;

    document.getElementById('queue-status').style.display = 'block';
    socket.emit('join-queue', { mode, teamSize, cardSetId: cardSetId || null, questionMode });
}

function cancelMatchmaking() {
    document.getElementById('queue-status').style.display = 'none';
    const socket = getSocket();
    if (socket) socket.emit('leave-queue');
}

function backToLobby() {
    document.getElementById('arena-results').style.display = 'none';
    document.getElementById('arena-lobby').style.display = 'block';
    document.getElementById('queue-status').style.display = 'none';
    currentRoom = null;
}

function lockBattleOptions() {
    document.querySelectorAll('#battle-options button').forEach(b => b.disabled = true);
    document.querySelectorAll('#battle-truefalse-options button').forEach(b => b.disabled = true);
    document.getElementById('battle-answer-input').disabled = true;
    document.getElementById('battle-submit-btn').disabled = true;
}

function handleBattleAnswerKeydown(evt) {
    if (evt.key === 'Enter') submitBattleTextAnswer();
}

function submitBattleTextAnswer() {
    const input = document.getElementById('battle-answer-input');
    const answer = input.value.trim();
    if (!answer) return;
    const socket = getSocket();
    lockBattleOptions();
    if (socket) socket.emit('submit-answer', { room: currentRoom, answer });
}

function submitBattleTrueFalse(answer) {
    const socket = getSocket();
    lockBattleOptions();
    if (socket) socket.emit('submit-answer', { room: currentRoom, answer });
}

function renderBattleModeUI(mode, data) {
    currentBattleMode = mode;

    const textWrap = document.getElementById('battle-text-answer-wrap');
    const choiceWrap = document.getElementById('battle-options');
    const tfWrap = document.getElementById('battle-truefalse-options');
    const statementBox = document.getElementById('battle-statement-box');

    textWrap.style.display = mode === 'text' ? 'block' : 'none';
    choiceWrap.style.display = mode === 'choice' ? 'flex' : 'none';
    tfWrap.style.display = mode === 'truefalse' ? 'flex' : 'none';
    statementBox.style.display = mode === 'truefalse' ? 'block' : 'none';

    if (mode === 'choice') {
        choiceWrap.innerHTML = '';
        data.options.forEach((option, idx) => {
            const btn = document.createElement('button');
            btn.className = 'btn btn-outline';
            btn.innerText = option;
            btn.onclick = () => {
                lockBattleOptions();
                getSocket().emit('submit-answer', { room: currentRoom, optionIndex: idx });
            };
            choiceWrap.appendChild(btn);
        });
    }

    if (mode === 'truefalse') {
        statementBox.innerText = data.statementAnswer;
        tfWrap.querySelectorAll('button').forEach(b => b.disabled = false);
    }

    if (mode === 'text') {
        const input = document.getElementById('battle-answer-input');
        input.value = '';
        input.disabled = false;
        document.getElementById('battle-submit-btn').disabled = false;
        input.focus();
    }
}

function registerArenaSocketListeners(socket) {
    socket.on('queue-error', (data) => {
        document.getElementById('queue-status').style.display = 'none';
        showToast(data.message || 'У вас нет доступа к этому набору карточек.', 'error');
    });

    socket.on('match-found', (data) => {
        currentRoom = data.room;

        document.getElementById('arena-lobby').style.display = 'none';
        document.getElementById('arena-game').style.display = 'block';
        document.getElementById('game-vs').innerText = data.mode === 'team'
            ? `Командный баттл: ${data.cardSetTitle}`
            : `Дуэль: ${data.cardSetTitle}`;
        document.getElementById('team-a-list').innerText = data.teamA.join(', ');
        document.getElementById('team-b-list').innerText = data.teamB.join(', ');
        document.getElementById('round-feedback').innerText = '';
    });

    socket.on('next-question', (data) => {
        document.getElementById('game-progress').innerText = `Вопрос ${data.index}/${data.total}`;
        document.getElementById('battle-question').innerText = data.question;
        document.getElementById('round-feedback').innerText = '';
        document.getElementById('team-a-score').innerText = data.teamScores.A;
        document.getElementById('team-b-score').innerText = data.teamScores.B;

        renderBattleModeUI(data.mode, data);
    });

    socket.on('round-result', (data) => {
        lockBattleOptions();
        document.getElementById('team-a-score').innerText = data.teamScores.A;
        document.getElementById('team-b-score').innerText = data.teamScores.B;

        let text;
        if (data.allWrong) {
            text = 'Никто не ответил верно.';
        } else {
            text = `${escapeHtml(data.winner)} ответил(а) верно первым! Эло: +5 команде ${data.winningTeam}, -4 сопернику.`;
        }
        if (data.correctAnswer) {
            text += ` Правильный ответ: "${data.correctAnswer}".`;
        }
        text += ' Следующий вопрос...';
        document.getElementById('round-feedback').innerText = text;
    });

    socket.on('score-update', (data) => {
        document.getElementById('team-a-score').innerText = data.teamScores.A;
        document.getElementById('team-b-score').innerText = data.teamScores.B;
        if (data.wrongUsername) {
            document.getElementById('round-feedback').innerText =
                `${data.wrongUsername} ответил(а) неверно (-4 Эло). Раунд продолжается...`;
        }
    });

    socket.on('game-over', (data) => {
        document.getElementById('arena-game').style.display = 'none';
        document.getElementById('arena-results').style.display = 'block';

        let html = `<p>Команда A: ${data.teamScores.A} раунд(ов) выиграно</p><p>Команда B: ${data.teamScores.B} раунд(ов) выиграно</p>` +
                   `<hr style="margin:1rem 0; border-color:#334155;">`;

        for (const id in data.players) {
            const p = data.players[id];
            html += `<p>${escapeHtml(p.username)} (команда ${escapeHtml(p.team)}): ${p.score} выигранных раундов</p>`;
        }

        if (data.winningTeam) {
            html += `<p style="color:var(--success); margin-top:1rem;">Победила команда ${escapeHtml(data.winningTeam)}!</p>`;
        } else {
            html += `<p style="color: var(--text-muted); margin-top:1rem;">Ничья!</p>`;
        }

        document.getElementById('final-scores').innerHTML = html;
    });
}

