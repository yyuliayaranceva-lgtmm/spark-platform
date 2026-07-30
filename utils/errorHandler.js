
function LogError(status, message, err) {
    const detail = err instanceof Error ? err.message : err;
    const line = `[Ошибка ${status}] ${message}` + (detail ? ` — ${detail}` : '');
    if (status >= 500) {
        console.error(line, err && err.stack ? `\n${err.stack}` : '');
    } else {
        console.warn(line);
    }
    return { success: false, message };
}

module.exports = { LogError };
