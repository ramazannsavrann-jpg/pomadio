import { Linking, View } from 'react-native';
import { printQr, Qr, shopLink } from '../lib/qr';
import { useShop } from '../lib/session';
import { useSetup } from '../lib/setup';
import { t } from '../lib/texts';
import { Btn, Card, ErrorBox, Screen, Txt, useAction } from '../lib/ui';

/** Karekod: kurulumun son adımı, sonra Dükkan menüsünden de açılır. */
export default function SharePage() {
  const shop = useShop();
  const { step, next } = useSetup(5);
  const { busy, error, act } = useAction();
  const link = shopLink(shop.slug);
  return (
    <Screen back step={step} title={step ? t.readyTitle : t.myQr} sub={link ? t.qrSub : undefined}
      footer={<><ErrorBox text={error} />{step && <Btn title={t.toAgenda} busy={busy} onPress={() => act(next)} />}</>}>
      {link ? <>
        <View accessible accessibilityRole="image" accessibilityLabel={`${t.myQr}: ${link}`} style={{ alignItems: 'center', paddingTop: 10 }}>
          <Qr text={link} size={236} />
        </View>
        <Txt kind="h2" style={{ textAlign: 'center' }}>{shop.name}</Txt>
        {/* Uygulama mesaj atmaz: WhatsApp hazır metinle açılır, kime gideceğini dükkan sahibi seçer */}
        <Btn tone="plain" title={t.whatsapp} onPress={() => act(() => Linking.openURL(`https://wa.me/?text=${encodeURIComponent(t.shareText(shop.name, link))}`))} />
        <Btn tone="plain" title={t.print} onPress={() => act(() => printQr(shop.name, link))} />
      </> : <Card><Txt style={{ fontSize: 17, lineHeight: 25 }}>{t.qrLater}</Txt></Card>}
    </Screen>
  );
}
