import { router } from 'expo-router';
import { useState } from 'react';
import { useSession, useShop } from '../lib/session';
import { run, supabase } from '../lib/supabase';
import { t } from '../lib/texts';
import { Btn, ErrorBox, Field, Screen, useAction } from '../lib/ui';

export default function AddressPage() {
  const shop = useShop();
  const { reload } = useSession();
  const [address, setAddress] = useState(shop.address ?? '');
  const [phone, setPhone] = useState(shop.phone ?? '');
  const { busy, error, act } = useAction();
  const save = () => act(async () => {
    await run(supabase.from('shops').update({ address: address.trim() || null, phone: phone.trim() || null }).eq('id', shop.id).select('id'));
    await reload();
    router.back();
  });
  return (
    <Screen back title={t.addressTitle} sub={t.addressSub} footer={<><ErrorBox text={error} /><Btn title={t.save} busy={busy} onPress={save} /></>}>
      <Field label={t.address} value={address} onChangeText={setAddress} maxLength={300} multiline />
      <Field label={t.phone} value={phone} onChangeText={setPhone} keyboardType="phone-pad" maxLength={24} />
    </Screen>
  );
}
