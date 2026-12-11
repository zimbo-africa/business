import type { Payment } from "@/types/payment";

export function PendingSaleNotice({ previous, pending, error, onView, onCancel }: { previous: Payment; pending: boolean; error: string; onView: () => void; onCancel: () => void }) {
  const buttonStyle = { borderRadius: 10, padding: '10px 16px', fontWeight: 700, fontSize: 14, lineHeight: '1.45', cursor: pending ? 'not-allowed' : 'pointer' } as const;
  return <section style={{minHeight:360, background:'#F4F4FF', padding:'22px 26px', display:'flex', flexDirection:'column', justifyContent:'center', gap:12, color:'#34345A', font:'14px/1.45 Inter, system-ui, sans-serif'}}>
    <div role="alert" style={{background:'#FEF3C7',color:'#78350F',padding:'10px 12px',borderRadius:10,fontSize:13}}><b>Há uma venda aguardando pagamento neste PDV</b> ({previous.description.replace(/^Venda /,'')}, {new Intl.NumberFormat('pt-BR',{style:'currency',currency:previous.currency}).format(previous.amount/100)}). Conclua ou cancele antes de iniciar outro pagamento.</div>
    <div style={{display:'flex',flexWrap:'wrap',gap:10}}><button type="button" disabled={pending} style={{...buttonStyle,border:0,background:'#0300FF',color:'#fff'}} onClick={onView}>Ver pagamento em andamento</button><button type="button" disabled={pending} style={{...buttonStyle,border:'1px solid #F5C2C2',background:'#fff',color:'#DC2626'}} onClick={onCancel}>Cancelar a anterior</button></div>
    {error && <p role="alert" style={{color:'#DC2626'}}>{error}</p>}
  </section>;
}
