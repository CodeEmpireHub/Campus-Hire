const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { promisify } = require('util');
const stream = require('stream');
const pipeline = promisify(stream.pipeline);

// PDF magic bytes: %PDF
const PDF_MAGIC_BYTES = Buffer.from([0x25, 0x50, 0x44, 0x46]);

// ✅ Upload folder create karo agar nahi hai
const uploadDir = 'uploads/resumes';
if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
    console.log('✅ Upload directory created:', uploadDir);
}

// ✅ Validate PDF content by reading magic bytes (not just extension/MIME)
const validatePDFContent = async (filePath) => {
    return new Promise((resolve, reject) => {
        const fd = fs.openSync(filePath, 'r');
        const headerBuf = Buffer.alloc(4);
        try {
            fs.readSync(fd, headerBuf, 0, 4, 0);
            const isPDF = headerBuf[0] === 0x25 &&
                          headerBuf[1] === 0x50 &&
                          headerBuf[2] === 0x44 &&
                          headerBuf[3] === 0x46;
            fs.closeSync(fd);
            if (isPDF) {
                resolve(true);
            } else {
                resolve(false);
            }
        } catch (err) {
            try { fs.closeSync(fd); } catch (_) {}
            reject(err);
        }
    });
};

// ✅ Storage Configuration
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, uploadDir);
    },
    filename: (req, file, cb) => {
        // Unique filename: userId_timestamp.pdf
        const uniqueName = `resume_${req.user._id}_${Date.now()}${path.extname(file.originalname)}`;
        cb(null, uniqueName);
    }
});

// ✅ File Filter - Sirf PDF allow karo (check extension + MIME type first)
const fileFilter = (req, file, cb) => {
    const allowedTypes = ['application/pdf'];
    const allowedExtensions = ['.pdf'];
    const fileExt = path.extname(file.originalname).toLowerCase();

    if (allowedTypes.includes(file.mimetype) && allowedExtensions.includes(fileExt)) {
        cb(null, true); // ✅ Allow (content verified later in uploadResume)
    } else {
        cb(new Error('Only PDF files are allowed!'), false); // ❌ Reject
    }
};

// ✅ Multer Upload Config
const upload = multer({
    storage: storage,
    fileFilter: fileFilter,
    limits: {
        fileSize: 5 * 1024 * 1024 // 5MB max
    }
});

module.exports = { upload, validatePDFContent, uploadDir };