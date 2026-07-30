let socket = null;

function getSocket() {
    return socket;
}

function connectSocket(token) {
    if (socket) {
        socket.disconnect();
        socket = null;
    }
    if (!token) return null;

    socket = io({ auth: { token } });

    socket.on('connect_error', (err) => {
        console.warn('Не удалось подключиться к сокету:', err.message);
        if (['AUTH_REQUIRED', 'USER_NOT_FOUND', 'INVALID_TOKEN'].includes(err.message)) {
            handleSocketAuthFailure();
        }
    });

    socket.on('init-ok', (data) => updateEloDisplay(data.elo));
    socket.on('elo-update', (data) => {
        if (typeof data.elo === 'number') updateEloDisplay(data.elo);
    });

    registerArenaSocketListeners(socket);
    registerSoloSocketListeners(socket);

    return socket;
}

function disconnectSocket() {
    if (socket) {
        socket.disconnect();
        socket = null;
    }
}

function handleSocketAuthFailure() {
    localStorage.removeItem('token');
    localStorage.removeItem('username');
    localStorage.removeItem('elo');
    showToast('Сессия истекла или недействительна. Пожалуйста, войдите заново.', 'error');
    setTimeout(() => location.reload(), 1500);
}

function updateEloDisplay(elo) {
    const username = getStoredUsername();
    localStorage.setItem('elo', elo);

    const userDisplay = document.getElementById('user-display');
    if (userDisplay) userDisplay.innerText = `Игрок: ${username} (Elo: ${elo})`;

    const dashElo = document.getElementById('dash-elo');
    if (dashElo) dashElo.innerText = elo;
}

