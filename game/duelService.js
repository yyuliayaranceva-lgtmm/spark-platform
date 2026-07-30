const { activePlayers, matchQueues, activeGames } = require('./state');
const {
    applyElo,
    finalizeUserGameStats,
    updateCardSetLeaderboard,
    getCardsForSet,
    buildRoundForMode,
    isRoundAnswerCorrect
} = require('./eloService');
const { RESULT_DISPLAY_DELAY_MS } = require('../config');

function sendQuestion(io, roomName) {
    const game = activeGames[roomName];
    if (!game) return;

    game.locked = false;
    game.winnerTeam = null;
    game.answered = new Set();

    const card = game.questions[game.currentQuestionIndex];
    const round = buildRoundForMode(card, game.questions, game.questionMode);
    game.currentRound = round;

    const payload = {
        question: round.front,
        mode: round.mode,
        index: game.currentQuestionIndex + 1,
        total: game.questions.length,
        teamScores: game.teamScores
    };
    if (round.mode === 'choice') payload.options = round.options;
    if (round.mode === 'truefalse') payload.statementAnswer = round.statementAnswer;

    io.to(roomName).emit('next-question', payload);
}

function advanceOrEnd(io, roomName) {
    const game = activeGames[roomName];
    if (!game) return;

    game.currentQuestionIndex++;
    if (game.currentQuestionIndex < game.questions.length) {
        sendQuestion(io, roomName);
    } else {
        endGame(io, roomName);
    }
}

async function endGame(io, roomName) {
    const game = activeGames[roomName];
    if (!game) return;

    const winningTeam = game.teamScores.A === game.teamScores.B
        ? null
        : (game.teamScores.A > game.teamScores.B ? 'A' : 'B');

    const resultsPayload = {};
    for (const socketId of Object.keys(game.players)) {
        const p = game.players[socketId];
        resultsPayload[socketId] = { username: p.username, team: p.team, score: p.individualScore };

        if (winningTeam) {
            finalizeUserGameStats(p.userId, p.team === winningTeam);
        }
        if (game.cardSetId) {
            updateCardSetLeaderboard(game.cardSetId, p.userId, p.username, p.individualScore);
        }
    }

    io.to(roomName).emit('game-over', {
        players: resultsPayload,
        teamScores: game.teamScores,
        winningTeam
    });

    delete activeGames[roomName];
}

function tryStartMatch(io, queueKey, mode, teamSize, cardSetId, questionMode) {
    const queue = matchQueues[queueKey];
    const needed = teamSize * 2;
    if (!queue || queue.length < needed) return;

    const participants = queue.splice(0, needed);
    const teamA = participants.slice(0, teamSize);
    const teamB = participants.slice(teamSize);

    getCardsForSet(cardSetId).then(({ cards, id, title }) => {
        const roomName = `room_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
        const players = {};

        teamA.forEach(sid => {
            const p = activePlayers[sid];
            if (p) players[sid] = { userId: p.userId, username: p.username, team: 'A', individualScore: 0 };
        });
        teamB.forEach(sid => {
            const p = activePlayers[sid];
            if (p) players[sid] = { userId: p.userId, username: p.username, team: 'B', individualScore: 0 };
        });

        activeGames[roomName] = {
            mode,
            questionMode,
            teams: { A: teamA, B: teamB },
            players,
            questions: cards,
            currentQuestionIndex: 0,
            teamScores: { A: 0, B: 0 },
            locked: false,
            winnerTeam: null,
            answered: new Set(),
            currentRound: null,
            cardSetId: id,
            cardSetTitle: title
        };

        [...teamA, ...teamB].forEach(sid => {
            const s = io.sockets.sockets.get(sid);
            if (s) s.join(roomName);
        });

        io.to(roomName).emit('match-found', {
            room: roomName,
            mode,
            questionMode,
            teamA: teamA.map(sid => (activePlayers[sid] ? activePlayers[sid].username : '???')),
            teamB: teamB.map(sid => (activePlayers[sid] ? activePlayers[sid].username : '???')),
            cardSetTitle: title
        });

        sendQuestion(io, roomName);
    });
}

async function applyEloAndNotify(io, socketId, playerEntry, correct) {
    const result = await applyElo(playerEntry.userId, correct);
    const elo = result ? result.elo : null;
    const s = io.sockets.sockets.get(socketId);
    if (s) s.emit('elo-update', { elo });
    return elo;
}


async function handleSubmitAnswer(io, socket, { room, optionIndex, answer } = {}) {
    const game = activeGames[room];
    if (!game) return;
    if (game.locked) return; 

    const playerEntry = game.players[socket.id];
    if (!playerEntry) return;
    if (game.answered.has(socket.id)) return;

    const round = game.currentRound;
    if (!round) return;

    if (round.mode === 'choice' && !Number.isInteger(optionIndex)) return;
    if (round.mode === 'text' && (typeof answer !== 'string' || !answer.trim())) return;
    if (round.mode === 'truefalse' && typeof answer === 'undefined') return;

    game.answered.add(socket.id);

    const isCorrect = isRoundAnswerCorrect(round, { optionIndex, answer });
    const team = playerEntry.team;
    const otherTeam = team === 'A' ? 'B' : 'A';

    if (isCorrect) {
        game.locked = true;
        game.winnerTeam = team;
        game.teamScores[team] += 1;
        playerEntry.individualScore += 1;

        const eloUpdates = [applyEloAndNotify(io, socket.id, playerEntry, true)];
        const opponents = Object.entries(game.players).filter(([, p]) => p.team === otherTeam);
        opponents.forEach(([sid, p]) => eloUpdates.push(applyEloAndNotify(io, sid, p, false)));
        await Promise.all(eloUpdates);

        io.to(room).emit('round-result', {
            winner: playerEntry.username,
            winningTeam: team,
            teamScores: game.teamScores,
            eloWinDelta: 5,
            eloLoseDelta: -4,
            correctAnswer: round.mode !== 'choice' ? round.correctAnswer : undefined
        });

        setTimeout(() => advanceOrEnd(io, room), RESULT_DISPLAY_DELAY_MS);
        return;
    }

    await applyEloAndNotify(io, socket.id, playerEntry, false);

    io.to(room).emit('score-update', {
        teamScores: game.teamScores,
        wrongUsername: playerEntry.username
    });

    const totalPlayers = Object.keys(game.players).length;
    if (game.answered.size >= totalPlayers) {
        io.to(room).emit('round-result', {
            winner: null,
            winningTeam: null,
            teamScores: game.teamScores,
            correctAnswer: round.mode !== 'choice' ? round.correctAnswer : undefined,
            allWrong: true
        });
        setTimeout(() => advanceOrEnd(io, room), RESULT_DISPLAY_DELAY_MS);
    }
}

module.exports = { sendQuestion, advanceOrEnd, endGame, tryStartMatch, handleSubmitAnswer };
