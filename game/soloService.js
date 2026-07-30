const { activePlayers, activeSolo } = require('./state');
const {
    applyElo,
    updateCardSetLeaderboard,
    buildRoundForMode,
    isRoundAnswerCorrect,
    VALID_QUESTION_MODES,
    defaultCards
} = require('./eloService');
const CardSet = require('../models/CardSet');
const { RESULT_DISPLAY_DELAY_MS } = require('../config');

async function resolveOwnedCardSet(cardSetId, userId) {
    if (!cardSetId) return { cards: defaultCards, id: null, title: 'Стандартный набор' };
    try {
        const set = await CardSet.findById(cardSetId);
        if (!set || !set.cards.length || !set.author || set.author.toString() !== userId.toString()) {
            return { cards: defaultCards, id: null, title: 'Стандартный набор' };
        }
        return { cards: set.cards, id: set._id.toString(), title: set.title };
    } catch (err) {
        return { cards: defaultCards, id: null, title: 'Стандартный набор' };
    }
}

async function handleSoloStart(socket, { cardSetId, mode } = {}) {
    const player = activePlayers[socket.id];
    if (!player) return;

    const finalMode = VALID_QUESTION_MODES.includes(mode) ? mode : 'text';

    const { cards, id, title } = await resolveOwnedCardSet(cardSetId, player.userId);

    const rounds = cards.map(card => buildRoundForMode(card, cards, finalMode));

    activeSolo[socket.id] = {
        cardSetId: id,
        cardSetTitle: title,
        mode: finalMode,
        rounds,
        index: 0,
        score: 0,
        correctCount: 0,
        wrongCount: 0,
        awaitingNext: false
    };

    emitRound(socket, activeSolo[socket.id]);
}

function emitRound(socket, session) {
    const round = session.rounds[session.index];
    const payload = {
        front: round.front,
        mode: session.mode,
        index: session.index + 1,
        total: session.rounds.length,
        cardSetTitle: session.cardSetTitle
    };
    if (session.mode === 'choice') {
        payload.options = round.options;
    }
    if (session.mode === 'truefalse') {
        payload.statementAnswer = round.statementAnswer;
    }
    socket.emit('solo-question', payload);
}

async function handleSoloAnswer(socket, payload = {}) {
    const player = activePlayers[socket.id];
    const session = activeSolo[socket.id];
    if (!player || !session) return;
    if (session.awaitingNext) return; 
    const round = session.rounds[session.index];
    if (!round) return;

    session.awaitingNext = true;

    const isRight = isRoundAnswerCorrect(round, payload);

    const result = await applyElo(player.userId, isRight);
    const newElo = result ? result.elo : null;

    session.score += isRight ? 5 : -4;
    if (isRight) session.correctCount++; else session.wrongCount++;

    socket.emit('solo-result', {
        isRight,
        correctAnswer: round.mode !== 'choice' ? round.correctAnswer : undefined,
        statementWasTrue: round.mode === 'truefalse' ? round.isTrue : undefined,
        newElo,
        score: session.score
    });

    setTimeout(() => {
        if (!activeSolo[socket.id] || activeSolo[socket.id] !== session) return;

        session.index++;
        if (session.index < session.rounds.length) {
            session.awaitingNext = false;
            emitRound(socket, session);
        } else {
            if (session.cardSetId) {
                updateCardSetLeaderboard(session.cardSetId, player.userId, player.username, session.score);
            }
            socket.emit('solo-over', {
                score: session.score,
                correctCount: session.correctCount,
                wrongCount: session.wrongCount,
                total: session.rounds.length
            });
            delete activeSolo[socket.id];
        }
    }, RESULT_DISPLAY_DELAY_MS);
}

module.exports = { handleSoloStart, handleSoloAnswer };
