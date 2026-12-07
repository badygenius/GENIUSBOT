const { default: makeWASocket, useMultiFileAuthState, fetchLatestBaileysVersion, DisconnectReason } = require('@whiskeysockets/baileys');
const express = require('express');
const path = require('path');
const pino = require('pino');
const config = require('./config');

const app = express();
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

let sock = null;
let isConnected = false;

// Kuanzisha Bot
async function startBot() {
  const { state, saveCreds } = await useMultiFileAuthState('auth_info');
  const { version } = await fetchLatestBaileysVersion();

  sock = makeWASocket({
    version,
    auth: state,
    printQRInTerminal: false,
    logger: pino({ level: 'silent' }),
    browser: ['Genius Graphic', 'Chrome', '1.0.0'],
  });

  sock.ev.on('creds.update', saveCreds);

  sock.ev.on('connection.update', (update) => {
    const { connection, lastDisconnect } = update;
    if (connection === 'close') {
      isConnected = false;
      const shouldReconnect = lastDisconnect?.error?.output?.statusCode !== DisconnectReason.loggedOut;
      console.log('Connection closed, reconnecting...', shouldReconnect);
      if (shouldReconnect) startBot();
    } else if (connection === 'open') {
      isConnected = true;
      console.log('✅ Genius Graphic Bot Connected!');
    }
  });
}

startBot();

// Ukurasa wa mbele - Genius Graphic Design
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// API ya Pair Code - hii ndio inaitwa na website
app.get('/code', async (req, res) => {
  try {
    let number = req.query.number;
    if (!number) return res.json({ error: 'Weka namba!' });
    number = number.replace(/[^0-9]/g, '');

    if (!sock) {
      await startBot();
      return res.json({ error: 'Bot inawaka, jaribu tena baada ya sekunde 10' });
    }

    let code = await sock.requestPairingCode(number);
    res.json({ code: code });
  } catch (e) {
    console.log(e);
    res.json({ error: 'Imeshindwa, jaribu tena' });
  }
});

// Ili kuendana na ya zamani
app.get('/pair', async (req, res) => {
  res.redirect('/?number=' + (req.query.number || ''));
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Genius Graphic running on port ${PORT}`);
});
