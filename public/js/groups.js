async function createNewGroup() {
    if (!getToken()) return showToast('Сначала войдите в аккаунт!', 'error');
    const groupName = await showModalPrompt('Название комнаты', 'Например: Группа ЕГЭ-2026');
    if (!groupName) return;

    const data = await apiFetch('/api/groups/create', {
        method: 'POST',
        body: JSON.stringify({ groupName })
    });
    if (data.success) showToast(`Создано! Код приглашения: ${data.inviteCode}`, 'success');
    else showToast(data.message, 'error');

    loadMyGroups();
}

async function joinGroupByCode() {
    if (!getToken()) return showToast('Сначала войдите в аккаунт!', 'error');
    const code = await showModalPrompt('Код приглашения', 'Например: A1B2C3');
    if (!code) return;

    const data = await apiFetch('/api/groups/join', {
        method: 'POST',
        body: JSON.stringify({ inviteCode: code })
    });
    showToast(data.success ? `Вы вошли в группу ${data.groupName}` : data.message, data.success ? 'success' : 'error');

    loadMyGroups();
}

async function loadMyGroups() {
    const container = document.getElementById('dash-groups');
    if (!container) return;
    if (!getToken()) { container.innerText = 'Войдите, чтобы увидеть свои комнаты.'; return; }

    try {
        const data = await apiFetch('/api/groups/mine');
        if (!data.success || data.groups.length === 0) {
            container.innerText = 'Вы пока не состоите ни в одной комнате.';
            return;
        }
        container.innerHTML = data.groups.map(g =>
            `<div style="padding:0.5rem 0; border-bottom:1px solid #334155;">
                <strong>${escapeHtml(g.name)}</strong> — код: <code>${escapeHtml(g.inviteCode)}</code><br>
                <span style="color:var(--text-muted); font-size:0.85rem;">
                    Участники: ${g.members.map(m => escapeHtml(m.username) + ' (' + m.elo + ')').join(', ')}
                </span>
            </div>`
        ).join('');
    } catch (e) {
        container.innerText = 'Не удалось загрузить комнаты.';
    }
}
