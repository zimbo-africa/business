import { Button } from '@heroui/react';
import type { Payment } from "@/types/payment";

export function PendingSaleNotice({ previous, pending, error, onView, onCancel }: { previous: Payment; pending: boolean; error: string; onView: () => void; onCancel: () => void }) {
  const buttonStyle = { height: 'auto', minHeight: 0, boxShadow: 'none', borderRadius: 10, padding: '10px 16px', fontWeight: 700, fontSize: 14, lineHeight: '1.45', cursor: pending ? 'not-allowed' : 'pointer' } as const;
  return <section style={{minHeight:360, background:'#F4F4FF', padding:'22px 26px', display:'flex', flexDirection:'column', justifyContent:'center', gap:12, color:'#34345A', font:'14px/1.45 Inter, system-ui, -apple-system, "Segoe UI", sans-serif'}}>
    <div role="alert" style={{background:'#FEF3C7',color:'#78350F',padding:'10px 12px',borderRadius:10,fontSize:13,display:'flex',gap:10,alignItems:'flex-start'}}><span><b>Há uma venda aguardando pagamento neste PDV</b> ({previous.description.replace(/^Venda /,'')}, {new Intl.NumberFormat('pt-BR',{style:'currency',currency:previous.currency}).format(previous.amount/100).replace(/\u00a0/g, ' ')}). Conclua ou cancele antes de iniciar outro pagamento.</span></div>
    <div style={{display:'flex',flexWrap:'wrap',gap:10}}><Button isDisabled={pending} style={{...buttonStyle,border:0,background:'#0300FF',color:'#fff'}} onPress={onView}>Ver pagamento em andamento</Button><Button isDisabled={pending} style={{...buttonStyle,border:'1px solid #F5C2C2',background:'#fff',color:'#DC2626'}} onPress={onCancel}>{pending ? 'Cancelando...' : 'Cancelar a anterior'}</Button></div>
    {error && <p role="alert" style={{color:'#DC2626'}}>{error}</p>}
  </section>;
}
