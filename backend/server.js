const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
require('dotenv').config();

const User = require('./models/User');
const Item = require('./models/Item');
const auth = require('./middleware/auth');

const app = express();
app.use(express.json());
app.use(cors());

// MongoDB Connection
mongoose.connect(process.env.MONGO_URI)
    .then(() => console.log("MongoDB Connected"))
    .catch(err => console.log(err));

// --- AUTH ROUTES ---

app.post('/api/register', async (req, res) => {
    try {
        const { name, email, password } = req.body;
        let user = await User.findOne({ email });
        if (user) return res.status(400).json({ msg: "User already exists" });

        const hashedPassword = await bcrypt.hash(password, 10);
        user = new User({ name, email, password: hashedPassword });
        await user.save();
        res.status(201).json({ msg: "User registered successfully" });
    } catch (err) { res.status(500).send("Server Error"); }
});

app.post('/api/login', async (req, res) => {
    const { email, password } = req.body;
    const user = await User.findOne({ email });
    if (!user) return res.status(400).json({ msg: "Invalid Credentials" });

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) return res.status(400).json({ msg: "Invalid Credentials" });

    const token = jwt.sign({ user: { id: user.id } }, process.env.JWT_SECRET, { expiresIn: '1h' });
    res.json({ token });
});

// --- ITEM ROUTES ---

app.post('/api/items', auth, async (req, res) => {
    const newItem = new Item({ ...req.body, user: req.user.id });
    await newItem.save();
    res.json(newItem);
});

app.get('/api/items', async (req, res) => {
    const items = await Item.find();
    res.json(items);
});

app.get('/api/items/search', async (req, res) => {
    const { name } = req.query;
    const items = await Item.find({ itemName: new RegExp(name, 'i') });
    res.json(items);
});

app.put('/api/items/:id', auth, async (req, res) => {
    const item = await Item.findById(req.params.id);
    if (item.user.toString() !== req.user.id) return res.status(401).json({ msg: "Unauthorized" });
    const updatedItem = await Item.findByIdAndUpdate(req.params.id, req.body, { new: true });
    res.json(updatedItem);
});

app.delete('/api/items/:id', auth, async (req, res) => {
    await Item.findByIdAndDelete(req.params.id);
    res.json({ msg: "Item deleted" });
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));