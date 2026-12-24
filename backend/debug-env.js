const fs = require('fs');
const path = require('path');
const envPath = path.join(__dirname, '.env');
console.log('Looking for .env at:', envPath);
console.log('Exists:', fs.existsSync(envPath));
if (fs.existsSync(envPath)) {
    const content = fs.readFileSync(envPath, 'utf8');
    console.log('=== .env content ===');
    console.log(content);
    console.log('=== end ===');
    content.split('\n').forEach((line, i) => {
        const eq = line.indexOf('=');
        if (eq > 0) {
            const key = line.substring(0, eq).trim();
            const val = line.substring(eq + 1).trim();
            console.log(`Line ${i}: key="${key}" val="${val}"`);
            process.env[key] = val;
        }
    });
}
console.log('Mongodb_URI =', process.env.Mongodb_URI);