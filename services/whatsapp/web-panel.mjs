import { gzipSync } from 'node:zlib';

const pack = value => gzipSync(Buffer.from(JSON.stringify(value))).toString('base64');

// Uses the existing query pool, not an additional connection or public VM port.
export function webPanel(sql) {
  let previousData, publishing = Promise.resolve();
  const write = fn => sql.begin('read write', fn);
  return {
    recover() {
      return write(tx=>tx`update public.whatsapp_panel_commands set status='error',finished_at=now(),error='El servicio se reinició. Vuelve a solicitar la revisión; no se repite ninguna orden.' where status='processing'`);
    },
    publish(status, data) {
      publishing = publishing.catch(() => {}).then(async () => {
        const encoded = pack(data);
        const statusEncoded = pack(status);
        await write(async tx => {
          if (encoded !== previousData) {
            await tx`update public.whatsapp_panel set heartbeat=now(),status_gzip=${statusEncoded},data_gzip=${encoded} where id='principal'`;
          } else {
            await tx`update public.whatsapp_panel set heartbeat=now(),status_gzip=${statusEncoded} where id='principal'`;
          }
        });
        previousData = encoded;
      });
      return publishing;
    },
    async claim() {
      const [candidate] = await sql`select id,status,created_at from public.whatsapp_panel_commands
        where status in ('pending','processing') order by created_at limit 1`;
      if (!candidate) return;
      return write(async tx => {
        // Never replay an ambiguous connect after a restart. Refresh is harmless to request again.
        if (Date.now()-new Date(candidate.created_at).getTime() > 180000) {
          await tx`update public.whatsapp_panel_commands set status='error',finished_at=now(),error='La solicitud caducó; vuelve a solicitarla.' where id=${candidate.id}`;
          return;
        }
        if (candidate.status === 'processing') return;
        const [command] = await tx`update public.whatsapp_panel_commands set status='processing'
          where id=(select id from public.whatsapp_panel_commands where id=${candidate.id} and status='pending' for update skip locked)
          returning id,action,category,target,created_at,payload`;
        return command;
      });
    },
    finish(id, error = null) {
      return write(tx => tx`update public.whatsapp_panel_commands set status=${error ? 'error' : 'completed'},finished_at=now(),error=${error} where id=${id}`);
    },
    cleanup() {
      return write(tx => tx`delete from public.whatsapp_panel_commands where status in ('completed','error') and created_at < now()-interval '1 day'`);
    },
  };
}
