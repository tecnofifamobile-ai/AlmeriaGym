import {exigirPermiso} from '@/lib/autorizacion/server';
import 'server-only';
import { gunzipSync } from 'node:zlib';
import { createClient } from '@/lib/supabase/server';
import { photoAccess } from '@/lib/whatsapp/photo-access';
import type { PanelSnapshot, VerificationApproval, WhatsAppCategory } from '@/lib/whatsapp/panel-types';

const unpack = (value: string) => JSON.parse(gunzipSync(Buffer.from(value,'base64'), { maxOutputLength: 2 * 1024 * 1024 }).toString('utf8'));

export class WhatsAppPanelRepository {
  static async read(): Promise<PanelSnapshot | null> {
    await exigirPermiso("whatsapp.ver");
    const client = await createClient();
    const { data, error } = await client.from('whatsapp_panel').select('heartbeat,status_gzip,data_gzip').eq('id','principal').maybeSingle();
    if (error) throw error;
    if (!data) return null; // RLS restricts the private panel to its configured owner.
    const status = data.status_gzip ? unpack(data.status_gzip) : { connected:false,enabled:false,syncMissing:false,error:'',listenerReady:false,pending:[],results:[],mappings:{},targets:{} };
    const body = data.data_gzip ? unpack(data.data_gzip) : { profiles:[],reports:{} };
    const { data: commands, error: commandError } = await client.from('whatsapp_panel_commands')
      .select('id,action,category,status,error,created_at').order('created_at',{ascending:false}).limit(5);
    if (commandError) throw commandError;
    const secret = process.env.WHATSAPP_PHOTO_SECRET || '';
    // Keep avatars stable between polls instead of downloading them every fifteen seconds.
    const photoClock = Math.floor(Date.now()/300000)*300000;
    return { heartbeat:data.heartbeat,status, reports:body.reports,commands:commands || [],profiles:body.profiles.map((profile: PanelSnapshot['profiles'][number]) => ({...profile,
      foto: profile.tieneFoto && secret ? '/api/whatsapp/avatar?'+new URLSearchParams({ id:profile.id,
        ...Object.fromEntries(Object.entries(photoAccess(profile.id,secret,photoClock)).map(([key,value])=>[key,String(value)])) }) : null,
    })) };
  }

  static async request(action: 'refresh' | 'connect' | 'preview' | 'apply', userId: string, category?: WhatsAppCategory, payload?: VerificationApproval) {
    await exigirPermiso(action==='connect'?'whatsapp.vincular':action==='preview'?'whatsapp.verificar':action==='apply'?'whatsapp.aplicar':'whatsapp.actualizar');
    const client = await createClient();
    let target: string | undefined;
    if (action === 'preview' || action === 'apply') {
      const panel = await this.read();
      target = category && panel?.status.targets[category] || undefined;
      if (!category || !target || panel?.status.safetyVersion !== 3 || !panel.heartbeat || Date.now()-Date.parse(panel.heartbeat)>120000) throw new Error('Servicio o grupo no disponible');
      if (action === 'apply') {
        const plan = panel.status.verifications?.find(p=>p.id===payload?.planId && p.category===category);
        if (panel.status.inspectionOnly || !panel.status.connected || !panel.status.enabled || !plan || plan.status!=='preview' || plan.block || !plan.expiresAt || plan.expiresAt<=Date.now() || payload?.fingerprint!==plan.fingerprint) throw new Error('Plan caducado o servicio en revisión');
      }
    }
    const { data, error } = await client.from('whatsapp_panel_commands').insert({action,requester_id:userId,
      ...(['preview','apply'].includes(action) ? { category, target } : {}),...(action==='apply'?{payload}:{})}).select('id').single();
    if (error?.code === '23505') {
      let lookup=client.from('whatsapp_panel_commands').select('id').eq('action',action).in('status',['pending','processing']);
      lookup=category ? lookup.eq('category',category) : lookup.is('category',null);
      const {data:existing,error:lookupError}=await lookup.order('created_at',{ascending:false}).limit(1).maybeSingle();
      if(lookupError || !existing) throw error;
      return {queued:true,id:existing.id}; // Keep the same preview id on repeated clicks.
    }
    if (error) throw error;
    return { queued:true,id:data.id };
  }
}
