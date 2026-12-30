import { router } from 'expo-router';
import { useState } from 'react';
import { useSession } from '../lib/session';
import { run, supabase } from '../lib/supabase';
import { t } from '../lib/texts';
import { Btn, ErrorBox, Field, Screen, useAction } from '../lib/ui';

export default function Join() {
  const { reload } = useSession();
  const [code, setCode] = useState('');
  const { busy, error, act } = useAction();
  return (
    <Screen back title={t.joinWithCode} sub={t.joinSub}>
      <Field label={t.inviteCode} value={code} onChangeText={setCode} autoCapitalize="characters" autoCorrect={false} />
      <ErrorBox text={error} />
      <Btn title={t.join} busy={busy} disabled={code.trim().length < 10}
        onPress={() => act(async () => { await run(supabase.rpc('accept_staff_invite', { p_code: code })); await reload(); router.replace('/agenda'); })} />
    </Screen>
  );
}
