import * as Location from 'expo-location';
import { router } from 'expo-router';
import { useState } from 'react';
import { Platform, View } from 'react-native';
import { useSession, useShop } from '../lib/session';
import { useSetup } from '../lib/setup';
import { run, supabase } from '../lib/supabase';
import { t } from '../lib/texts';
import { useC } from '../lib/theme';
import { Btn, Card, ErrorBox, Field, Icon, Screen, Txt, useAction } from '../lib/ui';

export default function AddressPage() {
  const C = useC();
  const shop = useShop();
  const { reload } = useSession();
  const { step, next } = useSetup(4);
  const [address, setAddress] = useState(shop.address ?? '');
  const [phone, setPhone] = useState(shop.phone ?? '');
  const [spot, setSpot] = useState(shop.lat != null && shop.lng != null ? { lat: shop.lat, lng: shop.lng } : null);
  const { busy, error, act } = useAction();
  const place = useAction();

  const save = () => act(async () => {
    await run(supabase.from('shops').update({ address: address.trim(), phone: phone.trim(), lat: spot?.lat ?? null, lng: spot?.lng ?? null }).eq('id', shop.id).select('id'));
    if (step) return next();
    await reload();
    router.back();
  });
  // Konum yalnız düğmeye basınca, bir kez alınır
  const locate = () => place.act(async () => {
    const { granted } = await Location.requestForegroundPermissionsAsync();
    if (!granted) throw new Error('location_denied');
    const weak = () => new Error('location_weak');
    const { coords } = await Promise.race([
      // tarayıcı eski konumu saklar, yeniden denemede tazesi istenir
      Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High, ...(Platform.OS === 'web' ? { maximumAge: 0 } : null) }).catch(() => { throw weak(); }),
      new Promise<never>((_, no) => setTimeout(() => no(weak()), 20_000)),
    ]);
    if ((coords.accuracy ?? 0) > 100) throw new Error('location_weak');
    setSpot({ lat: coords.latitude, lng: coords.longitude });
  });

  return (
    <Screen back step={step} title={step ? t.setupAddress : t.addressTitle} sub={t.addressSub}
      footer={<><ErrorBox text={error} /><Btn title={step ? t.next : t.save} busy={busy} disabled={!address.trim() || !phone.trim() || place.busy} onPress={save} /></>}>
      <Field label={t.address} value={address} onChangeText={setAddress} maxLength={300} multiline />
      <Field label={t.phone} value={phone} onChangeText={setPhone} keyboardType="phone-pad" autoComplete="tel" maxLength={24} />
      <Card style={{ marginTop: 8 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <Icon name={spot ? 'check' : 'pin'} color={C.star} />
          <Txt kind="h2" style={{ flex: 1 }}>{spot ? t.spotSaved : t.atShop}</Txt>
        </View>
        <Txt kind="soft">{spot ? t.spotSavedSub : t.atShopSub}</Txt>
        <ErrorBox text={place.error} />
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Btn small tone="plain" title={spot ? t.spotAgain : t.saveSpot} busy={place.busy} onPress={locate} style={{ backgroundColor: C.bg, minHeight: 50 }} />
          {spot && <Btn small tone="plain" title={t.spotRemove} onPress={() => setSpot(null)} style={{ minHeight: 50 }} />}
        </View>
      </Card>
    </Screen>
  );
}
