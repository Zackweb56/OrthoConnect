import Pusher from "pusher";

let client;

function getPusher() {
  const config = {
    appId: process.env.PUSHER_APP_ID,
    key: process.env.NEXT_PUBLIC_PUSHER_KEY,
    secret: process.env.PUSHER_SECRET,
    cluster: process.env.NEXT_PUBLIC_PUSHER_CLUSTER,
  };
  const missing = Object.entries(config)
    .filter(([, value]) => !value)
    .map(([name]) => name);
  if (missing.length) {
    throw new Error(`Missing Pusher environment variables: ${missing.join(", ")}`);
  }

  client ??= new Pusher({ ...config, useTLS: true });
  return client;
}

export async function broadcastToClinic(clinicId, event, data) {
  await getPusher().trigger(`clinic-${clinicId}`, event, data);
}
