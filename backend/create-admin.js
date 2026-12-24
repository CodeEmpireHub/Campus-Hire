const mongoose = require('mongoose');
const User = require('./models/User');
const fs = require('fs');
const path = require('path');

// Read .env manually (dotenv@17 compatibility)
const envPath = path.join(__dirname, '.env');
if (fs.existsSync(envPath)) {
    fs.readFileSync(envPath, 'utf8').split('\n').forEach(line => {
        const eq = line.indexOf('=');
        if (eq > 0) {
            process.env[line.substring(0, eq).trim()] = line.substring(eq + 1).trim();
        }
    });
}

const createAdmin = async () => {
    try {
        await mongoose.connect(process.env.Mongodb_URI);
        console.log('✅ Database Connected');

        // Check if admin already exists
        const existingAdmin = await User.findOne({ role: 'admin' });
        if (existingAdmin) {
            console.log(`✅ Admin already exists: ${existingAdmin.name} (${existingAdmin.email})`);
            await mongoose.connection.close();
            process.exit(0);
        }

        // Create admin user
        const admin = await User.create({
            name: 'Admin User',
            email: 'admin@campushire.com',
            password: 'admin123',
            role: 'admin',
            phone: '9999999999',
            branch: 'CSE',
            batch: '2025',
            collegeName: 'Campus College',
            cgpa: 8.5,
            profileComplete: true
        });

        console.log(`✅ Admin created successfully:`);
        console.log(`   Name: ${admin.name}`);
        console.log(`   Email: ${admin.email}`);
        console.log(`   Password: admin123`);
        console.log(`   Role: ${admin.role}`);

        await mongoose.connection.close();
        console.log('✅ Database Connection Closed');
        process.exit(0);
    } catch (error) {
        console.error('❌ Error:', error.message);
        process.exit(1);
    }
};

createAdmin();