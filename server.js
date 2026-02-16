const express = require('express');
const http = require('http');
const { Server } = require("socket.io");
const { runSurvey } = require('./run');
// const opn = require('opn'); // Removed unused dependency

const app = express();
const server = http.createServer(app);
const io = new Server(server);

// Serve static files from 'public' directory
app.use(express.static('public'));
app.use(express.json());

io.on('connection', (socket) => {
    console.log('Client connected');

    socket.on('start-survey', async (config) => {
        console.log('Received start-survey:', config);
        try {
            await runSurvey(config, socket);
            socket.emit('survey-completed');
        } catch (error) {
            console.error('Error running survey:', error);
            socket.emit('log', { type: 'error', message: error.message });
            socket.emit('survey-error', error.message);
        }
    });

    socket.on('disconnect', () => {
        console.log('Client disconnected');
    });
});

const PORT = 3000;
server.listen(PORT, () => {
    console.log(`Server running at http://localhost:${PORT}`);
    console.log(`Open http://localhost:${PORT} in your browser to control the bot.`);
});
