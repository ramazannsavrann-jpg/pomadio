import { useState } from 'react';
import { useCustomer } from '../lib/customer';
import { supabase } from '../lib/supabase';
import { t } from '../lib/texts';
import { Btn, ErrorBox, Field, Screen, Txt, useAction } from '../lib/ui';

export default function Login() {
  const [isNew, setIsNew] = useState(true);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const me = useCustomer();
  const [sent, setSent] = useState(false);
  const { busy, error, act, setError } = useAction();
  const ok = /\S+@\S+\.\S+/.test(email) && password.length >= 8 && (!isNew || name.trim().length > 1);

  const submit = () => act(async () => {
    const creds = { email: email.trim().toLowerCase(), password };
    const { data, error } = isNew
      ? await supabase.auth.signUp({ ...creds, options: { data: { full_name: name.trim() } } })
      : await supabase.auth.signInWithPassword(creds);
    if (error) throw new Error(error.message);
    if (!data.session) { setSent(true); setIsNew(false); }
  });

  return (
    <Screen back title={isNew ? t.signup : t.login}>
      {sent && <Txt kind="strong">{t.checkMail}</Txt>}
      {isNew && <Field label={t.yourName} value={name} onChangeText={setName} autoComplete="name" maxLength={80} />}
      {isNew && me.mode === 'customer' && <Field label={t.phoneOptional} value={me.phone} onChangeText={(phone) => me.set({ phone })} autoComplete="tel" keyboardType="phone-pad" maxLength={24} />}
      <Field label={t.email} value={email} onChangeText={setEmail} autoCapitalize="none" autoComplete="email" keyboardType="email-address" />
      <Field label={t.password} value={password} onChangeText={setPassword} secureTextEntry placeholder={t.passwordHint}
        autoComplete={isNew ? 'new-password' : 'current-password'} />
      <ErrorBox text={error} />
      <Btn title={isNew ? t.signup : t.login} onPress={submit} busy={busy} disabled={!ok} />
      <Btn tone="plain" title={isNew ? t.haveAccount : t.noAccount} onPress={() => { setIsNew(!isNew); setError(null); }} />
    </Screen>
  );
}
