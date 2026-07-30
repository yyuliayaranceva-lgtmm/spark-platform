function switchView(viewId) {
    document.querySelectorAll('.view-section').forEach(s => s.classList.remove('active'));
    const target = document.getElementById('view-' + viewId);
    if (target) target.classList.add('active');

    if (viewId === 'dashboard') { loadMyCardSets(); loadMyGroups(); }
    if (viewId === 'arena') loadCardSetOptions();
    if (viewId === 'solo') loadSoloCardSetOptions();
    if (viewId === 'leaderboard') { loadGlobalLeaderboard(); loadCardSetOptions(); }
}

function setAuthMode(mode) {
    const loginForm = document.getElementById('form-login');
    const registerForm = document.getElementById('form-register');
    const loginTab = document.getElementById('tab-login');
    const registerTab = document.getElementById('tab-register');

    if (mode === 'login') {
        loginForm.style.display = 'block'; registerForm.style.display = 'none';
        loginTab.classList.add('active'); registerTab.classList.remove('active');
    } else {
        loginForm.style.display = 'none'; registerForm.style.display = 'block';
        loginTab.classList.remove('active'); registerTab.classList.add('active');
    }
}

function openAuth(mode) {
    switchView('landing');
    setAuthMode(mode);
    document.getElementById('auth-panel').scrollIntoView({ behavior: 'smooth' });
}

function updateAuthButtons() {
    const isLoggedIn = !!(getStoredUsername() && getToken());
    const guestActions = document.getElementById('guest-actions');
    const authedActions = document.getElementById('authed-actions');
    if (guestActions) guestActions.style.display = isLoggedIn ? 'none' : 'flex';
    if (authedActions) authedActions.style.display = isLoggedIn ? 'flex' : 'none';
}

window.addEventListener('DOMContentLoaded', () => {
    const savedUser = getStoredUsername();
    const savedToken = getToken();
    const savedElo = localStorage.getItem('elo');

    if (savedUser && savedToken) {
        document.getElementById('user-display').innerText =
            `Игрок: ${savedUser}${savedElo ? ' (Elo: ' + savedElo + ')' : ''}`;
        connectSocket(savedToken);
    }

    updateAuthButtons();
});

