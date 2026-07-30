async function loadGlobalLeaderboard() {
    const tbody = document.getElementById('global-leaderboard-body');
    if (!tbody) return;

    try {
        const data = await (await fetch('/api/leaderboard/global')).json();
        if (!data.success) return;
        tbody.innerHTML = data.leaderboard.map((u, i) =>
            `<tr><td>#${i + 1}</td><td>${escapeHtml(u.username)}</td><td>${u.elo}</td><td>${u.correctAnswers || 0}/${u.wrongAnswers || 0}</td></tr>`
        ).join('');
    } catch (e) {
        tbody.innerHTML = '<tr><td colspan="4">Не удалось загрузить рейтинг</td></tr>';
    }
}

async function loadCardSetLeaderboard() {
    const select = document.getElementById('leaderboard-cardset-select');
    const tbody = document.getElementById('cardset-leaderboard-body');
    if (!select || !tbody) return;

    const id = select.value;
    if (!id) { tbody.innerHTML = ''; return; }

    if (!getToken()) {
        tbody.innerHTML = '<tr><td colspan="4">Войдите, чтобы увидеть рейтинг набора</td></tr>';
        return;
    }

    try {
        const data = await apiFetch(`/api/leaderboard/cardset/${encodeURIComponent(id)}`);
        if (!data.success) {
            tbody.innerHTML = `<tr><td colspan="4">${escapeHtml(data.message || 'Не удалось загрузить рейтинг')}</td></tr>`;
            return;
        }
        tbody.innerHTML = data.leaderboard.map((e, i) =>
            `<tr><td>#${i + 1}</td><td>${escapeHtml(e.username)}</td><td>${e.score}</td><td>${e.gamesPlayed}</td></tr>`
        ).join('');
    } catch (e) {
        tbody.innerHTML = '<tr><td colspan="4">Не удалось загрузить рейтинг</td></tr>';
    }
}
