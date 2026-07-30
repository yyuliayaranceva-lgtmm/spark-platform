let newCardRows = [];
let newCardRowId = 0;

function openCardSetBuilder() {
    if (!getToken()) return showToast('Сначала войдите в аккаунт!', 'error');
    document.getElementById('cardset-builder').style.display = 'block';
    document.getElementById('cardset-builder-title').value = '';
    document.getElementById('cardset-builder-rows').innerHTML = '';
    newCardRows = [];
    newCardRowId = 0;
    addCardRow();
    addCardRow();
}

function closeCardSetBuilder() {
    document.getElementById('cardset-builder').style.display = 'none';
}

function addCardRow() {
    const id = ++newCardRowId;
    newCardRows.push(id);

    const rows = document.getElementById('cardset-builder-rows');
    const row = document.createElement('div');
    row.className = 'card-row';
    row.id = `card-row-${id}`;
    row.innerHTML = `
        <div class="card-row-fields">
            <input type="text" class="form-control card-row-q" placeholder="Вопрос карточки" autocomplete="off">
            <input type="text" class="form-control card-row-a" placeholder="Введите ответ" autocomplete="off">
        </div>
        <button type="button" class="btn btn-outline card-row-remove" onclick="removeCardRow(${id})">✕</button>
    `;
    rows.appendChild(row);
}

function removeCardRow(id) {
    const el = document.getElementById(`card-row-${id}`);
    if (el) el.remove();
    newCardRows = newCardRows.filter(r => r !== id);
}

async function saveCardSet() {
    if (!getToken()) return showToast('Сначала войдите в аккаунт!', 'error');

    const title = document.getElementById('cardset-builder-title').value.trim();
    if (!title) return showToast('Укажите название набора.', 'error');

    const cards = [];
    document.querySelectorAll('#cardset-builder-rows .card-row').forEach(row => {
        const q = row.querySelector('.card-row-q').value.trim();
        const answer = row.querySelector('.card-row-a').value.trim();
        if (q && answer) cards.push({ q, answer });
    });

    if (cards.length === 0) return showToast('Добавьте хотя бы одну карточку с вопросом и ответом.', 'error');

    const data = await apiFetch('/api/cards/create', {
        method: 'POST',
        body: JSON.stringify({ title, cards })
    });

    if (data.success) {
        closeCardSetBuilder();
        showToast(`Набор создан! Код приглашения: ${data.inviteCode} — поделитесь им с друзьями, чтобы соревноваться этим набором.`, 'success');
    } else {
        showToast(data.message || 'Ошибка', 'error');
    }

    loadMyCardSets();
    loadCardSetOptions();
    loadSoloCardSetOptions();
}

async function joinCardSetByCode() {
    if (!getToken()) return showToast('Сначала войдите в аккаунт!', 'error');
    const code = await showModalPrompt('Код приглашения на набор карточек', 'Например: A1B2C3');
    if (!code) return;

    const data = await apiFetch('/api/cards/join', {
        method: 'POST',
        body: JSON.stringify({ inviteCode: code })
    });
    showToast(data.message || (data.success ? 'Доступ получен!' : 'Ошибка'), data.success ? 'success' : 'error');

    loadMyCardSets();
    loadCardSetOptions();
}

async function loadMyCardSets() {
    const container = document.getElementById('dash-cardsets');
    if (!container) return;
    if (!getToken()) { container.innerText = 'Войдите, чтобы увидеть свои наборы.'; return; }

    try {
        const data = await apiFetch('/api/cards/mine');
        if (!data.success) { container.innerText = 'Не удалось загрузить наборы.'; return; }

        const ownedHtml = (data.cardSets || []).map(cs =>
            `<div style="padding:0.5rem 0; border-bottom:1px solid #334155;">
                <strong>${escapeHtml(cs.title)}</strong> — ${cs.cardsCount} карточек
                <br><span class="muted small">Код приглашения: <code>${escapeHtml(cs.inviteCode)}</code> — дайте его другу, чтобы соревноваться этим набором</span>
            </div>`
        ).join('');

        const joinedHtml = (data.joinedCardSets || []).map(cs =>
            `<div style="padding:0.5rem 0; border-bottom:1px solid #334155;">
                <strong>${escapeHtml(cs.title)}</strong> — ${cs.cardsCount} карточек
                <br><span class="muted small">Автор: ${escapeHtml(cs.author || '?')} (доступ по приглашению)</span>
            </div>`
        ).join('');

        if (!ownedHtml && !joinedHtml) {
            container.innerText = 'У вас пока нет наборов карточек.';
            return;
        }

        let html = '';
        if (ownedHtml) html += `<p class="muted small" style="margin-bottom:0.25rem;">Мои наборы:</p>${ownedHtml}`;
        if (joinedHtml) html += `<p class="muted small" style="margin:0.75rem 0 0.25rem;">Наборы по приглашению:</p>${joinedHtml}`;
        container.innerHTML = html;
    } catch (e) {
        container.innerText = 'Не удалось загрузить наборы.';
    }
}


async function loadCardSetOptions() {
    const selects = [
        document.getElementById('arena-cardset'),
        document.getElementById('leaderboard-cardset-select')
    ].filter(Boolean);
    if (selects.length === 0) return;

    let all = [];
    if (getToken()) {
        try {
            const data = await apiFetch('/api/cards/mine');
            if (data.success) {
                const mine = (data.cardSets || []).map(cs => ({ id: cs.id, title: `${cs.title} (моя)` }));
                const joined = (data.joinedCardSets || []).map(cs => ({ id: cs.id, title: `${cs.title} (по приглашению)` }));
                all = [...mine, ...joined];
            }
        } catch (e) {  }
    }

    selects.forEach(sel => {
        const placeholder = sel.id === 'leaderboard-cardset-select'
            ? '<option value="">Выберите набор...</option>'
            : '<option value="">Стандартный набор</option>';
        sel.innerHTML = placeholder + all.map(cs =>
            `<option value="${escapeHtml(cs.id)}">${escapeHtml(cs.title)}</option>`
        ).join('');
    });
}

async function loadSoloCardSetOptions() {
    const sel = document.getElementById('solo-cardset');
    if (!sel) return;

    if (!getToken()) {
        sel.innerHTML = '<option value="">Стандартный набор</option>';
        return;
    }

    let mine = [];
    try {
        const data = await apiFetch('/api/cards/mine');
        if (data.success) mine = (data.cardSets || []).map(cs => ({ id: cs.id, title: cs.title }));
    } catch (e) {  }

    sel.innerHTML = '<option value="">Стандартный набор</option>' + mine.map(cs =>
        `<option value="${escapeHtml(cs.id)}">${escapeHtml(cs.title)}</option>`
    ).join('');
}
