import { PageHeader } from '@/components/ui/PageHeader';
import { EmptyState } from '@/components/ui/EmptyState';
import { WhatsAppPanelRepository } from '@/repositories/WhatsAppPanelRepository';
import { WhatsAppPanel } from '@/components/whatsapp/WhatsAppPanel';

export const dynamic = 'force-dynamic';
export default async function WhatsAppPage() {
  const initial = await WhatsAppPanelRepository.read();
  if (!initial) return <div className="space-y-6">
    <PageHeader eyebrow="Grupos" title="WhatsApp" icon="groups" backHref="/grupos" />
    <section className="surface-card"><EmptyState icon="groups" title="Panel privado" description="Este panel está reservado a la cuenta que gestiona los grupos de WhatsApp." /></section>
  </div>;
  return <WhatsAppPanel initial={initial} />;
}
