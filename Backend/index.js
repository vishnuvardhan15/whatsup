const http = require('http');
const dotenv = require('dotenv');
const dbConnect = require('./connection');
const createApp = require('./app');
const initSocket = require('./socket');
dotenv.config();

// fail fast with a clear message instead of failing later on login
if (!process.env.MONGODB_URL || !process.env.JWT_SECRET) {
    console.error('Missing MONGODB_URL or JWT_SECRET. Copy .env.example to .env and fill it in.');
    process.exit(1);
}

const app = createApp();
const server = http.createServer(app);
initSocket(server, app);

dbConnect()//db connection
    .then(() => {
        server.listen(process.env.PORT || 3000, () => {
            console.log(`Server running on port ${process.env.PORT || 3000 }`);
        });
    })
    .catch(() => process.exit(1));
