import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Share, StyleSheet, View } from 'react-native';
import { useLoad } from '../../lib/data';
import { useShop } from '../../lib/session';
import { run, supabase } from '../../lib/supabase';
import { serviceName, t } from '../../lib/texts';
import type { Service, Staff } from '../../lib/types';
import { Btn, Card, Check, Chip, ErrorBox, Field, Loading, Screen, Tin, Toggle, Txt, useAction } from '../../lib/ui';

type Form = { staff: Staff; services: Service[]; picked: Set<string> };

export default function StaffPage() {
  const shop = useShop();
  const { id, i } = useLocalSearchParams<{ id: string; i?: string }>();
  const [code, setCode] = useState<string | null>(null);
  const [dirty, setDirty] = useState<Form | null>(null); // saat ekranından dönünce yazılanlar silinmesin
  const { busy, error, act } = useAction();
  const { data, error: loadError, reload } = useLoad<Form>(async () => {
    const [staff, services, links] = await Promise.all([
      run(supabase.from('staff').select('*').eq('id', id).single()) as Promise<Staff>,
      run(supabase.from('services').select('*').eq('shop_id', shop.id).eq('active', true).order('audience').order('sort')) as Promise<Service[]>,
      run(supabase.from('staff_services').select('service_id').eq('staff_id', id)),
    ]);
    return { staff, services, picked: new Set(staff.all_services ? services.map((s) => s.id) : links.map((l) => l.service_id)) };
  }, [id]);
  const form = dirty ?? data;
  if (!form || !data) return loadError ? <Screen back title={t.staffTitle}><ErrorBox text={loadError} onRetry={reload} /></Screen> : <Loading />;

  const { staff, services, picked } = form;
  const all = services.every((s) => picked.has(s.id));
  const set = (p: Partial<Staff>) => setDirty({ ...form, staff: { ...staff, ...p } });
  const pick = (next: Set<string>) => setDirty({ ...form, picked: next });
  const flip = (sid: string) => { const n = new Set(picked); if (!n.delete(sid)) n.add(sid); pick(n); };

  const store = async () => {
    await run(supabase.from('staff').update({ name: staff.name.trim(), active: staff.active }).eq('id', id).select('id'));
    // hepsi seçiliyse sonradan eklenen hizmetler de bu çalışana açık olur
    await run(supabase.rpc('set_staff_services', { p_staff: id, p_services: all ? null : services.filter((s) => picked.has(s.id)).map((s) => s.id) }));
  };
  // Kendi saati, saat ekranı kaydedilince açılır; saat girilmeden açık kalıp çalışan kapalı görünmesin
  const ownHours = data.staff.custom_hours;
  const editHours = () => router.push({ pathname: '/hours', params: { staff: id, name: staff.name } });
  const toggleHours = (on: boolean) => on ? editHours() : act(async () => {
    await run(supabase.from('staff').update({ custom_hours: false }).eq('id', id).select('id'));
    await reload();
  });

  return (
    <Screen back title={staff.name || t.staffName} sub={t.giving(picked.size)} head={<Tin name={staff.name || '?'} i={Number(i ?? 0)} size={52} />}
      footer={<><ErrorBox text={error} /><Btn title={t.save} busy={busy} disabled={!staff.name.trim()} onPress={() => act(async () => { await store(); router.back(); })} /></>}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <Txt style={{ flex: 1, fontSize: 17 }}>{t.staffServices}</Txt>
        <Chip on={false} title={all ? t.clearAll : t.selectAll} onPress={() => pick(all ? new Set() : new Set(services.map((s) => s.id)))} />
      </View>
      {(['women', 'men'] as const).map((a) => {
        const list = services.filter((s) => s.audience === a);
        return list.length > 0 && (
          <View key={a}>
            {shop.kind === 'both' && <Txt kind="h2" style={{ paddingTop: 6 }}>{a === 'women' ? t.womenServices : t.menServices}</Txt>}
            {list.map((x, i) => <Check key={x.id} title={serviceName(x)} on={picked.has(x.id)} last={i === list.length - 1} onPress={() => flip(x.id)}
              right={<Txt kind="soft">{x.minutes} {t.min}</Txt>} />)}
          </View>);
      })}
      <Field label={t.staffName} value={staff.name} onChangeText={(name) => set({ name })} maxLength={60} />
      <Card style={s.list}>
        <Toggle title={t.ownHours} on={ownHours} onChange={toggleHours} />
        {ownHours && <Btn small tone="line" title={t.ownHoursEdit} onPress={editHours} style={{ marginBottom: 12 }} />}
        <Toggle title={t.working} on={staff.active} onChange={(active) => set({ active })} />
      </Card>
      <Card>
        <Txt kind="h2">{staff.user_id ? t.linked : t.invite}</Txt>
        {!staff.user_id && <>
          <Txt kind="soft">{t.inviteSub}</Txt>
          {code ? <>
            <Txt selectable style={s.code}>{code}</Txt>
            <Btn small title={t.shareCode} onPress={() => { Share.share({ message: t.inviteText(shop.name, code) }).catch(() => {}); }} />
          </> : <Btn small tone="line" title={t.makeCode} busy={busy} onPress={() => act(async () => setCode(await run(supabase.rpc('create_staff_invite', { p_staff: id })) as string))} />}
        </>}
      </Card>
    </Screen>
  );
}
const s = StyleSheet.create({
  list: { paddingVertical: 10, gap: 0 },
  code: { fontSize: 28, lineHeight: 36, letterSpacing: 2 },
});
