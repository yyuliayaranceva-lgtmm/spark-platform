const mongoose = require('mongoose');

const LeaderboardEntrySchema = new mongoose.Schema({
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    username: { type: String },
    score: { type: Number, default: 0 },
    gamesPlayed: { type: Number, default: 0 }
}, { _id: false });

const CardSetSchema = new mongoose.Schema({
    title: { type: String, required: true },
    author: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    authorUsername: { type: String },
    inviteCode: { type: String, unique: true, sparse: true },
    accessUsers: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
    cards: [{ q: String, answer: String }],
    leaderboard: [LeaderboardEntrySchema]
}, { timestamps: true });

module.exports = mongoose.model('CardSet', CardSetSchema);
