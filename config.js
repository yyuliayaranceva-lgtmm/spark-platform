require('dotenv').config();

const REQUIRED_ENV_VARS = ['JWT_SECRET', 'MONGODB_URI'];
const missing = REQUIRED_ENV_VARS.filter(key => !process.env[key] || !process.env[key].trim());

if (missing.length > 0) {
    console.error('Ошибка: сервер не запущен.');
    console.error(`Не заданы обязательные переменные окружения: ${missing.join(', ')}`);
    console.error('Создайте файл .env на основе .env.example и перезапустите сервер.');
    process.exit(1);
}

module.exports = {
    PORT: parseInt(process.env.PORT, 10) || 3000,
    JWT_SECRET: process.env.JWT_SECRET,
    JWT_EXPIRES_IN: '24h',
    MONGODB_URI: process.env.MONGODB_URI,
    NODE_ENV: process.env.NODE_ENV || 'development',

    ELO_CORRECT: 5,
    ELO_WRONG: -4,
    MAX_TEAM_SIZE: 20,
    RESULT_DISPLAY_DELAY_MS: 1800,

    MIN_USERNAME_LEN: 3,
    MAX_USERNAME_LEN: 20,
    MIN_PASSWORD_LEN: 6,
    MAX_PASSWORD_LEN: 72,
    MAX_TITLE_LEN: 100,
    MAX_GROUP_NAME_LEN: 50,
    MAX_CARDS_PER_SET: 50,
    MAX_QUESTION_LEN: 300,
    MAX_ANSWER_LEN: 200,
    DUEL_OPTIONS_COUNT: 4,
    INVITE_CODE_REGEX: /^[A-Fa-f0-9]{6}$/
};

