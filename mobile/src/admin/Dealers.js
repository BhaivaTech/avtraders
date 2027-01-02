// Shops that want to buy from AV Agro Distribution: check them, then approve or reject.
import { useCallback, useEffect, useRef, useState } from 'react';
import { FlatList, KeyboardAvoidingView, Linking, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { api } from '../api';
import { fetchDealerDocument } from '../dealerDocs';
import { dayLabel } from '../messages';
import { colors, fonts } from '../theme';
import { Button, Chips, Empty, ErrorNote, Header, IconButton, Loading, SearchBox, T, Tag, useBackButton } from '../ui';
import { dateTime } from './format';

const TABS = [['pending', 'Waiting'], ['approved', 'Approved'], ['rejected', 'Rejected'], ['all', 'All']];
const STATUS = { pending: ['warn', 'Waiting for review'], approved: ['good', 'Approved'], rejected: ['bad', 'Rejected'] };
const DOCUMENTS = { gst: 'GST certificate', insecticide: 'Insecticide licence' };
const HISTORY = { REGISTER_SUBMIT: 'Application sent by dealer', APPROVED: 'Approved', REJECTED: 'Rejected' };
const EMPTY = { pending: 'No applications are waiting', approved: 'No approved dealers yet', rejected: 'No rejected applications', all: 'No dealers have applied yet' };

const historyTitle = (action) => HISTORY[action] || action.charAt(0) + action.slice(1).toLowerCase().replace(/_/g, ' ');
const historyBy = (a) => (a.actor_role === 'admin' && a.actor_id ? `by ${/^\d+$/.test(a.actor_id) ? `admin ${a.actor_id}` : a.actor_id}` : '');

function StatusTag({ dealer }) {
  const [tone, label] = dealer.blocked ? ['bad', 'Blocked'] : STATUS[dealer.status];
  return <Tag tone={tone}>{label}</Tag>;
}

function Documents({ dealerId, documents }) {
  const [working, setWorking] = useState(null);
  const [error, setError] = useState('');

  async function open(doc) {
    setWorking(doc.id);
    setError('');
    let show;
    try {
      show = await fetchDealerDocument(dealerId, doc.id);
    } catch (err) {
      setError(err.status === 404 ? 'This document is missing on the server.' : err.message);
    }
    setWorking(null);
    show?.().catch(() => setError('No app on this phone can open this file. Install a PDF reader, such as Google Drive, and try again.'));
  }

  if (!documents.length) return <T style={s.soft}>No documents were uploaded.</T>;
  return (
    <>
      {documents.map((doc) => (
        <View key={doc.id} style={s.doc}>
          <View><T kind="label">{DOCUMENTS[doc.type] || doc.type}</T><T kind="small" numberOfLines={1}>{doc.file_name}</T></View>
          <Button plain icon="file-text" title={working === doc.id ? 'Opening…' : 'Open'} label={`Open ${DOCUMENTS[doc.type] || doc.type}`} busy={working === doc.id} disabled={!!working} onPress={() => open(doc)} />
        </View>
      ))}
      <ErrorNote message={error} />
    </>
  );
}

function Decision({ dealer, onDone }) {
  const [step, setStep] = useState('');
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function decide(action) {
    setBusy(true);
    setError('');
    try {
      const { notification_warning: warning } = await api.post(`/admin/dealers/${dealer.id}/${action}`, { reason: reason.trim() }, { timeout: 60000 });
      const done = action === 'approve' ? 'Dealer approved' : 'Application rejected';
      onDone(warning
        ? { warn: true, text: `${done}, but a WhatsApp or email message to the dealer did not go through. Please call them.` }
        : { text: `${done}. The dealer has been told.` });
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  if (!step) {
    return (
      <View style={s.decision}>
        <Button icon="check" title="Approve dealer" onPress={() => setStep('approve')} />
        <Button plain icon="x" title="Reject" onPress={() => setStep('reject')} />
      </View>
    );
  }
  return (
    <View style={s.decision}>
      {step === 'approve' ? (
        <>
          <T kind="heading">Approve {dealer.firm_name}?</T>
          <T>They will be told by message and can then see dealer prices. This can’t be undone here.</T>
        </>
      ) : (
        <>
          <T kind="heading">Why are you rejecting it?</T>
          <T>The dealer will see this, so say what they should correct. They can apply again.</T>
          <TextInput value={reason} onChangeText={setReason} accessibilityLabel="Reason for rejecting" multiline maxLength={2000} autoFocus editable={!busy} style={s.reason} />
        </>
      )}
      <ErrorNote message={error} />
      {step === 'approve'
        ? <Button title="Yes, approve" busy={busy} onPress={() => decide('approve')} />
        : <Button title="Reject application" busy={busy} disabled={!reason.trim()} onPress={() => decide('reject')} style={s.reject} />}
      <Button plain title="Cancel" disabled={busy} onPress={() => { setStep(''); setError(''); }} />
    </View>
  );
}

function DealerDetails({ id, onBack, onChanged }) {
  const [detail, setDetail] = useState(null); // { dealer, documents, audit }
  const [error, setError] = useState('');
  const [message, setMessage] = useState(null); // { text, warn }
  const page = useRef(null);

  const load = useCallback(async () => {
    setError('');
    try { setDetail(await api.get(`/admin/dealers/${id}`)); } catch (err) { setError(err.message); }
  }, [id]);
  useEffect(() => { load(); }, [load]);

  function decided(result) {
    setMessage(result);
    // The buttons must go away even if the page cannot be loaded again.
    setDetail((d) => ({ ...d, dealer: { ...d.dealer, status: 'decided' } }));
    page.current?.scrollTo({ y: 0 });
    load();
    onChanged();
  }

  const dealer = detail?.dealer;
  const facts = dealer ? [
    ['Name', dealer.name], ['Mobile', `+91 ${dealer.phone}`], ['Email', dealer.email || 'Not given'], ['GST number', dealer.gst],
    ['Address', `${dealer.village_post}, ${dealer.taluk}, ${dealer.district} – ${dealer.pincode}`], ['Applied on', dayLabel(dealer.created_at)],
  ] : [];
  return (
    <View style={s.fill}>
      <Header
        title="Dealer details"
        onBack={onBack}
        right={dealer ? <IconButton name="phone" label="Call dealer" color={colors.white} onPress={() => Linking.openURL(`tel:+91${dealer.phone}`)} /> : null}
      />
      <ScrollView ref={page} keyboardShouldPersistTaps="handled" contentContainerStyle={s.details}>
        {message ? <View accessibilityRole="alert" style={[s.message, message.warn && s.messageWarn]}><T style={message.warn && { color: colors.warn }}>{message.text}</T></View> : null}
        <ErrorNote message={error} onRetry={load} />
        {!dealer && !error ? <Loading label="Opening application…" /> : null}
        {dealer ? (
          <>
            <T kind="title">{dealer.firm_name}</T>
            {STATUS[dealer.status] ? <View style={s.tagRow}><StatusTag dealer={dealer} /></View> : null}
            {dealer.status === 'rejected' && dealer.rejection_reason ? <View><T kind="small">Reason given</T><T>{dealer.rejection_reason}</T></View> : null}
            {facts.map(([label, value]) => <View key={label}><T kind="small">{label}</T><T kind="heading" selectable>{value}</T></View>)}
            <T kind="title" style={s.sectionTitle}>Documents</T>
            <Documents dealerId={dealer.id} documents={detail.documents} />
            {dealer.status === 'pending' && !dealer.blocked ? <Decision dealer={dealer} onDone={decided} /> : null}
            {detail.audit.length ? <T kind="title" style={s.sectionTitle}>History</T> : null}
            {detail.audit.map((a) => (
              <View key={a.id}>
                <T kind="label">{historyTitle(a.action)}</T>
                <T kind="small">{[dateTime(a.created_at), historyBy(a)].filter(Boolean).join(' · ')}</T>
                {a.action === 'REJECTED' && a.note ? <T style={s.soft}>{a.note}</T> : null}
              </View>
            ))}
          </>
        ) : null}
      </ScrollView>
    </View>
  );
}

export default function Dealers({ right }) {
  const [status, setStatus] = useState('pending');
  const [query, setQuery] = useState('');
  const [list, setList] = useState(null); // { status, dealers, counts }
  const [error, setError] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [open, setOpen] = useState(null); // id of the chosen dealer
  const latest = useRef(0);

  const load = useCallback(async () => {
    const mine = ++latest.current;
    try {
      const data = await api.get(`/admin/dealers?status=${status}`);
      if (mine !== latest.current) return;
      setList({ ...data, status });
      setError('');
    } catch (err) {
      if (mine === latest.current && err.status !== 401) setError(err.message);
    }
  }, [status]);
  useEffect(() => { load(); }, [load]);
  useBackButton(() => {
    if (!open) return false;
    setOpen(null);
    return true;
  });

  const words = query.trim().toLowerCase();
  const ready = list?.status === status;
  const shown = ready ? list.dealers.filter((d) => [d.firm_name, d.name, d.phone, d.gst, d.taluk, d.district].join(' ').toLowerCase().includes(words)) : [];

  return (
    <KeyboardAvoidingView behavior="padding" style={s.fill}>
      {/* The list stays mounted, so going back keeps its place and search. */}
      <View style={[s.fill, open && s.hidden]}>
        <Header title="Dealers" right={right} />
        <View style={s.tools}>
          <SearchBox value={query} onChange={setQuery} placeholder="Name, mobile, GST or place" label="Search dealers" />
          <Chips options={TABS.map(([key, label]) => [key, list ? `${label} (${list.counts[key]})` : label])} value={status} onChange={setStatus} />
        </View>
        {error ? <View style={s.error}><ErrorNote message={error} onRetry={load} /></View> : null}
        {!ready ? (!error && <Loading label="Loading dealers…" />) : (
          <FlatList
            data={shown}
            keyExtractor={(d) => String(d.id)}
            keyboardShouldPersistTaps="handled"
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={async () => { setRefreshing(true); await load(); setRefreshing(false); }} />}
            ListEmptyComponent={<Empty icon="users" title={words ? 'No dealer matches your search' : EMPTY[status]} />}
            renderItem={({ item: d }) => (
              <Pressable accessibilityRole="button" onPress={() => setOpen(d.id)} style={({ pressed }) => [s.row, pressed && s.rowPressed]}>
                <Text style={s.firm}>{d.firm_name}</Text>
                <T style={s.small}>{d.name} · {d.phone}</T>
                <T kind="small">{d.taluk}, {d.district} · {dayLabel(d.created_at)}</T>
                {status === 'all' || d.blocked ? <View style={s.tagRow}><StatusTag dealer={d} /></View> : null}
              </Pressable>
            )}
          />
        )}
      </View>
      {open ? <DealerDetails key={open} id={open} onBack={() => setOpen(null)} onChanged={load} /> : null}
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  hidden: { display: 'none' },
  soft: { color: colors.soft },
  tools: { padding: 14, gap: 12, borderBottomWidth: 1, borderBottomColor: colors.line },
  error: { padding: 14 },
  row: { gap: 3, paddingHorizontal: 16, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: colors.line },
  rowPressed: { backgroundColor: colors.mist },
  firm: { fontFamily: fonts.bold, fontSize: 17, lineHeight: 24, color: colors.ink },
  small: { fontSize: 15, lineHeight: 21 },
  tagRow: { flexDirection: 'row', marginTop: 3 },
  details: { padding: 20, gap: 16, paddingBottom: 40 },
  message: { borderRadius: 12, padding: 14, backgroundColor: colors.pale },
  messageWarn: { backgroundColor: colors.warnBg },
  sectionTitle: { fontSize: 23, lineHeight: 29, marginTop: 10 },
  doc: { gap: 10, padding: 14, borderRadius: 14, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.white },
  decision: { gap: 12, padding: 16, borderRadius: 14, backgroundColor: colors.mist },
  reason: { minHeight: 100, textAlignVertical: 'top', borderWidth: 1.5, borderColor: colors.line, borderRadius: 12, padding: 14, fontFamily: fonts.body, fontSize: 16, color: colors.ink, backgroundColor: colors.white },
  reject: { backgroundColor: colors.danger },
});
