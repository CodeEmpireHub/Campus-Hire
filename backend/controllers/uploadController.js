const User = require('../models/User');
const fs = require('fs');
const path = require('path');
const { validatePDFContent, uploadDir } = require('../middleware/uploadMiddleware');

// ✅ Helper: prevent path traversal - ensure filename is safe
const isSafeFilename = (filename) => {
    return /^[a-zA-Z0-9_.-]+$/.test(filename) && !filename.includes('..');
};

// ✅ Build safe file path
const getResumeFilePath = (filename) => {
    if (!isSafeFilename(filename)) {
        return null;
    }
    return path.join(uploadDir, filename);
};

// ✅ Upload Resume
exports.uploadResume = async (req, res) => {
    try {
        // File upload hua ya nahi check
        if (!req.file) {
            return res.status(400).json({
                success: false,
                message: 'Please select a PDF file to upload'
            });
        }

        // ✅ Validate actual PDF content (magic bytes), not just extension/MIME
        const isValidPDF = await validatePDFContent(req.file.path);
        if (!isValidPDF) {
            fs.unlinkSync(req.file.path);
            return res.status(400).json({
                success: false,
                message: 'Invalid PDF file. Please upload a valid PDF document.'
            });
        }

        // File URL banao (points to authenticated download endpoint)
        const resumeUrl = `${req.protocol}://${req.get('host')}/api/upload/resume/download/${req.file.filename}`;

        // ✅ Purana resume delete karo (if exists)
        const user = await User.findById(req.user._id);

        if (user.resume) {
            const oldFilename = user.resume.split('/download/')[1];
            if (oldFilename && isSafeFilename(oldFilename)) {
                const oldFilePath = path.join(uploadDir, oldFilename);
                if (fs.existsSync(oldFilePath)) {
                    fs.unlinkSync(oldFilePath);
                    console.log('✅ Old resume deleted:', oldFilename);
                }
            }
        }

        // ✅ Database update karo
        const updatedUser = await User.findByIdAndUpdate(
            req.user._id,
            { resume: resumeUrl },
            { new: true }
        );

        res.status(200).json({
            success: true,
            message: 'Resume uploaded successfully!',
            resumeUrl: resumeUrl,
            user: updatedUser
        });

    } catch (error) {
        // ✅ Error pe uploaded file delete karo
        if (req.file) {
            const filePath = path.join(uploadDir, req.file.filename);
            if (fs.existsSync(filePath)) {
                fs.unlinkSync(filePath);
            }
        }

        res.status(500).json({
            success: false,
            message: error.message
        });
    }
};

// ✅ Delete Resume
exports.deleteResume = async (req, res) => {
    try {
        const user = await User.findById(req.user._id);

        if (!user.resume) {
            return res.status(400).json({
                success: false,
                message: 'No resume found to delete'
            });
        }

        // File delete karo
        const filename = user.resume.split('/download/')[1];
        if (filename && isSafeFilename(filename)) {
            const filePath = path.join(uploadDir, filename);
            if (fs.existsSync(filePath)) {
                fs.unlinkSync(filePath);
            }
        }

        // Database update karo
        await User.findByIdAndUpdate(
            req.user._id,
            { resume: '' },
            { new: true }
        );

        res.status(200).json({
            success: true,
            message: 'Resume deleted successfully'
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
};

// ✅ Get Resume
exports.getResume = async (req, res) => {
    try {
        const user = await User.findById(req.user._id).select('resume name');

        res.status(200).json({
            success: true,
            resume: user.resume || null,
            name: user.name
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
};

// ✅ Download Resume (Authenticated - owner or admin only)
exports.downloadResume = async (req, res) => {
    try {
        const { filename } = req.params;

        // Prevent path traversal
        if (!isSafeFilename(filename)) {
            return res.status(400).json({
                success: false,
                message: 'Invalid filename'
            });
        }

        const filePath = path.join(uploadDir, filename);

        // Check file exists
        if (!fs.existsSync(filePath)) {
            return res.status(404).json({
                success: false,
                message: 'Resume file not found'
            });
        }

        // Find the user who owns this resume
        const user = await User.findOne({ resume: { $regex: filename } });

        // Allow access if: user owns the resume, OR user is admin
        const isOwner = user && user._id.toString() === req.user._id.toString();
        const isAdmin = req.user.role === 'admin';

        if (!isOwner && !isAdmin) {
            return res.status(403).json({
                success: false,
                message: 'Access denied. You can only download your own resume.'
            });
        }

        // Set headers for PDF
        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', `inline; filename="${filename}"`);
        res.setHeader('X-Content-Type-Options', 'nosniff');

        // Stream the file
        const fileStream = fs.createReadStream(filePath);
        fileStream.pipe(res);

        fileStream.on('error', (err) => {
            console.error('File stream error:', err.message);
            res.status(500).json({
                success: false,
                message: 'Error reading resume file'
            });
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
};