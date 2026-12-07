const { default: makeWASocket, useMultiFileAuthState, DisconnectReason, fetchLatestBaileysVersion } = require('@whiskeysockets/baileys');
const express = require('express');
const pino = require('pino');
const config = require('./config');
const app = express();
app.use(express.json());
let sock;
let pairCode = "";
let isConnected = false;

app.get('/', (req, res) => {
  res.send(`<h1>${config.botName} is ${isConnected ? 'ONLINE ✅' : 'OFFLINE ❌'}</h1><p>Pair Code: <b>${pairCode || 'Click Get Pair Code'}</b></p><a href="/pair"><button>Get Pair Code</button></a>`);
});

app.get('/pair', async (req, res) => {
  if (!sock) return res.send('Bot not started yet, wait 10 sec and refresh');
  try {
    pairCode = await sock.requestPairingCode(config.ownerNumber);
    res.send(`<h1>Your Pair Code: ${pairCode}</h1><p>Go to WhatsApp > Linked Devices > Link with phone number > Enter this code</p>`);
  } catch(e){ res.send('Error: '+e.message); }
});

async function startBot(){
  const { state, saveCreds } = await useMultiFileAuthState('session');
  const { version } = await fetchLatestBaileysVersion();
  sock = makeWASocket({ version, logger: pino({level:'silent'}), printQRInTerminal: false, auth: state, browser: [config.botName, 'Chrome', '1.0'] });
  sock.ev.on('creds.update', saveCreds);
  sock.ev.on('connection.update', (u) => {
    const { connection, lastDisconnect } = u;
    if(connection === 'close'){
      const shouldReconnect = lastDisconnect?.error?.output?.statusCode !== DisconnectReason.loggedOut;
      if(shouldReconnect) startBot();
    } else if(connection === 'open'){ isConnected = true; console.log('GENIUSBOT CONNECTED ✅'); }
  });
  sock.ev.on('messages.upsert', async ({messages}) => {
    for(let m of messages){
      try{
        const from = m.key.remoteJid;
        if(from === 'status@broadcast'){
          if(config.autoViewStatus) await sock.readMessages([m.key]);
          if(config.autoLikeStatus) await sock.sendMessage(from, { react: { text: '❤️', key: m.key } });
        }
        if(m.message?.viewOnceMessageV2 && config.antiViewOnce){
          let msg = m.message.viewOnceMessageV2.message;
          await sock.sendMessage(config.ownerNumber+'@s.whatsapp.net', { text: '🔓 Anti-ViewOnce: Someone sent viewonce' });
          if(msg?.imageMessage) await sock.sendMessage(config.ownerNumber+'@s.whatsapp.net', { image: { url: msg.imageMessage.url }, caption: 'ViewOnce Image Recovered' });
        }
        let text = m.message?.conversation || m.message?.extendedTextMessage?.text || "";
        if(text === '.ping') await sock.sendMessage(from, { text: 'GENIUSBOT V2 Online ✅ Speed: Fast' });
        if(text === '.menu') await sock.sendMessage(from, { text: `*GENIUSBOT MENU*\n.ping - Check bot\n.menu - Menu\n.owner - Owner\n\nOwner: ${config.ownerNumber}` });
        if(text === '.owner') await sock.sendMessage(from, { text: `Owner: +${config.ownerNumber}` });
      }catch(e){ console.log(e); }
    }
  });
  sock.ev.on('messages.delete', async (del) => {
    if(!config.antiDelete) return;
    console.log('Anti-Delete Triggered', del);
  });
}
startBot();
app.listen(3000, ()=> console.log('Server on 3000'));
