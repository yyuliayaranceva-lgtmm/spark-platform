const socketAuthMiddleware = require('./socketAuth');
const { activePlayers, matchQueues, activeSolo } = require('../game/state');
const { tryStartMatch, handleSubmitAnswer } = require('../game/duelService');
const { handleSoloStart, handleSoloAnswer } = require('../game/soloService');
const { userHasCardSetAccess, VALID_QUESTION_MODES } = require('../game/eloService');
const { MAX_TEAM_SIZE } = require('../config');
 
function removeFromAllQueues(socketId) {
    for (const key in matchQueues) {
        matchQueues[key] = matchQueues[key].filter(id => id !== socketId);
    }
}
 
function initSockets(io) {
    io.use(socketAuthMiddleware);
 
    io.on('connection', (socket) => {
        activePlayers[socket.id] = {
            userId: socket.data.userId,
            username: socket.data.username,
            elo: socket.data.elo
        };
 
        socket.emit('init-ok', { username: socket.data.username, elo: socket.data.elo });
        console.log(`Игрок подключился: ${socket.data.username} (${socket.id})`);
 
        socket.on('join-queue', async ({ mode, teamSize, cardSetId, questionMode } = {}) => {
            const finalMode = mode === 'team' ? 'team' : 'duel';
            let size = finalMode === 'duel' ? 1 : parseInt(teamSize, 10) || 2;
            size = Math.max(1, Math.min(MAX_TEAM_SIZE, size));

            const finalQuestionMode = VALID_QUESTION_MODES.includes(questionMode) ? questionMode : 'choice';
 
            const safeCardSetId = typeof cardSetId === 'string' && cardSetId ? cardSetId : null;

            if (safeCardSetId) {
                const hasAccess = await userHasCardSetAccess(safeCardSetId, socket.data.userId);
                if (!hasAccess) {
                    socket.emit('queue-error', {
                        message: 'У вас нет доступа к этому набору карточек. Попросите код приглашения у автора набора.'
                    });
                    return;
                }
            }

            const queueKey = `${finalMode}_${size}_${finalQuestionMode}_${safeCardSetId || 'default'}`;
 
            if (!matchQueues[queueKey]) matchQueues[queueKey] = [];
            if (!matchQueues[queueKey].includes(socket.id)) {
                matchQueues[queueKey].push(socket.id);
            }
 
            socket.emit('queue-joined', { queueKey });
            tryStartMatch(io, queueKey, finalMode, size, safeCardSetId, finalQuestionMode);
        });
 
        socket.on('leave-queue', () => removeFromAllQueues(socket.id));
 
        socket.on('submit-answer', (data) => handleSubmitAnswer(io, socket, data));
 
        socket.on('solo-start', (data) => handleSoloStart(socket, data));
        socket.on('solo-answer', (data) => handleSoloAnswer(socket, data));
 
        socket.on('disconnect', () => {
            removeFromAllQueues(socket.id);
            delete activePlayers[socket.id];
            delete activeSolo[socket.id];
            console.log(`Игрок отключился: ${socket.data.username} (${socket.id})`);
        });
    });
}
 
module.exports = initSockets;
