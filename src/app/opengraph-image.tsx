import { ImageResponse } from 'next/og';

export const alt = 'Slotwise: online booking for small businesses (concept project)';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

const slots = ['09:00', '09:15', '09:30', '10:00', '10:15', '11:30', '13:00', '14:45'];

export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', background: '#141a2e', color: 'white', padding: 72, fontFamily: 'sans-serif' }}>
        <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', width: 620 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 16, fontSize: 40, fontWeight: 700 }}>
            <div style={{ width: 48, height: 48, borderRadius: 12, background: '#3b54d9' }} />
            Slotwise
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
            <div style={{ fontSize: 64, fontWeight: 700, lineHeight: 1.05 }}>Online booking for small businesses</div>
            <div style={{ fontSize: 28, color: '#cbd5e1' }}>Next.js · Supabase · Stripe subscriptions</div>
          </div>
          <div style={{ fontSize: 22, color: '#94a3b8' }}>Concept project by Cristian Costea — not a real business</div>
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', alignContent: 'center', gap: 16, marginLeft: 48, width: 380 }}>
          {slots.map((s, i) => (
            <div key={s} style={{ display: 'flex', justifyContent: 'center', width: 170, padding: '18px 0', borderRadius: 16, fontSize: 30,
              background: i === 3 ? '#3b54d9' : 'rgba(255,255,255,0.08)', border: i === 3 ? '2px solid #4f6bed' : '2px solid rgba(255,255,255,0.15)' }}>
              {s}
            </div>
          ))}
        </div>
      </div>
    ),
    size,
  );
}
