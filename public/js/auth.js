function applyLoggedInState(data) {
    localStorage.setItem('token', data.token);
    localStorage.setItem('username', data.username);
    localStorage.setItem('elo', data.elo);

    document.getElementById('user-display').innerText = `Игрок: ${data.username} (Elo: ${data.elo})`;
    document.getElementById('dash-username').innerText = `${data.username} (Вы)`;
    document.getElementById('dash-elo').innerText = data.elo;

    connectSocket(data.token);
    updateAuthButtons();
}

async function login() {
    const username = document.getElementById('login-username').value.trim();
    const password = document.getElementById('login-password').value.trim();
    if (!username || !password) return showToast('Заполните все поля!', 'error');

    try {
        const data = await apiFetch('/api/login', {
            method: 'POST',
            body: JSON.stringify({ username, password })
        });

        if (data.success) {
            applyLoggedInState(data);
            switchView('dashboard');
            showToast(`Добро пожаловать, ${data.username}!`, 'success');
        } else {
            showToast('Ошибка: ' + data.message, 'error');
        }
    } catch (err) {
        showToast('Не удалось связаться с сервером при входе.', 'error');
    }
}

async function register() {
    const username = document.getElementById('register-username').value.trim();
    const password = document.getElementById('register-password').value.trim();
    if (!username || !password) return showToast('Заполните все поля!', 'error');
    if (password.length < 6) return showToast('Пароль должен быть от 6 символов!', 'error');

    try {
        const data = await apiFetch('/api/register', {
            method: 'POST',
            body: JSON.stringify({ username, password })
        });

        if (data.success) {
            if (data.token) {
                applyLoggedInState(data);
                switchView('dashboard');
                showToast(`Регистрация успешна! Добро пожаловать, ${data.username}!`, 'success');
            } else {
                showToast('Регистрация успешна! Теперь войдите.', 'success');
                setAuthMode('login');
                document.getElementById('login-username').value = username;
            }
        } else {
            showToast('Ошибка: ' + data.message, 'error');
        }
    } catch (err) {
        showToast('Не удалось связаться с сервером при регистрации.', 'error');
    }
}

function logout() {
    disconnectSocket();
    localStorage.removeItem('token');
    localStorage.removeItem('username');
    localStorage.removeItem('elo');
    location.reload();
}
