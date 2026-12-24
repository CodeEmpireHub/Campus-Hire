// HTTP integration tests: real Express routes and middleware; mocked model/mail boundaries.
// No MongoDB connection, SMTP traffic, committed credentials, or persistent test uploads.
const { test, before, after, mock } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'campushire-isolated-test-key';
const originalDirectory = process.cwd();
const temporaryDirectory = fs.mkdtempSync(path.join(os.tmpdir(), 'campushire-tests-'));
process.chdir(temporaryDirectory);

const User = require('../models/User');
const Job = require('../models/Job');
const Application = require('../models/Application');
const Notification = require('../models/Notification');
const email = require('../services/emailService');

const submittedEmails = [];
for (const method of ['sendEmail', 'sendWelcomeEmail', 'sendApplicationStatusEmail', 'sendApplicationSubmittedEmail']) {
    mock.method(email, method, async (...args) => {
        if (method === 'sendApplicationSubmittedEmail') submittedEmails.push(args);
        return true;
    });
}

const app = require('../server');
const { uploadDir } = require('../middleware/uploadMiddleware');
const STUDENT = '64b0d9000000000000000001';
const OTHER = '64b0d9000000000000000002';
const ADMIN = '64b0d9000000000000000003';
const JOB = '64b0d9000000000000000004';
const APP = '64b0d9000000000000000005';
const NOTIFICATION = '64b0d9000000000000000006';

let server;
let baseUrl;
before(async () => {
    await new Promise((resolve, reject) => {
        server = app.listen(0, '127.0.0.1', resolve);
        server.once('error', reject);
    });
    baseUrl = 'http://127.0.0.1:' + server.address().port;
});

after(async () => {
    if (server) await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
    process.chdir(originalDirectory);
    fs.rmSync(temporaryDirectory, { recursive: true, force: true });
    mock.restoreAll();
});

function student(fields = {}) {
    return { _id: STUDENT, role: 'student', name: 'Test Student', email: 'student@example.invalid', cgpa: 8.0, profileComplete: true, resume: '', ...fields };
}

function userLookup(t, fields = {}) {
    t.mock.method(User, 'findById', async (id) =>
        String(id) === ADMIN ? student({ _id: ADMIN, role: 'admin' }) :
        String(id) === OTHER ? student({ _id: OTHER }) :
        String(id) === STUDENT ? student(fields) : null);
}

function jobLookup(t, fields = {}) {
    t.mock.method(Job, 'findById', async () => ({
        _id: JOB, status: 'active', deadline: new Date(Date.now() + 3600000),
        minCGPA: 7, jobTitle: 'Test Developer', companyName: 'Test Company', ...fields
    }));
}

function tokenFor(id = STUDENT, options = { expiresIn: '15m' }) {
    return jwt.sign({ id }, process.env.JWT_SECRET, options);
}

async function request(route, { method = 'GET', id, token, body, form, cookie } = {}) {
    const bearer = token ?? (id ? tokenFor(id) : undefined);
    const headers = {};
    if (bearer && !cookie) headers.Authorization = 'Bearer ' + bearer;
    if (cookie && bearer) headers.Cookie = 'token=' + bearer;
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    const response = await fetch(baseUrl + route, {
        method, headers, body: form ?? (body === undefined ? undefined : JSON.stringify(body))
    });
    const type = response.headers.get('content-type') ?? '';
    const data = type.includes('application/json') ? await response.json() : await response.text();
    return { status: response.status, headers: response.headers, data };
}

function populated(value) {
    return { populate() { return this; }, then(resolve, reject) { return Promise.resolve(value).then(resolve, reject); } };
}

test('health and not-found routes respond without a database connection', async () => {
    const health = await request('/health');
    assert.equal(health.status, 200);
    assert.equal(health.data.database, 'Disconnected');
    assert.equal((await request('/not-a-route')).status, 404);
});

test('missing, invalid and expired JWTs are refused', async () => {
    for (const token of [undefined, 'invalid-jwt', tokenFor(STUDENT, { expiresIn: -1 })]) {
        const response = await request('/api/auth/me', { token });
        assert.equal(response.status, 401);
        assert.equal(response.data.success, false);
    }
});

test('valid signed cookie JWT passes authentication', async t => {
    userLookup(t);
    const response = await request('/api/auth/me', { id: STUDENT, cookie: true });
    assert.equal(response.status, 200);
    assert.equal(response.data.user._id, STUDENT);
});

test('login validates credentials and returns an HttpOnly, SameSite=Strict JWT cookie', async t => {
    const hash = await bcrypt.hash('test-password', 4);
    t.mock.method(User, 'findOne', () => ({
        select: async () => ({
            ...student(), password: hash,
            comparePassword: (input) => bcrypt.compare(input, hash)
        })
    }));
    const invalid = await request('/api/auth/login', { method: 'POST', body: { email: 'student@example.invalid', password: 'incorrect' } });
    assert.equal(invalid.status, 401);
    const valid = await request('/api/auth/login', { method: 'POST', body: { email: 'student@example.invalid', password: 'test-password' } });
    assert.equal(valid.status, 200);
    assert.equal(valid.data.user.email, 'student@example.invalid');
    assert.equal('password' in valid.data.user, false);
    const cookie = valid.headers.get('set-cookie');
    assert.match(cookie, /HttpOnly/i);
    assert.match(cookie, /SameSite=Strict/i);
    const jwtToken = cookie.match(/token=([^;]+)/)[1];
    assert.equal(jwt.verify(jwtToken, process.env.JWT_SECRET).id, STUDENT);
});

test('signup validation rejects incomplete form before touching the model', async () => {
    const response = await request('/api/auth/signup', { method: 'POST', body: { email: 'student@example.invalid' } });
    assert.equal(response.status, 400);
});

test('student cannot delete notifications; admin can delete a valid notification', async t => {
    userLookup(t);
    const lookup = t.mock.method(Notification, 'findById', async id => ({ _id: id }));
    const remove = t.mock.method(Notification, 'findByIdAndDelete', async id => ({ _id: id }));
    const route = '/api/notifications/' + NOTIFICATION;
    assert.equal((await request(route, { method: 'DELETE', id: STUDENT })).status, 403);
    assert.equal(lookup.mock.callCount(), 0);
    assert.equal((await request(route, { method: 'DELETE', id: ADMIN })).status, 200);
    assert.equal(remove.mock.calls[0].arguments[0], NOTIFICATION);
});

test('notification admin endpoint rejects malformed IDs and handles missing notifications', async t => {
    userLookup(t);
    t.mock.method(Notification, 'findById', async () => null);
    assert.equal((await request('/api/notifications/not-an-id', { method: 'DELETE', id: ADMIN })).status, 400);
    assert.equal((await request('/api/notifications/' + NOTIFICATION, { method: 'DELETE', id: ADMIN })).status, 404);
});

test('job application rejects expired deadlines before inserting', async t => {
    userLookup(t);
    jobLookup(t, { deadline: new Date(Date.now() - 60000) });
    const create = t.mock.method(Application, 'create', async () => assert.fail('expired job inserted'));
    const response = await request('/api/applications', { method: 'POST', id: STUDENT, body: { jobId: JOB } });
    assert.equal(response.status, 400);
    assert.match(response.data.message, /deadline/i);
    assert.equal(create.mock.callCount(), 0);
});

test('job application rejects unmet CGPA requirement', async t => {
    userLookup(t, { cgpa: 5 });
    jobLookup(t);
    const response = await request('/api/applications', { method: 'POST', id: STUDENT, body: { jobId: JOB } });
    assert.equal(response.status, 400);
    assert.match(response.data.message, /CGPA/);
});

test('job application requires completed profile', async t => {
    userLookup(t, { profileComplete: false });
    jobLookup(t);
    const response = await request('/api/applications', { method: 'POST', id: STUDENT, body: { jobId: JOB } });
    assert.equal(response.status, 400);
    assert.match(response.data.message, /profile/i);
});

test('existing application returns HTTP 409 without inserting', async t => {
    userLookup(t);
    jobLookup(t);
    t.mock.method(Application, 'findOne', async () => ({ _id: APP }));
    const create = t.mock.method(Application, 'create', async () => assert.fail('duplicate inserted'));
    const response = await request('/api/applications', { method: 'POST', id: STUDENT, body: { jobId: JOB } });
    assert.equal(response.status, 409);
    assert.equal(create.mock.callCount(), 0);
});

test('successful job application stays accessible after creation and sends confirmation through mock', async t => {
    userLookup(t);
    jobLookup(t);
    t.mock.method(Application, 'findOne', async () => null);
    const application = { _id: APP, student: STUDENT, job: JOB, status: 'applied' };
    t.mock.method(Application, 'create', async value => ({ ...application, ...value }));
    t.mock.method(Application, 'findById', id => populated({ ...application, _id: id }));
    const baseline = submittedEmails.length;
    const response = await request('/api/applications', { method: 'POST', id: STUDENT, body: { jobId: JOB } });
    assert.equal(response.status, 201);
    assert.equal(response.data.application._id, APP);
    assert.equal(submittedEmails.length, baseline + 1);
});

test('race duplicate-key response is HTTP 409; one concurrent request succeeds', async t => {
    userLookup(t);
    jobLookup(t);
    t.mock.method(Application, 'findOne', async () => null);
    let created = false;
    const application = { _id: APP, student: STUDENT, job: JOB, status: 'applied' };
    t.mock.method(Application, 'create', async () => {
        if (created) throw Object.assign(new Error('Duplicate key'), { code: 11000 });
        created = true;
        return application;
    });
    t.mock.method(Application, 'findById', () => populated(application));
    const baseline = submittedEmails.length;
    const options = { method: 'POST', id: STUDENT, body: { jobId: JOB } };
    const responses = await Promise.all([request('/api/applications', options), request('/api/applications', options)]);
    assert.deepEqual(responses.map(r => r.status).sort((a, b) => a - b), [201, 409]);
    assert.equal(submittedEmails.length, baseline + 1);
});

test('application schema defines the compound unique index', () => {
    const index = Application.schema.indexes().find(([keys]) => keys.student === 1 && keys.job === 1);
    assert.equal(index?.[1].unique, true);
});

test('resume download rejects anonymous and unrelated users; owner/admin can access', async t => {
    const filename = 'resume_' + STUDENT + '_1700000000000.pdf';
    const file = path.join(uploadDir, filename);
    fs.writeFileSync(file, '%PDF-1.4\nTest-only fixture');
    t.after(() => fs.rmSync(file, { force: true }));
    userLookup(t, { resume: 'http://localhost/api/upload/resume/download/' + filename });
    const route = '/api/upload/resume/download/' + filename;
    assert.equal((await request(route)).status, 401);
    assert.equal((await request(route, { id: OTHER })).status, 403);
    for (const id of [STUDENT, ADMIN]) {
        const result = await request(route, { id });
        assert.equal(result.status, 200);
        assert.match(result.headers.get('content-type'), /application\/pdf/);
        assert.match(result.data, /^%PDF/);
    }
});

test('resume upload rejects disguised PDF content and removes temporary upload', async t => {
    userLookup(t);
    const form = new FormData();
    form.append('resume', new Blob(['not a pdf'], { type: 'application/pdf' }), 'fake.pdf');
    const beforeFiles = fs.readdirSync(uploadDir);
    const response = await request('/api/upload/resume', { method: 'POST', id: STUDENT, form });
    assert.equal(response.status, 400);
    assert.match(response.data.message, /Invalid PDF/i);
    assert.deepEqual(fs.readdirSync(uploadDir), beforeFiles);
});

test('resume upload rejects non-PDF file types at middleware', async t => {
    userLookup(t);
    const form = new FormData();
    form.append('resume', new Blob(['hello'], { type: 'text/plain' }), 'test.txt');
    const response = await request('/api/upload/resume', { method: 'POST', id: STUDENT, form });
    assert.equal(response.status, 400);
    assert.match(response.data.message, /Only PDF files/);
});

test('profile PUT cannot forge resume ownership', async t => {
    userLookup(t);
    const update = t.mock.method(User, 'findByIdAndUpdate', async () => student());
    const response = await request('/api/profile', { method: 'PUT', id: STUDENT, body: {
        name: 'Updated Name',
        resume: 'http://localhost/api/upload/resume/download/resume_' + OTHER + '_1700000000000.pdf'
    } });
    assert.equal(response.status, 200);
    assert.equal(update.mock.calls[0].arguments[1].name, 'Updated Name');
    assert.equal('resume' in update.mock.calls[0].arguments[1], false);
});

test('legacy forged resume reference cannot delete another user\'s file', async t => {
    const filename = 'resume_' + OTHER + '_1700000000001.pdf';
    const file = path.join(uploadDir, filename);
    fs.writeFileSync(file, '%PDF-1.4\nOwner fixture');
    t.after(() => fs.rmSync(file, { force: true }));
    userLookup(t, { resume: 'http://localhost/uploads/resumes/' + filename });
    t.mock.method(User, 'findByIdAndUpdate', async () => student({ resume: '' }));
    const response = await request('/api/upload/resume', { method: 'DELETE', id: STUDENT });
    assert.equal(response.status, 200);
    assert.equal(fs.existsSync(file), true);
});

test('valid legacy owned resume remains downloadable and deleted through protected endpoint', async t => {
    const filename = 'resume_' + STUDENT + '_1700000000002.PDF';
    const file = path.join(uploadDir, filename);
    fs.writeFileSync(file, '%PDF-1.4\nLegacy fixture');
    t.after(() => fs.rmSync(file, { force: true }));
    userLookup(t, { resume: 'http://localhost/uploads/resumes/' + filename });
    t.mock.method(User, 'findByIdAndUpdate', async () => student({ resume: '' }));
    const download = await request('/api/upload/resume/download/' + filename, { id: STUDENT });
    assert.equal(download.status, 200);
    assert.equal((await request('/api/upload/resume', { method: 'DELETE', id: STUDENT })).status, 200);
    assert.equal(fs.existsSync(file), false);
});
