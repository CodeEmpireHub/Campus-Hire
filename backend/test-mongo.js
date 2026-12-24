const mongoose = require('mongoose');
mongoose.connect('mongodb://127.0.0.1:27017/HirePlace')
    .then(() => {
        console.log('MongoDB connected to HirePlace');
        process.exit(0);
    })
    .catch(e => {
        console.log('MongoDB error:', e.message);
        process.exit(1);
    });