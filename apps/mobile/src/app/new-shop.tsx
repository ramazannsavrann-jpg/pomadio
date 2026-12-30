import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import iller from '../data/tr-iller.json';
import { useSession } from '../lib/session';
import { run, supabase } from '../lib/supabase';
import { t } from '../lib/texts';
import type { Kind } from '../lib/types';
import { Btn, Chip, ErrorBox, Field, Screen, Select, Txt, useAction } from '../lib/ui';

const regions = iller as Record<string, string[]>;

export default function NewShop() {
  const { reload } = useSession();
  const [name, setName] = useState('');
  const [staff, setStaff] = useState('');
  const [kind, setKind] = useState<Kind | null>(null);
  const [region, setRegion] = useState<string | null>(null);
  const [district, setDistrict] = useState<string | null>(null);
  const { busy, error, act } = useAction();

  const submit = () => act(async () => {
    // Yayın önce Türkiye'de; ülke seçimi diğer ülkeler açılırken gelecek
    await run(supabase.rpc('create_shop', {
      p_name: name, p_kind: kind, p_country: 'TR', p_region: region, p_district: district,
      p_timezone: 'Europe/Istanbul', p_staff_name: staff,
    }));
    await reload();
    router.replace('/services?first=1');
  });

  return (
    <Screen back title={t.newShop} sub={t.newShopSub}
      footer={<><ErrorBox text={error} /><Btn title={t.openShop} onPress={submit} busy={busy}
        disabled={name.trim().length < 2 || !staff.trim() || !kind || !region || !district} /></>}>
      <Field label={t.shopName} value={name} onChangeText={setName} maxLength={80} />
      <Field label={t.yourName} value={staff} onChangeText={setStaff} maxLength={60} />
      <View style={{ gap: 6 }}>
        <Txt kind="strong">{t.shopKind}</Txt>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {(['men', 'women', 'both'] as const).map((k) =>
            <Chip key={k} style={{ flex: 1, paddingHorizontal: 6 }} title={t[k]} on={kind === k} onPress={() => setKind(k)} />)}
        </View>
      </View>
      <Select searchable label={t.region} value={region} options={Object.keys(regions)}
        onChange={(v) => { setRegion(v); setDistrict(null); }} />
      {region && <Select searchable label={t.district} value={district} options={regions[region]} onChange={setDistrict} />}
    </Screen>
  );
}
