import { NextResponse } from 'next/server';
import {PermisoDenegado} from '@/lib/autorizacion/server';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { WhatsAppPanelRepository } from '@/repositories/WhatsAppPanelRepository';

export const dynamic = 'force-dynamic';
const headers = { 'Cache-Control':'private, no-store', 'X-Content-Type-Options':'nosniff', 'Referrer-Policy':'no-referrer' };
const send = (body: unknown, status = 200) => NextResponse.json(body,{status,headers});
async function user() { const client = await createClient(); const {data,error} = await client.auth.getUser(); return error ? null : data.user; }

export async function GET() {
  if (!await user()) return send({error:'Inicia sesión en AcroStella.'},401);
  try {
    const data = await WhatsAppPanelRepository.read();
    return data ? send(data) : send({error:'Este panel privado no está habilitado para tu cuenta.'},403);
  } catch(error) { return error instanceof PermisoDenegado?send({error:error.message},403):send({error:'No se pudo cargar el panel. Inténtalo de nuevo.'},503); }
}

export async function POST(request: Request) {
  const current = await user();
  if (!current) return send({error:'Inicia sesión en AcroStella.'},401);
  if (request.headers.get('origin') !== new URL(request.url).origin || !request.headers.get('content-type')?.startsWith('application/json')) return send({error:'Petición no autorizada.'},403);
  try {
    const raw = await request.text();
    if (raw.length > 4096) return send({error:'Petición demasiado grande.'},413);
    const input = z.discriminatedUnion('action',[
      z.object({action:z.enum(['refresh','connect'])}).strict(),
      z.object({action:z.literal('preview'),category:z.enum(['escuela-mj','escuela-lx','escuela-v','temporada'])}).strict(),
      z.object({action:z.literal('apply'),category:z.enum(['escuela-mj','escuela-lx','escuela-v','temporada']),payload:z.object({
        planId:z.uuid(),fingerprint:z.string().regex(/^[a-f0-9]{64}$/),additions:z.array(z.string().regex(/^\d{8,15}$/)).max(3),
        removals:z.array(z.string().regex(/^\d{8,15}$/)).max(3),confirmRemovals:z.boolean(),confirmAdditions:z.boolean().optional(),
      }).strict()}).strict(),
    ]).safeParse(JSON.parse(raw));
    if (!input.success) return send({error:'Acción no válida.'},400);
    if (!await WhatsAppPanelRepository.read()) return send({error:'Este panel privado no está habilitado para tu cuenta.'},403);
    return send(await WhatsAppPanelRepository.request(input.data.action,current.id,'category' in input.data ? input.data.category : undefined,'payload' in input.data ? input.data.payload : undefined),202);
  } catch(error) { return error instanceof PermisoDenegado?send({error:error.message},403):send({error:'No se pudo enviar la solicitud. Inténtalo de nuevo.'},503); }
}
