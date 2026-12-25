const User = require('../models/User');
const fs = require('fs');
const path = require('path');
const { validatePDFContent, uploadDir } = require('../middleware/uploadMiddleware');

// The generated filename embeds the authenticated uploader's MongoDB ObjectId.
// Validate the exact basename rather than trusting any URL supplied by a profile.
function resumeOwnerId(filename) {
    const match = typeof filename === 'string' && /^resume_([a-f0-9]{24})_\d+\.pdf$/i.exec(filename);
    return match ? match[1].toLowerCase() : null;
}

// Accept stored protected URLs as well as the legacy uploads path, but only for
// files whose embedded owner ID matches this user. Never unlink another user's file.
function ownedResumeFilename(user) {
    if (!user?.resume || !user?._id) return null;
    let pathname;
    try {
        pathname = new URL(user.resume, 'http://localhost').pathname;
    } catch {
        return null;
    }
    const match = /^\/(?:api\/upload\/resume\/download|uploads\/resumes)\/([^/]+)$/.exec(pathname);
    const filename = match?.[1];
    return resumeOwnerId(filename) === String(user._id).toLowerCase() ? filename : null;
}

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
            const oldFilename = ownedResumeFilename(user);
            if (oldFilename) {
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
        const filename = ownedResumeFilename(user);
        if (filename) {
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

        const ownerId = resumeOwnerId(filename);
        if (!ownerId) {
            return res.status(400).json({
                success: false,
                message: 'Invalid filename'
            });
        }

        const isOwner = ownerId === String(req.user._id).toLowerCase();
        const isAdmin = req.user.role === 'admin';
        if (!isOwner && !isAdmin) {
            return res.status(403).json({
                success: false,
                message: 'Access denied. You can only download your own resume.'
            });
        }

        // Ensure the exact uploaded file is still referenced by its real owner.
        const owner = await User.findById(ownerId);
        const filePath = path.join(uploadDir, filename);
        if (ownedResumeFilename(owner) !== filename || !fs.existsSync(filePath)) {
            return res.status(404).json({
                success: false,
                message: 'Resume file not found'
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