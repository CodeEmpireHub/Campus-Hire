const express = require('express');
const router = express.Router();

const {
    createJob, getAllJobs, getSingleJob,
    updateJob, deleteJob, getAdminAllJobs
} = require('../controllers/jobController');

const authMiddleware = require('../middleware/authMiddleware');
const adminMiddleware = require('../middleware/adminMiddleware');

// ===== Admin Routes =====
router.get('/admin/all', authMiddleware, adminMiddleware, getAdminAllJobs);

// ===== Public Routes =====
router.get('/', getAllJobs);         // ✅ Public - no auth needed
router.get('/:id', getSingleJob);    // ✅ Public - no auth needed

// ===== Admin Only =====
router.post('/', authMiddleware, adminMiddleware, createJob);
router.put('/:id', authMiddleware, adminMiddleware, updateJob);
router.delete('/:id', authMiddleware, adminMiddleware, deleteJob);

module.exports = router;