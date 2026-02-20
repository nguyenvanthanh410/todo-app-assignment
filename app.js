const express = require('express');
const mongoose = require('mongoose');
const bodyParser = require('body-parser');
const methodOverride = require('method-override');
const User = require('./models/User');
const Task = require('./models/Task');
const bcrypt = require('bcryptjs');

const app = express();


mongoose.connect('mongodb://127.0.0.1:27017/todo-assignment')
    .then(() => console.log('Đã kết nối MongoDB thành công!'))
    .catch(err => console.log('Lỗi kết nối DB:', err));

app.set('view engine', 'ejs');
app.use(bodyParser.urlencoded({ extended: true }));
app.use(methodOverride('_method'));




// 1. Lấy hết tất cả các task đang có (getAllTasks)
app.get('/api/tasks', async (req, res) => {
    try {
        const tasks = await Task.find().populate('createdBy').populate('assignments.user');
        res.json(tasks);
    } catch (err) { res.status(500).json(err); }
});

// 2. Xuất các task trong ngày hiện tại
app.get('/api/tasks/today', async (req, res) => {
    try {
        const start = new Date(); start.setHours(0,0,0,0);
        const end = new Date(); end.setHours(23,59,59,999);
        const tasks = await Task.find({ createdAt: { $gte: start, $lte: end } }).populate('createdBy');
        res.json(tasks);
    } catch (err) { res.status(500).json(err); }
});

// 3. Xuất các task chưa hoàn thành
app.get('/api/tasks/incomplete', async (req, res) => {
    try {
        const tasks = await Task.find({ isFullyCompleted: false }).populate('createdBy');
        res.json(tasks);
    } catch (err) { res.status(500).json(err); }
});

// 4. Xuất các task với những user có họ là 'Nguyễn'
app.get('/api/tasks/surname/nguyen', async (req, res) => {
    try {
        // Tìm các user có họ Nguyễn (Không phân biệt hoa thường)
        const users = await User.find({ fullName: /^Nguyễn/i });
        const userIds = users.map(u => u._id);
        const tasks = await Task.find({ createdBy: { $in: userIds } }).populate('createdBy');
        res.json(tasks);
    } catch (err) { res.status(500).json(err); }
});

// 5. Lấy task theo tên user (Truyền username lên URL)
app.get('/api/tasks/user/:username', async (req, res) => {
    try {
        const user = await User.findOne({ username: req.params.username });
        if (!user) return res.status(404).json({ msg: 'Không tìm thấy user này' });
        
        const tasks = await Task.find({ createdBy: user._id }).populate('createdBy');
        res.json(tasks);
    } catch (err) { res.status(500).json(err); }
});



// Trang chủ hiển thị Giao diện
app.get('/', async (req, res) => {
    const users = await User.find();
    const tasks = await Task.find().populate('assignments.user').populate('createdBy').sort({createdAt: -1});
    
    // Tính toán % hoàn thành cho Progress bar (Level 2)
    tasks.forEach(t => {
        const total = t.assignments.length;
        if (total === 0) {
            t.progress = t.isFullyCompleted ? 100 : 0;
        } else {
            t.progress = Math.round((t.assignments.filter(a => a.isDone).length / total) * 100);
        }
    });

    res.render('index', { tasks, users });
});

// Thêm Task mới
app.post('/tasks', async (req, res) => {
    let { title, creatorId, assigneeIds } = req.body;
    let assignments = [];
    if (assigneeIds) {
        const ids = Array.isArray(assigneeIds) ? assigneeIds : [assigneeIds];
        assignments = ids.map(id => ({ user: id, isDone: false }));
    }
    await Task.create({ title, createdBy: creatorId, assignments });
    res.redirect('/');
});

// Logic nhiều người cùng hoàn thành 1 task (Level 3)
app.post('/tasks/:taskId/complete/:userId', async (req, res) => {
    const task = await Task.findById(req.params.taskId);
    const assign = task.assignments.find(a => a.user.toString() === req.params.userId);
    
    if (assign) assign.isDone = true;

    // Check: Nếu tất cả mọi người được giao đều đã bấm Xong -> Task chính Xong
    if (task.assignments.every(a => a.isDone)) { 
        task.isFullyCompleted = true; 
        task.completedAt = new Date(); 
    }
    
    await task.save();
    res.redirect('/');
});

// Xóa Task
app.delete('/tasks/:id', async (req, res) => {
    await Task.findByIdAndDelete(req.params.id);
    res.redirect('/');
});



app.get('/seed', async (req, res) => {
    const hash = await bcrypt.hash('123', 10);
    
    await User.deleteMany({});
    await Task.deleteMany({});

    const users = await User.create([
        { username: 'admin', password: hash, fullName: 'Nguyễn Quản Trị', role: 'admin' },
        { username: 'pm', password: hash, fullName: 'Trần Quản Lý', role: 'admin' },
        { username: 'dev1', password: hash, fullName: 'Lê Code Dạo', role: 'normal' },
        { username: 'dev2', password: hash, fullName: 'Phạm Frontend', role: 'normal' },
        { username: 'tester', password: hash, fullName: 'Hoàng Bug', role: 'normal' }
    ]);

    await Task.create([
        {
            title: "Dựng khung Database (Đã xong)",
            createdBy: users[0]._id,
            assignments: [ { user: users[2]._id, isDone: true }, { user: users[3]._id, isDone: true } ],
            isFullyCompleted: true,
            completedAt: new Date()
        },
        {
            title: "Code chức năng Đăng nhập (Đang làm dở)",
            createdBy: users[1]._id,
            assignments: [ { user: users[2]._id, isDone: true }, { user: users[4]._id, isDone: false } ],
            isFullyCompleted: false
        },
        {
            title: "Viết báo cáo tổng kết (Chưa làm)",
            createdBy: users[0]._id,
            assignments: [ { user: users[3]._id, isDone: false }, { user: users[4]._id, isDone: false } ],
            isFullyCompleted: false
        }
    ]);

    res.send(`
        <div style="font-family: sans-serif; text-align: center; padding-top: 50px;">
            <h1 style="color: green;">✔ Đã thêm dữ liệu thành công!</h1>
            <p>Đã tạo đầy đủ User và Task mẫu.</p>
            <a href="/" style="font-size: 20px; text-decoration: none; background: #007bff; color: white; padding: 10px 20px; border-radius: 5px;">Quay về trang chủ ngay</a>
        </div>
    `);
});

// Khởi chạy Server
app.listen(3000, () => console.log('Server chạy tại http://localhost:3000'));