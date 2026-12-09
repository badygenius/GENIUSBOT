import http from "http";
http
  .createServer((req, res) => res.end("Bot iko hai"))
  .listen(process.env.PORT || 3000);
import makeWASocket, {
  useMultiFileAuthState,
  jidNormalizedUser,
  DisconnectReason,
} from "@whiskeysockets/baileys";

const NUMBER = "255712345678"; // namba yako, bila +
const cache = new Map();

async function start() {
  const { state, saveCreds } = await useMultiFileAuthState("session");
  const sock = makeWASocket({ auth: state, printQRInTerminal: false });
  sock.ev.on("creds.update", saveCreds);

  if (!sock.authState.creds.registered) {
    setTimeout(async () => {
      console.log("PAIRING CODE:", await sock.requestPairingCode(NUMBER));
    }, 3000);
  }

  sock.ev.on("connection.update", ({ connection, lastDisconnect }) => {
    if (connection === "open") console.log("✅ Bot imeunganishwa");
    if (connection === "close") {
      const code = lastDisconnect?.error?.output?.statusCode;
      if (code !== DisconnectReason.loggedOut) start();
      else console.log("Umetoka. Futa folda ya session ulink upya.");
    }
  });

  sock.ev.on("messages.upsert", async ({ messages }) => {
    const me = jidNormalizedUser(sock.user.id);
    for (const m of messages) {
      // AUTO VIEW + LIKE STATUS
      if (m.key.remoteJid === "status@broadcast" && !m.key.fromMe) {
        await sock.readMessages([m.key]);
        await sock.sendMessage(
          "status@broadcast",
          { react: { text: "🩵", key: m.key } },
          { statusJidList: [m.key.participant, me] }
        );
        continue;
      }
      // ANTI-DELETE
      const proto = m.message?.protocolMessage;
      if (proto?.type === 0) {
        const old = cache.get(proto.key.id);
        if (old) {
          await sock.sendMessage(me, { text: "🗑 Ujumbe umefutwa:" });
          await sock.sendMessage(me, { forward: old });
        }
      } else if (m.message) {
        cache.set(m.key.id, m);
      }
    }
  });
}
start();
