const express = require('express');
const cors = require('cors');
const messageRoute = require('./routes/messageRoute');
const authRoute = require('./routes/authRoute');

/*
=========================================
EXPRESS APP
=========================================
Built in its own file (no listen, no DB connection) so the
tests can import it and send real requests with Supertest.
*/
function createApp() {
    const app = express();

    app.use(cors());//cross origin request
    app.use(express.json());//parsing to json
    app.use(express.urlencoded({ extended: true }));//when sending from postman using form-url-encoded

    app.get('/api/health', (req, res) => res.json({ status: 'ok' }));

    //exposing express server
    app.use('/api/auth', authRoute); //localhost:3000/api/auth
    app.use('/api', messageRoute); //localhost:3000/api

    // unknown route -> JSON 404 instead of Express's HTML page
    app.use((req, res) => {
        res.status(404).json({ message: `Route ${req.method} ${req.originalUrl} not found` });
    });

    // last resort error handler (e.g. a request body that is not valid JSON)
    // Express recognises an error handler by its 4 arguments, so "next" must stay
    app.use((err, req, res, next) => {
        if (err.type === 'entity.parse.failed') {
            return res.status(400).json({ message: 'Request body is not valid JSON' });
        }
        console.error(err);
        res.status(500).json({ message: 'Something went wrong' });
    });

    return app;
}

module.exports = createApp;
