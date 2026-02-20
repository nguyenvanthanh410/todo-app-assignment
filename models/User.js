const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema({
    username: { type: String, required: true, unique: true },
    password: { type: String, required: true },
    fullName: { type: String, required: true },
    role: { 
        type: String, 
        enum: ['admin', 'normal'], 
        default: 'normal' 
    }
});


userSchema.pre('save', async function() {
    // Nếu password không bị thay đổi thì bỏ qua
    if (!this.isModified('password')) return;
    
    // Mã hóa password
    this.password = await bcrypt.hash(this.password, 10);
});

module.exports = mongoose.model('User', userSchema);