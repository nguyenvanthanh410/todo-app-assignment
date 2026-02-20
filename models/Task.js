const mongoose = require('mongoose');

const taskSchema = new mongoose.Schema({
    title: { type: String, required: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    assignments: [{
        user: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        isDone: { type: Boolean, default: false }
    }],
    isFullyCompleted: { type: Boolean, default: false },
    completedAt: { type: Date },
    createdAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model('Task', taskSchema);