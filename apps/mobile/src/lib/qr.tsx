import qrcode from 'qrcode-generator';
import { Platform } from 'react-native';
import * as Print from 'expo-print';
import Svg, { Path, Rect } from 'react-native-svg';
import { t } from './texts';

/** Karekodun açacağı sayfa. Adres belli olmadan karekod basılmaz: yanlış kod dükkanın duvarında kalır. */
const base = process.env.EXPO_PUBLIC_LINK_BASE?.replace(/\/+$/, '');
export const shopLink = (slug: string) => (base ? `${base}/book/${slug}` : null);

const INK = '#2B1C15', EDGE = 4; // kod her temada beyaz üstünde koyu kalır, kenar boşluğu okunması için şarttır
function shape(text: string) {
  const qr = qrcode(0, 'M');
  qr.addData(text);
  qr.make();
  const n = qr.getModuleCount();
  let d = '';
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (qr.isDark(y, x)) d += `M${x + EDGE} ${y + EDGE}h1v1h-1z`;
  return { size: n + EDGE * 2, d };
}
export function Qr({ text, size }: { text: string; size: number }) {
  const q = shape(text);
  return (
    <Svg width={size} height={size} viewBox={`0 0 ${q.size} ${q.size}`}>
      <Rect width={q.size} height={q.size} rx={EDGE} fill="#FFFFFF" />
      <Path d={q.d} fill={INK} />
    </Svg>
  );
}

const safe = (x: string) => x.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
/** Telefonun yazdırma ekranını açar; oradan PDF olarak da kaydedilir. */
export async function printQr(name: string, link: string) {
  const q = shape(link);
  const html = `<!doctype html><meta charset="utf-8"><title>${safe(name)}</title><style>@page{margin:20mm}body{font-family:sans-serif;text-align:center;color:${INK}}h1{font-size:34pt;margin:0 0 6mm}p{font-size:20pt;margin:6mm 0 0}</style><h1>${safe(name)}</h1><svg xmlns="http://www.w3.org/2000/svg" width="120mm" height="120mm" viewBox="0 0 ${q.size} ${q.size}"><path d="${q.d}" fill="${INK}"/></svg><p>${safe(t.printText)}</p>`;
  if (Platform.OS !== 'web') return void await Print.printAsync({ html });
  const w = window.open('', '_blank');
  w?.document.write(html); w?.document.close(); w?.print();
}
