const express = require('express');
const router = express.Router();
const authMiddleware = require('../middleware/authMiddleware');
const { upload } = require('../middleware/uploadMiddleware');
const {
    uploadResume,
    deleteResume,
    getResume,
    downloadResume
} = require('../controllers/uploadController');

// ✅ Upload Resume
// POST /api/upload/resume
router.post(
    '/resume',
    authMiddleware,
    upload.single('resume'),
    uploadResume
);

// ✅ Get Resume Info
// GET /api/upload/resume
router.get(
    '/resume',
    authMiddleware,
    getResume
);

// ✅ Download Resume (Authenticated - owner or admin only)
// GET /api/upload/resume/download/:filename
router.get(
    '/resume/download/:filename',
    authMiddleware,
    downloadResume
);

// ✅ Delete Resume
// DELETE /api/upload/resume
router.delete(
    '/resume',
    authMiddleware,
    deleteResume
);

module.exports = router;