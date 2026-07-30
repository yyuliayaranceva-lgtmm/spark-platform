let currentSoloMode = 'text';

function onSoloModeChange() {
}

function startSolo() {
    if (!getStoredUsername()) return showToast('Пожалуйста, авторизуйтесь!', 'error');
    const socket = getSocket();
    if (!socket) return showToast('Нет соединения с сервером, попробуйте войти заново.', 'error');

    const cardSetId = document.getElementById('solo-cardset').value;
    const mode = document.getElementById('solo-mode').value;
    socket.emit('solo-start', { cardSetId: cardSetId || null, mode });
}

function lockSoloAnswerUI() {
    document.getElementById('solo-answer-input').disabled = true;
    document.getElementById('solo-submit-btn').disabled = true;
    document.querySelectorAll('#solo-choice-options button, #solo-truefalse-options button')
        .forEach(b => b.disabled = true);
}

function submitSoloAnswer() {
    const input = document.getElementById('solo-answer-input');
    const answer = input.value.trim();
    if (!answer) return;

    const socket = getSocket();
    if (socket) socket.emit('solo-answer', { answer });

    lockSoloAnswerUI();
}

function submitSoloChoice(optionIndex) {
    const socket = getSocket();
    if (socket) socket.emit('solo-answer', { optionIndex });
    lockSoloAnswerUI();
}

function submitSoloTrueFalse(answer) {
    const socket = getSocket();
    if (socket) socket.emit('solo-answer', { answer });
    lockSoloAnswerUI();
}

function handleSoloAnswerKeydown(evt) {
    if (evt.key === 'Enter') submitSoloAnswer();
}

function backToSoloSetup() {
    document.getElementById('solo-results').style.display = 'none';
    document.getElementById('solo-setup').style.display = 'block';
}

function renderSoloModeUI(mode, data) {
    currentSoloMode = mode;

    const textWrap = document.getElementById('solo-text-answer-wrap');
    const choiceWrap = document.getElementById('solo-choice-options');
    const tfWrap = document.getElementById('solo-truefalse-options');
    const statementBox = document.getElementById('solo-statement-box');

    textWrap.style.display = mode === 'text' ? 'block' : 'none';
    choiceWrap.style.display = mode === 'choice' ? 'flex' : 'none';
    tfWrap.style.display = mode === 'truefalse' ? 'flex' : 'none';
    statementBox.style.display = mode === 'truefalse' ? 'block' : 'none';
    document.getElementById('solo-submit-btn').style.display = mode === 'text' ? 'block' : 'none';

    if (mode === 'choice') {
        choiceWrap.innerHTML = '';
        data.options.forEach((option, idx) => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'btn btn-outline';
            btn.innerText = option;
            btn.onclick = () => submitSoloChoice(idx);
            choiceWrap.appendChild(btn);
        });
    }

    if (mode === 'truefalse') {
        statementBox.innerText = data.statementAnswer;
        tfWrap.querySelectorAll('button').forEach(b => b.disabled = false);
    }
}

function registerSoloSocketListeners(socket) {
    socket.on('solo-question', (data) => {
        document.getElementById('solo-setup').style.display = 'none';
        document.getElementById('solo-game').style.display = 'block';
        document.getElementById('solo-results').style.display = 'none';
        document.getElementById('solo-progress').innerText = `Карточка ${data.index}/${data.total}`;
        document.getElementById('solo-front').innerText = data.front;

        const feedback = document.getElementById('solo-feedback');
        feedback.innerText = '';
        feedback.className = 'feedback-block';

        const input = document.getElementById('solo-answer-input');
        input.value = '';
        input.disabled = false;
        document.getElementById('solo-submit-btn').disabled = false;

        renderSoloModeUI(data.mode, data);

        if (data.mode === 'text') input.focus();
    });

    socket.on('solo-result', (data) => {
        const feedback = document.getElementById('solo-feedback');
        let text = data.isRight ? 'Верно!' : 'Неверно.';
        if (!data.isRight && data.correctAnswer) {
            text += ` Правильный ответ: "${data.correctAnswer}".`;
        }
        text += ` Изменение Эло: ${data.isRight ? '+5' : '-4'}.`;
        feedback.innerText = text;
        feedback.className = `feedback-block ${data.isRight ? 'feedback-correct' : 'feedback-wrong'}`;

        if (typeof data.newElo === 'number') updateEloDisplay(data.newElo);
    });

    socket.on('solo-over', (data) => {
        document.getElementById('solo-game').style.display = 'none';
        document.getElementById('solo-results').style.display = 'block';
        document.getElementById('solo-final').innerHTML =
            `<p>Правильных ответов: ${data.correctCount} из ${data.total}</p>
             <p>Неправильных: ${data.wrongCount}</p>
             <p>Изменение Эло за тренировку: ${data.score >= 0 ? '+' : ''}${data.score}</p>`;
    });
}

