const mongoose = require('mongoose');
const {
    MIN_USERNAME_LEN, MAX_USERNAME_LEN,
    MIN_PASSWORD_LEN, MAX_PASSWORD_LEN,
    MAX_TITLE_LEN, MAX_GROUP_NAME_LEN,
    MAX_CARDS_PER_SET,
    MAX_QUESTION_LEN, MAX_ANSWER_LEN,
    INVITE_CODE_REGEX
} = require('../config');

const USERNAME_REGEX = /^[a-zA-Zа-яА-ЯёЁ0-9_-]+$/;

function validateUsername(username) {
    if (typeof username !== 'string') return 'Имя пользователя обязательно';
    const trimmed = username.trim();
    if (trimmed.length < MIN_USERNAME_LEN || trimmed.length > MAX_USERNAME_LEN) {
        return `Имя пользователя должно быть от ${MIN_USERNAME_LEN} до ${MAX_USERNAME_LEN} символов`;
    }
    if (!USERNAME_REGEX.test(trimmed)) {
        return 'Имя пользователя может содержать только буквы, цифры, "_" и "-"';
    }
    return null;
}

function validatePassword(password) {
    if (typeof password !== 'string') return 'Пароль обязателен';
    if (password.length < MIN_PASSWORD_LEN || password.length > MAX_PASSWORD_LEN) {
        return `Пароль должен быть от ${MIN_PASSWORD_LEN} до ${MAX_PASSWORD_LEN} символов`;
    }
    return null;
}

function validateCardSetTitle(title) {
    if (typeof title !== 'string' || !title.trim()) return 'Укажите название набора';
    if (title.trim().length > MAX_TITLE_LEN) return `Название набора слишком длинное (макс. ${MAX_TITLE_LEN})`;
    return null;
}

function validateCards(cards) {
    if (!Array.isArray(cards) || cards.length === 0) return 'Нужна хотя бы одна карточка';
    if (cards.length > MAX_CARDS_PER_SET) return `Максимум ${MAX_CARDS_PER_SET} карточек в наборе`;

    for (let i = 0; i < cards.length; i++) {
        const c = cards[i];
        if (!c || typeof c.q !== 'string' || !c.q.trim()) {
            return `Карточка #${i + 1}: нужен текст вопроса`;
        }
        if (c.q.length > MAX_QUESTION_LEN) {
            return `Карточка #${i + 1}: вопрос слишком длинный (макс. ${MAX_QUESTION_LEN})`;
        }
        if (typeof c.answer !== 'string' || !c.answer.trim()) {
            return `Карточка #${i + 1}: нужен ответ`;
        }
        if (c.answer.length > MAX_ANSWER_LEN) {
            return `Карточка #${i + 1}: ответ слишком длинный (макс. ${MAX_ANSWER_LEN})`;
        }
    }
    return null;
}

function validateGroupName(name) {
    if (typeof name !== 'string' || !name.trim()) return 'Укажите название комнаты';
    if (name.trim().length > MAX_GROUP_NAME_LEN) return `Название комнаты слишком длинное (макс. ${MAX_GROUP_NAME_LEN})`;
    return null;
}

function validateInviteCode(code) {
    if (typeof code !== 'string' || !code.trim()) return 'Укажите код приглашения';
    if (!INVITE_CODE_REGEX.test(code.trim())) return 'Некорректный формат кода приглашения';
    return null;
}

function isValidObjectId(id) {
    return typeof id === 'string' && mongoose.Types.ObjectId.isValid(id);
}

module.exports = {
    validateUsername,
    validatePassword,
    validateCardSetTitle,
    validateCards,
    validateGroupName,
    validateInviteCode,
    isValidObjectId
};
