const User = require('../models/User');
const CardSet = require('../models/CardSet');
const { ELO_CORRECT, ELO_WRONG, DUEL_OPTIONS_COUNT } = require('../config');
const { LogError } = require('../utils/errorHandler');

const defaultCards = [
    { q: "Что такое инкапсуляция?", answer: "Скрытие реализации" },
    { q: "Что использует Socket.io для real-time режима?", answer: "WS / WebSockets" },
    { q: "Сложность бинарного поиска в худшем случае?", answer: "O(log N)" }
];

function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
}

function buildOptionsForCard(card, allCards) {
    const pool = (allCards.length > 1 ? allCards : [...allCards, ...defaultCards])
        .filter(c => c.answer !== card.answer)
        .map(c => c.answer);

    const uniquePool = [...new Set(pool)];
    const distractors = shuffle(uniquePool).slice(0, DUEL_OPTIONS_COUNT - 1);
    const options = shuffle([card.answer, ...distractors]);
    const correct = options.indexOf(card.answer);
    return { options, correct };
}

async function applyElo(userId, correct) {
    try {
        const delta = correct ? ELO_CORRECT : ELO_WRONG;

        const inc = {
            elo: delta,
            correctAnswers: correct ? 1 : 0,
            wrongAnswers: correct ? 0 : 1
        };

        let user = await User.findByIdAndUpdate(userId, { $inc: inc }, { returnDocument: 'after' });
        if (user && user.elo < 0) {
            user.elo = 0;
            await user.save();
        }
        return user ? { elo: user.elo } : null;
    } catch (err) {
        LogError(500, 'Ошибка обновления Elo', err);
        return null;
    }
}

async function userHasCardSetAccess(cardSetId, userId) {
    if (!cardSetId) return true; 
    try {
        const set = await CardSet.findById(cardSetId).select('author accessUsers');
        if (!set) return false;
        if (set.author && set.author.toString() === userId.toString()) return true;
        return set.accessUsers.some(u => u.toString() === userId.toString());
    } catch (err) {
        return false;
    }
}

const VALID_QUESTION_MODES = ['text', 'choice', 'truefalse'];

function normalizeAnswer(str) {
    return typeof str === 'string' ? str.trim().toLowerCase() : '';
}

function buildRoundForMode(card, allCards, mode) {
    if (mode === 'choice') {
        const { options, correct } = buildOptionsForCard(card, allCards);
        return { front: card.q, mode, options, correctIndex: correct };
    }
    if (mode === 'truefalse') {
        const { statementAnswer, isTrue } = buildTrueFalseStatement(card, allCards);
        return { front: card.q, mode, statementAnswer, isTrue, correctAnswer: card.answer };
    }
    return { front: card.q, mode: 'text', correctAnswer: card.answer };
}

function isRoundAnswerCorrect(round, payload) {
    if (round.mode === 'choice') {
        return Number.isInteger(payload.optionIndex) && payload.optionIndex === round.correctIndex;
    }
    if (round.mode === 'truefalse') {
        const chosenTrue = payload.answer === true || payload.answer === 'true';
        return chosenTrue === round.isTrue;
    }
    return normalizeAnswer(payload.answer) === normalizeAnswer(round.correctAnswer);
}

function buildTrueFalseStatement(card, allCards) {
    const isTrue = Math.random() < 0.5;
    if (isTrue) {
        return { statementAnswer: card.answer, isTrue: true };
    }
    const pool = allCards
        .filter(c => c.answer !== card.answer)
        .map(c => c.answer);
    const uniquePool = [...new Set(pool.length ? pool : defaultCards.map(c => c.answer))];
    const distractor = shuffle(uniquePool)[0] || card.answer;
    return { statementAnswer: distractor, isTrue: distractor === card.answer };
}

async function finalizeUserGameStats(userId, won) {
    try {
        const inc = won ? { wins: 1, gamesPlayed: 1 } : { losses: 1, gamesPlayed: 1 };
        await User.findByIdAndUpdate(userId, { $inc: inc });
    } catch (err) {
        LogError(500, 'Ошибка обновления статистики игрока', err);
    }
}

async function updateCardSetLeaderboard(cardSetId, userId, username, points) {
    if (!cardSetId) return;
    try {
        const cardSet = await CardSet.findById(cardSetId);
        if (!cardSet) return;

        let entry = cardSet.leaderboard.find(e => e.user && e.user.toString() === userId.toString());
        if (!entry) {
            cardSet.leaderboard.push({ user: userId, username, score: 0, gamesPlayed: 0 });
            entry = cardSet.leaderboard[cardSet.leaderboard.length - 1];
        }
        entry.score += points;
        entry.gamesPlayed += 1;
        await cardSet.save();
    } catch (err) {
        LogError(500, 'Ошибка обновления лидерборда набора', err);
    }
}

async function getCardsForSet(cardSetId) {
    if (!cardSetId) return { cards: defaultCards, id: null, title: 'Стандартный набор' };
    try {
        const set = await CardSet.findById(cardSetId);
        if (!set || !set.cards.length) return { cards: defaultCards, id: null, title: 'Стандартный набор' };
        return { cards: set.cards, id: set._id.toString(), title: set.title };
    } catch (err) {
        return { cards: defaultCards, id: null, title: 'Стандартный набор' };
    }
}

module.exports = {
    applyElo,
    userHasCardSetAccess,
    finalizeUserGameStats,
    updateCardSetLeaderboard,
    getCardsForSet,
    buildOptionsForCard,
    buildTrueFalseStatement,
    buildRoundForMode,
    isRoundAnswerCorrect,
    normalizeAnswer,
    VALID_QUESTION_MODES,
    defaultCards
};
