
function escapeHtml(str) {
    if (typeof str !== 'string') return '';
    const map = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
    return str.replace(/[&<>"']/g, ch => map[ch]);
}

function getToken() {
    return localStorage.getItem('token');
}

function getStoredUsername() {
    return localStorage.getItem('username');
}


async function apiFetch(url, options = {}) {
    const token = getToken();
    const headers = Object.assign({ 'Content-Type': 'application/json' }, options.headers || {});
    if (token) headers['Authorization'] = `Bearer ${token}`;

    const res = await fetch(url, Object.assign({}, options, { headers }));
    return res.json();
}

function showToast(message, type = 'info') {
    const container = document.getElementById('toast-container');
    if (!container) { console.log(message); return; }

    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    toast.innerHTML = `
        <span class="toast-text"></span>
        <button type="button" class="toast-close" aria-label="Закрыть">✕</button>
    `;
    toast.querySelector('.toast-text').innerText = message;

    const remove = () => {
        toast.classList.add('toast-hide');
        setTimeout(() => toast.remove(), 200);
    };
    toast.querySelector('.toast-close').onclick = remove;

    container.appendChild(toast);
    setTimeout(remove, 4500);
}

function showModalPrompt(title, placeholder = '', defaultValue = '') {
    return new Promise((resolve) => {
        const overlay = document.getElementById('app-modal-overlay');
        const box = document.getElementById('app-modal');
        if (!overlay || !box) { resolve(null); return; }

        box.innerHTML = `
            <h3 class="app-modal-title"></h3>
            <input type="text" class="form-control app-modal-input" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false">
            <div class="app-modal-actions">
                <button type="button" class="btn btn-primary app-modal-ok">ОК</button>
                <button type="button" class="btn btn-outline app-modal-cancel">Отмена</button>
            </div>
        `;
        box.querySelector('.app-modal-title').innerText = title;
        const input = box.querySelector('.app-modal-input');
        input.placeholder = placeholder;
        input.value = defaultValue;

        overlay.classList.add('active');
        input.focus();

        const cleanup = (result) => {
            overlay.classList.remove('active');
            resolve(result);
        };

        box.querySelector('.app-modal-ok').onclick = () => cleanup(input.value.trim() || null);
        box.querySelector('.app-modal-cancel').onclick = () => cleanup(null);
        input.onkeydown = (evt) => {
            if (evt.key === 'Enter') cleanup(input.value.trim() || null);
            if (evt.key === 'Escape') cleanup(null);
        };
        overlay.onclick = (evt) => { if (evt.target === overlay) cleanup(null); };
    });
}
