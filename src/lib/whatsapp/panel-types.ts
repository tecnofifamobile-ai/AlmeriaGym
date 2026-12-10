export const WHATSAPP_CATEGORIES = {
  'escuela-mj': 'Escuela martes y jueves',
  'escuela-lx': 'Escuela lunes y miércoles',
  'escuela-v': 'Escuela viernes',
  temporada: 'Acro Temporada / Club',
} as const;
export type WhatsAppCategory = keyof typeof WHATSAPP_CATEGORIES;
export type Assignment = { grupo: string; horario: { dia: string; inicio: string; fin: string }[] };
export type PanelContact = { telefono: string; comun: boolean; altaAutomatica?: boolean; referencia?: string; asignaciones: Assignment[]; presente?: boolean; retiradaBloqueada?: string; otroGrupo?: boolean; reincorporacionManual?: boolean };
export type VerificationJob = {phone: string; status: string; reason?: string; blocked?: string; date?: string; manual?: boolean};
export type VerificationPlan = {id: string; version?: number; category: WhatsAppCategory; requestedAt: string; status: string; reason?: string; jobs: VerificationJob[];
  additions?: VerificationJob[]; preserved?: {phone:string;reason:string}[]; fingerprint?:string; expiresAt?:number; readingAt?:number; block?:string; removalBlock?:string; removalLimit?:number};
export type VerificationApproval = {planId:string;fingerprint:string;additions:string[];removals:string[];confirmRemovals:boolean;confirmAdditions?:boolean};
export type PanelProfile = { id: string; nombre: string; telefono: string; telefonoSecundario?: string | null; activo: boolean; foto?: string | null; tieneFoto?: boolean; grupos: string[]; asignaciones: Assignment[] };
export type PanelReport = {
  whatsapp: string; fecha: string; whatsappAt?: string; stale?: boolean; complete: boolean; unresolved: number; total: number;
  presentes: PanelContact[]; extras: PanelContact[]; faltan: PanelContact[] | null; protegidos: PanelContact[]; avisos: string[];
  sinTelefono?: {grupo:string;alumno?:string}[];
};
export type PanelSnapshot = {
  heartbeat: string | null;
  status: {
    connected: boolean; enabled: boolean; inspectionOnly?: boolean; invitationsEnabled?:boolean; safetyVersion?: number; syncMissing: boolean; error: string; listenerReady: boolean;
    qr?: string | null; qrAt?: string | null; profilesAt: string | null; lastRead: string | null;
    mappings: Partial<Record<WhatsAppCategory,string | null>>; targets: Partial<Record<WhatsAppCategory,string | null>>;
    pending: { key: string; status: string; reason?: string }[];
    results: { key: string; date: string; status: string }[];
    permissions?: Partial<Record<WhatsAppCategory,{target: string; admin: boolean | null; checkedAt: string}>>;
    verifications?: VerificationPlan[];
    departures?: {id:string;phone?:string;category?:WhatsAppCategory;status:string;reason:string;date:string}[];
  };
  profiles: PanelProfile[];
  reports: Partial<Record<WhatsAppCategory,PanelReport>>;
  commands: { id: string; action: string; category?: WhatsAppCategory | null; status: string; error?: string | null; created_at: string }[];
};
