// Optional real MongoDB test. Only a disposable loopback instance is accepted.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const mongoose = require('mongoose');
const Application = require('../models/Application');

const uri = process.env.CAMPUSHIRE_TEST_MONGODB_URI;

test('MongoDB enforces the unique student/job index on concurrent inserts', { skip: !uri }, async () => {
    // Never connect this suite to a remote or production database.
    assert.match(uri, /^mongodb:\/\/(?:127\.0\.0\.1|localhost):\d+\/?$/);
    const dbName = 'campushire_ci_' + randomUUID().replaceAll('-', '');
    await mongoose.connect(uri, { dbName, serverSelectionTimeoutMS: 10000 });
    try {
        assert.equal(mongoose.connection.name, dbName);
        await Application.init();
        const student = new mongoose.Types.ObjectId();
        const job = new mongoose.Types.ObjectId();
        const results = await Promise.allSettled([
            Application.create({ student, job }),
            Application.create({ student, job })
        ]);
        assert.equal(results.filter(result => result.status === 'fulfilled').length, 1);
        const duplicate = results.find(result => result.status === 'rejected');
        assert.equal(duplicate?.reason?.code, 11000);
        assert.equal(await Application.countDocuments({ student, job }), 1);
    } finally {
        // The random per-run database contains only this test's records.
        try {
            if (mongoose.connection.name === dbName) await mongoose.connection.dropDatabase();
        } finally {
            await mongoose.disconnect();
        }
    }
});
