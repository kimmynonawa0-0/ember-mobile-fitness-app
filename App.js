import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Image, Keyboard, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { NavigationContainer, DarkTheme } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { SafeAreaProvider, SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { beginEdit, newExercise, removeSet, summarize, finishSession, MAX_NOTES_LENGTH, repeatWorkout, sessionSearchText, updateSession, weeklySummary } from './src/workouts';

import ExercisePicker from './src/ExercisePicker';
import { routines } from './src/routines';
import RoutineIcon from './src/RoutineIcon';
import EmberLaunch, { EmberWordmark } from './src/EmberBrand';

const KEY = 'daily-rep-v1';
const DRAFT_KEY = 'daily-rep-draft-v1';
const Context = createContext(null);
const Tabs = createBottomTabNavigator();
const colors = { bg: '#000000', card: '#1c1c1e', blue: '#f07842', muted: '#929295', text: '#ffffff' };
function Icon({ name, size = 22, color = colors.text }) { return <Ionicons name={name} size={size} color={color} />; }
function Button({ title, onPress, secondary, disabled, icon }) {
  return <Pressable accessibilityRole="button" accessibilityLabel={title} disabled={disabled} onPress={onPress} style={({ pressed }) => [s.button, secondary && s.secondary, (pressed || disabled) && { opacity: 0.5 }]}>
    {icon && <Icon name={icon} />}<Text style={s.buttonText}>{title}</Text>
  </Pressable>;
}
function Input(props) { return <TextInput placeholderTextColor={colors.muted} selectionColor={colors.blue} {...props} style={[s.input, props.style]} />; }
function Header({ eyebrow, title, subtitle }) { return <View style={s.header}><EmberWordmark /><Text style={s.title}>{title}</Text>{eyebrow && <Text style={s.muted}>{eyebrow}</Text>}{subtitle && <Text style={s.muted}>{subtitle}</Text>}</View>; }
function Stats({ items }) { return <View style={s.row}>{items.map(([value, label]) => <View key={label} style={s.stat}><Text style={s.statValue}>{value}</Text><Text style={s.muted}>{label}</Text></View>)}</View>; }
function Empty({ icon, title, text }) { return <View style={s.empty}><Icon name={icon} size={44} color={colors.muted} /><Text style={s.muted}>{title}</Text>{text && <Text style={[s.muted, { textAlign: 'center' }]}>{text}</Text>}</View>; }
function Sheet({ visible, title, onClose, children, showClose = true }) {
  return <Modal visible={visible} animationType="slide" onRequestClose={onClose}><SafeAreaView style={s.screen}><KeyboardAvoidingView style={s.flex} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}><View style={[s.row, s.sheetHeader]}><Text style={[s.heading, s.flex]}>{title}</Text>{showClose && <Button title="Close" secondary onPress={onClose} />}</View>{children}</KeyboardAvoidingView></SafeAreaView></Modal>;
}

function Workout({ navigation, route }) {
  const { data, savedDraft, setSavedDraft, commit, busy, setNotice } = useContext(Context);
  const [draft, setDraft] = useState(null);
  // Checked sets are unsaved work; edits also confirm because they modify a saved session.
  const needsLeaveConfirmation = !!draft?.editing || (draft?.exercises.some(exercise => exercise.sets.some(set => set.done)) ?? false);
  const [picker, setPicker] = useState(false);
  const [discard, setDiscard] = useState(false);
  const [pendingDraft, setPendingDraft] = useState(null);
  const [error, setError] = useState('');
  const repeatRequest = route.params?.repeat;
  const handledRepeat = useRef(null);
  useEffect(() => {
    if (!repeatRequest?.sessionId || handledRepeat.current === repeatRequest.at) return;
    handledRepeat.current = repeatRequest.at;
    navigation.setParams({ repeat: undefined });
    const session = data.sessions.find(item => item.id === repeatRequest.sessionId);
    if (!session) { setNotice('That workout is no longer available.'); return; }
    try {
      const repeated = repeatWorkout(session);
      if (draft) { setPendingDraft({ action: 'repeat', name: session.name, draft: repeated }); return; }
      setSavedDraft(null);
      setDraft(repeated);
      setNotice(`Repeating “${session.name}”.`);
    } catch (e) { setNotice(e.message); }
  }, [repeatRequest, data.sessions, navigation, setNotice, setSavedDraft, draft]);
  const editRequest = route.params?.edit;
  const handledEdit = useRef(null);
  useEffect(() => {
    if (!editRequest?.sessionId || handledEdit.current === editRequest.at) return;
    handledEdit.current = editRequest.at;
    navigation.setParams({ edit: undefined });
    const session = data.sessions.find(item => item.id === editRequest.sessionId);
    if (!session) { setNotice('That workout is no longer available.'); return; }
    try {
      const editing = beginEdit(session);
      if (draft) { setPendingDraft({ action: 'edit', name: session.name, draft: editing }); return; }
      setSavedDraft(null);
      setDraft(editing);
      setNotice(`Editing “${session.name}”.`);
    } catch (e) { setNotice(e.message); }
  }, [editRequest, data.sessions, navigation, setNotice, setSavedDraft, draft]);
  useEffect(() => {
    if (!draft && savedDraft) return;
    const timer = setTimeout(async () => {
      try {
        if (draft) await AsyncStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
        else await AsyncStorage.removeItem(DRAFT_KEY);
      } catch {
        if (draft) setNotice('Could not save your workout draft on this device.');
      }
    }, 250);
    return () => clearTimeout(timer);
  }, [draft, setNotice]);
  const updateExercise = (id, fn) => {
    setDraft(current => ({ ...current, exercises: current.exercises.map(e => e.id === id ? fn(e) : e) }));
  };
  function closeWorkout() {
    Keyboard.dismiss();
    setDraft(null);
    setSavedDraft(null);
    setPicker(false);
    setDiscard(false);
    setPendingDraft(null);
    setError('');
  }
  const start = (routine = [], name = '') => { setError(''); setNotice(''); setDraft({ id: String(Date.now()), startedAt: new Date().toISOString(), name, exercises: routine.map(newExercise) }); };
  function applyPendingDraft() {
    if (!pendingDraft) return;
    setSavedDraft(null);
    setDraft(pendingDraft.draft);
    setNotice(pendingDraft.action === 'edit' ? `Editing “${pendingDraft.name}”.` : `Repeating “${pendingDraft.name}”.`);
    setPendingDraft(null);
    setError('');
  }
  async function save() {
    try {
      const editing = !!draft.editing;
      if (editing && !data.sessions.some(item => item.id === draft.id)) throw new Error('That workout is no longer available.');
      const session = editing ? updateSession(draft) : finishSession(draft);
      const sessions = editing ? data.sessions.map(item => item.id === session.id ? session : item) : [session, ...data.sessions];
      if (await commit({ ...data, sessions })) {
        closeWorkout();
        setNotice(editing ? 'Workout updated.' : 'Workout saved.');
        navigation.navigate('History');
      }
    } catch (e) { setError(e.message); }
  }
  return <SafeAreaView edges={['top']} style={s.screen}>
    <Sheet visible={!!savedDraft && !draft} showClose={false} title="Continue your saved workout?" onClose={() => {}}>
      <View style={s.content}>
        <Text style={s.muted}>Your unfinished workout was saved on this device. Resume where you left off, or discard this draft.</Text>
        <Button title="Resume workout" onPress={() => setDraft(savedDraft)} />
        <Button title="Discard draft" secondary onPress={() => setSavedDraft(null)} />
      </View>
    </Sheet>
    {draft && <View style={s.workoutToolbar}>
      <View style={[s.row, { justifyContent: 'space-between' }]}>
        <EmberWordmark />
        <Pressable accessibilityRole="button" accessibilityLabel="Go back" accessibilityState={{ disabled: busy }} disabled={busy} onPress={() => {
          Keyboard.dismiss();
          if (needsLeaveConfirmation) setDiscard(true);
          else closeWorkout();
        }} style={({ pressed }) => [s.backButton, (pressed || busy) && { opacity: 0.5 }]}>
          <Icon name="chevron-back" color={colors.blue} size={18} />
          <Text style={s.backLabel}>Go back</Text>
        </Pressable>
      </View>
      <Text style={s.title}>{draft.editing ? 'Editing workout' : 'Current workout'}</Text>
      {draft.editing && <Text style={s.muted}>Changes update this saved session and keep its original date and duration.</Text>}
    </View>}
    <KeyboardAvoidingView style={s.flex} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}><ScrollView key={draft ? draft.id : 'workout-start'} contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
    {!draft && <Header title="Workout" />}
    {!draft ? <>
      <Pressable accessibilityRole="button" onPress={() => start()} style={s.startButton}><Icon name="add" size={28} /><Text style={s.actionText}>Start Empty Workout</Text></Pressable>
      <Text style={s.sectionTitle}>Routines</Text>
      <View style={s.routines}>
        {routines.map(routine => <Pressable key={routine.name} accessibilityRole="button" accessibilityLabel={`Start ${routine.name} day routine`} onPress={() => start(routine.exercises, `${routine.name} day`)} style={({ pressed }) => [s.routine, pressed && { opacity: 0.6 }]}>
          <RoutineIcon type={routine.icon} />
          <Text style={s.routineTitle}>{routine.name} day</Text>
          <Text style={[s.muted, { textAlign: 'center' }]}>{routine.muscles}</Text>
          <Text style={s.muted}>{routine.exercises.length} exercises</Text>
        </Pressable>)}
      </View>
    </> : <>
      <Input accessibilityLabel="Workout name" placeholder="Workout name (optional)" value={draft.name} maxLength={60} onChangeText={name => { setDraft({ ...draft, name }); }} />
      <Input accessibilityLabel="Workout notes" placeholder="Workout notes (optional)" value={draft.notes || ''} maxLength={MAX_NOTES_LENGTH} multiline onChangeText={notes => { setDraft({ ...draft, notes }); }} style={s.notesInput} />
      <Text style={s.muted}>Enter reps and optional weight, then check off each completed set. Only checked sets are saved.</Text>
      {draft.exercises.map(exercise => <View key={exercise.id} style={s.card}>
        <View style={s.row}><Text style={[s.heading, s.flex]}>{exercise.name}</Text><Pressable accessibilityRole="button" accessibilityLabel={`Remove ${exercise.name}`} style={s.iconButton} onPress={() => { setDraft({ ...draft, exercises: draft.exercises.filter(e => e.id !== exercise.id) }); }}><Icon name="trash-outline" color={colors.muted} /></Pressable></View>
        <View style={s.row}><Text style={[s.muted, { width: 32 }]}>Set</Text><Text style={[s.muted, s.flex]}>Reps</Text><Text style={[s.muted, s.flex]}>Kg</Text><Text style={s.muted}>Done</Text></View>
        {exercise.sets.map((set, index) => <View key={set.id} style={[s.row, s.setRow]}><Text style={[s.body, { width: 32 }]}>{index + 1}</Text>
          <Input style={s.flex} accessibilityLabel={`${exercise.name} set ${index + 1} reps`} keyboardType="number-pad" value={set.reps} maxLength={4} onChangeText={reps => updateExercise(exercise.id, e => ({ ...e, sets: e.sets.map(x => x.id === set.id ? { ...x, reps } : x) }))} />
          <Input style={s.flex} accessibilityLabel={`${exercise.name} set ${index + 1} weight in kilograms`} keyboardType="decimal-pad" placeholder="0" value={set.weight} maxLength={6} onChangeText={weight => updateExercise(exercise.id, e => ({ ...e, sets: e.sets.map(x => x.id === set.id ? { ...x, weight } : x) }))} />
          <Pressable accessibilityRole="checkbox" accessibilityLabel={`${exercise.name} set ${index + 1} completed`} accessibilityState={{ checked: set.done }} style={[s.check, set.done && { backgroundColor: colors.blue }]} onPress={() => updateExercise(exercise.id, e => ({ ...e, sets: e.sets.map(x => x.id === set.id ? { ...x, done: !x.done } : x) }))}><Icon name={set.done ? 'checkmark' : 'ellipse-outline'} size={20} /></Pressable>
          {exercise.sets.length > 1 && <Pressable accessibilityRole="button" accessibilityLabel={`Remove ${exercise.name} set ${index + 1}`} style={({ pressed }) => [s.setRemove, pressed && { opacity: 0.5 }]} onPress={() => updateExercise(exercise.id, e => removeSet(e, set.id))}><Icon name="remove-circle-outline" size={22} color={colors.muted} /></Pressable>}
        </View>)}
        <Button title="Add set" secondary onPress={() => updateExercise(exercise.id, e => ({ ...e, sets: [...e.sets, { id: `${Date.now()}-${e.sets.length}`, reps: '10', weight: '', done: false }] }))} />
      </View>)}
      <Button title="Add exercise" secondary icon="add" onPress={() => setPicker(true)} />
      {!!error && <Text accessibilityRole="alert" style={s.error}>{error}</Text>}
      <Button title={busy ? 'Saving…' : draft.editing ? 'Save changes' : 'Finish & save workout'} disabled={busy} icon="checkmark-circle-outline" onPress={save} />
    </>}
  </ScrollView></KeyboardAvoidingView>
    <Sheet visible={picker} title="Add Exercise" onClose={() => setPicker(false)}>
      {picker && <ExercisePicker onSelect={name => {
            setDraft(current => ({ ...current, exercises: [...current.exercises, newExercise(name)] }));
        setPicker(false);
      }} />}
    </Sheet>
    <Sheet visible={discard} showClose={false} title={draft?.editing ? 'Discard these changes?' : 'Discard this workout?'} onClose={() => setDiscard(false)}><View style={s.content}><Text style={s.muted}>{draft?.editing ? 'Your changes have not been saved. Stop editing this workout?' : 'Your checked sets have not been saved. Discard this session?'}</Text><Button title={draft?.editing ? 'Keep editing' : 'Keep working out'} onPress={() => setDiscard(false)} /><Button title={draft?.editing ? 'Discard changes' : 'Discard session'} secondary onPress={closeWorkout} /></View></Sheet>
    <Sheet visible={!!pendingDraft} showClose={false} title="Replace current workout?" onClose={() => setPendingDraft(null)}><View style={s.content}><Text style={s.muted}>{pendingDraft?.action === 'edit' ? `Editing “${pendingDraft?.name}” will replace the workout in progress. Its checked sets have not been saved.` : `Repeating “${pendingDraft?.name}” will replace the workout in progress. Its checked sets have not been saved.`}</Text><Button title={pendingDraft?.action === 'edit' ? 'Edit saved workout' : 'Start repeated workout'} onPress={applyPendingDraft} /><Button title="Keep current workout" secondary onPress={() => setPendingDraft(null)} /></View></Sheet>
  </SafeAreaView>;
}

function History({ navigation }) {
  const { data, commit, busy, setNotice } = useContext(Context);
  const [selected, setSelected] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [renameTarget, setRenameTarget] = useState(null);
  const [sessionName, setSessionName] = useState('');
  const [query, setQuery] = useState('');
  const totals = summarize(data.sessions);
  async function saveSessionName() {
    const name = sessionName.trim();
    if (!renameTarget || !name) return;
    const sessions = data.sessions.map(session => session.id === renameTarget.id ? { ...session, name } : session);
    if (await commit({ ...data, sessions })) {
      setSelected({ ...renameTarget, name });
      setRenameTarget(null);
      setNotice('Workout name updated.');
    }
  }
  async function deleteSession() {
    if (!deleteTarget) return;
    const remaining = data.sessions.filter(session => session.id !== deleteTarget.id);
    if (await commit({ ...data, sessions: remaining })) {
      setSelected(null);
      setDeleteTarget(null);
      setNotice('Workout deleted.');
    }
  }
  return <SafeAreaView edges={['top']} style={s.screen}><FlatList contentContainerStyle={s.content} data={data.sessions.filter(x => sessionSearchText(x).includes(query.trim().toLowerCase()))} keyExtractor={x => x.id}
    ListHeaderComponent={<View style={s.stack}><Header title="History" /><Stats items={[[data.sessions.length, 'Sessions'], [totals.sets, 'Sets'], [totals.reps, 'Reps']]} /><Input accessibilityLabel="Search workout history" placeholder="Search workouts or exercises…" value={query} onChangeText={setQuery} /></View>}
    ListEmptyComponent={<><Empty icon="time-outline" title={query ? 'No matching sessions' : 'No workouts yet'} text={query ? 'Try a different workout or exercise name.' : 'Your saved sessions will appear here.'} />{!query && <Button title="Start a workout" onPress={() => navigation.navigate('Workout')} />}</>}
    renderItem={({ item }) => { const total = summarize([item]); return <Pressable accessibilityRole="button" accessibilityLabel={`View ${item.name}`} style={s.card} onPress={() => setSelected(item)}><Text style={s.eyebrow}>{new Date(item.finishedAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}</Text><View style={s.row}><Text style={[s.heading, s.flex]}>{item.name}</Text><Icon name="chevron-forward" color={colors.blue} /></View><Text style={s.muted}>{item.exercises.length} exercises · {total.sets} sets · {total.reps} reps</Text><Text style={s.muted}>{item.durationMinutes} min · {item.exercises.map(e => e.name).join(', ')}</Text>{!!item.notes && <View style={s.row}><Icon name="document-text-outline" size={14} color={colors.muted} /><Text style={[s.muted, s.flex]} numberOfLines={1}>{item.notes}</Text></View>}</Pressable>; }} />
    <Sheet visible={!!selected && !deleteTarget && !renameTarget} title="Session details" onClose={() => setSelected(null)}>{selected && <ScrollView contentContainerStyle={s.content}><Header eyebrow={new Date(selected.finishedAt).toLocaleString()} title={selected.name} subtitle={`${selected.durationMinutes} minute session`} />{!!selected.notes && <View style={s.card}><Text style={s.muted}>Notes</Text><Text style={s.body}>{selected.notes}</Text></View>}{selected.exercises.map(e => <View key={e.id} style={s.card}><Text style={s.heading}>{e.name}</Text>{e.sets.map((set, i) => <Text key={set.id} style={s.body}>Set {i + 1}    {set.reps} reps    ·    {set.weight ? `${set.weight} kg` : 'Bodyweight'}</Text>)}</View>)}<Button title="Repeat workout" icon="repeat" disabled={busy} onPress={() => { setSelected(null); navigation.navigate('Workout', { repeat: { sessionId: selected.id, at: Date.now() } }); }} /><Button title="Edit workout" icon="create-outline" secondary disabled={busy} onPress={() => { setSelected(null); navigation.navigate('Workout', { edit: { sessionId: selected.id, at: Date.now() } }); }} /><Button title="Edit workout name" secondary disabled={busy} onPress={() => { setSessionName(selected.name); setRenameTarget(selected); }} /><Button title="Delete workout" secondary disabled={busy} onPress={() => setDeleteTarget(selected)} /></ScrollView>}</Sheet>
    <Sheet visible={!!renameTarget} title="Edit workout name" onClose={() => setRenameTarget(null)}><View style={s.content}><Input accessibilityLabel="Workout name" placeholder="Workout name" value={sessionName} maxLength={60} onChangeText={setSessionName} /><Button title="Save name" disabled={busy || !sessionName.trim()} onPress={saveSessionName} /><Button title="Cancel" secondary disabled={busy} onPress={() => setRenameTarget(null)} /></View></Sheet>
    <Sheet visible={!!deleteTarget} showClose={false} title="Delete this workout?" onClose={() => setDeleteTarget(null)}><View style={s.content}><Text style={s.muted}>This removes “{deleteTarget?.name}” from History and updates your profile totals.</Text><Button title="Keep workout" disabled={busy} onPress={() => setDeleteTarget(null)} /><Button title={busy ? 'Deleting…' : 'Delete workout'} secondary disabled={busy} onPress={deleteSession} /></View></Sheet>
  </SafeAreaView>;
}
function Profile() {
  const { data } = useContext(Context);
  const totals = summarize(data.sessions);
  const week = weeklySummary(data.sessions);
  return <SafeAreaView edges={['top']} style={s.screen}>
    <ScrollView contentContainerStyle={s.content}>
      <Header title="Profile" />
      <View style={s.profileRow}>
        <Image source={require('./assets/brand/icon.png')} style={s.avatar} accessibilityLabel="EMBER logo" />
        <View style={s.flex}>
          <Text style={s.heading}>Prototype User</Text>
          <Text style={s.muted}>Local workout profile</Text>
        </View>
      </View>
      <Text style={s.sectionLabel}>Overview</Text>
      <Stats items={[[data.sessions.length, 'Workouts'], [totals.sets, 'Sets'], [totals.reps, 'Reps']]} />
      {!data.sessions.length && <Empty icon="bar-chart-outline" title="No data yet" />}
      {!!data.sessions.length && <>
        <Text style={s.sectionLabel}>This week</Text>
        <View style={s.card}>
          <Stats items={[[week.workouts, 'Workouts'], [week.sets, 'Sets'], [week.reps, 'Reps']]} />
          <View style={s.row}><Icon name="flame-outline" color={colors.blue} /><Text style={s.body}>{week.streak ? `${week.streak}-week streak` : 'No active streak'}</Text></View>
          <Text style={s.muted}>{week.previousWorkouts === 1 ? '1 workout last week' : `${week.previousWorkouts} workouts last week`}</Text>
        </View>
      </>}
      <Text style={s.footnote}>Totals include completed sets from saved workouts.</Text>
      <Text style={s.footnote}>Workouts are saved on this device.</Text>
    </ScrollView>
  </SafeAreaView>;
}

function AppNavigation() {
  const { setNotice } = useContext(Context);
  const insets = useSafeAreaInsets();
  return <NavigationContainer theme={{ ...DarkTheme, colors: { ...DarkTheme.colors, background: colors.bg, card: colors.card, primary: colors.blue } }}><Tabs.Navigator screenListeners={{ tabPress: () => setNotice('') }} screenOptions={({ route }) => ({ headerShown: false, tabBarActiveTintColor: colors.blue, tabBarInactiveTintColor: colors.muted, tabBarStyle: { backgroundColor: colors.card, borderTopWidth: 0, height: 60 + insets.bottom, paddingBottom: insets.bottom + 10, paddingTop: 4 }, tabBarLabelStyle: { fontSize: 12, marginBottom: 4 }, tabBarItemStyle: { paddingTop: 0 }, tabBarIcon: ({ color, size }) => <Icon name={{ Workout: 'barbell-outline', History: 'time-outline', Profile: 'person-outline' }[route.name]} color={color} size={size} /> })}><Tabs.Screen name="Workout" component={Workout} /><Tabs.Screen name="History" component={History} /><Tabs.Screen name="Profile" component={Profile} /></Tabs.Navigator></NavigationContainer>;
}

// A floating message never changes the navigator's height or bottom-tab position.
function NoticeBanner() {
  const { notice, setNotice } = useContext(Context);
  const insets = useSafeAreaInsets();
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(''), 3500);
    return () => clearTimeout(timer);
  }, [notice, setNotice]);
  if (!notice) return null;
  return <View pointerEvents="box-none" style={[s.noticeOverlay, { top: insets.top + 8 }]}>
    <View style={s.notice}>
      <Text accessibilityLiveRegion="polite" style={[s.body, s.flex]}>{notice}</Text>
      <Pressable accessibilityRole="button" accessibilityLabel="Dismiss message" style={s.iconButton} onPress={() => setNotice('')}><Icon name="close" /></Pressable>
    </View>
  </View>;
}

export default function App() {
  const [data, setData] = useState({ name: '', sessions: [] });
  const [savedDraft, setSavedDraft] = useState(null);
  const [ready, setReady] = useState(false);
  const [introDone, setIntroDone] = useState(false);
  // Give the brand reveal a brief moment; storage loads at the same time.
  useEffect(() => {
    const timer = setTimeout(() => setIntroDone(true), 1100);
    return () => clearTimeout(timer);
  }, []);
  const [loadError, setLoadError] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const saving = useRef(false);
  async function load() {
    setLoadError(false);
    try {
      const [raw, rawDraft] = await Promise.all([AsyncStorage.getItem(KEY), AsyncStorage.getItem(DRAFT_KEY)]);
      if (raw) { const parsed = JSON.parse(raw); if (typeof parsed.name !== 'string' || !Array.isArray(parsed.sessions)) throw new Error('Invalid saved data'); setData(parsed); }
      if (rawDraft) {
        const parsedDraft = JSON.parse(rawDraft);
        const validDraft = typeof parsedDraft.id === 'string' && typeof parsedDraft.startedAt === 'string' && Array.isArray(parsedDraft.exercises) && parsedDraft.exercises.every(exercise => typeof exercise.id === 'string' && Array.isArray(exercise.sets));
        if (validDraft) setSavedDraft(parsedDraft);
        else await AsyncStorage.removeItem(DRAFT_KEY);
      }
      setReady(true);
    }
    catch { setLoadError(true); }
  }
  useEffect(() => { load(); }, []);
  async function commit(next) {
    if (saving.current) return false;
    saving.current = true; setBusy(true);
    try { await AsyncStorage.setItem(KEY, JSON.stringify(next)); setData(next); return true; }
    catch { setNotice('Could not save on this device. Please try again.'); return false; }
    finally { saving.current = false; setBusy(false); }
  }
  return <SafeAreaProvider><StatusBar style="light" /><Context.Provider value={{ data, savedDraft, setSavedDraft, commit, busy, notice, setNotice }}><View style={s.app}>
    {(!introDone || (!ready && !loadError)) ? <EmberLaunch /> : !ready ? <View style={s.empty}>{loadError ? <><Text style={s.body}>Could not load your saved workouts.</Text><Button title="Retry" onPress={load} /></> : <ActivityIndicator color={colors.blue} />}</View> : <>
      <AppNavigation />
      <NoticeBanner />
    </>}
  </View></Context.Provider></SafeAreaProvider>;
}
const s = StyleSheet.create({
  flex: { flex: 1 },
  app: { flex: 1, backgroundColor: colors.bg },
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { padding: 20, gap: 18, width: '100%', maxWidth: 640, alignSelf: 'center', paddingBottom: 36 },
  workoutToolbar: { paddingHorizontal: 20, paddingTop: 4, paddingBottom: 12, gap: 12, width: '100%', maxWidth: 640, alignSelf: 'center', backgroundColor: colors.bg },
  backButton: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 48, paddingHorizontal: 8 },
  backLabel: { color: colors.blue, fontSize: 16 },
  header: { gap: 18, marginTop: 4, marginBottom: 6 },
  brand: { color: colors.text, fontSize: 22, fontWeight: '600' },
  title: { color: colors.text, fontSize: 28, fontWeight: '600' },
  eyebrow: { color: colors.muted, fontSize: 13 },
  heading: { color: colors.text, fontSize: 18, fontWeight: '500' },
  body: { color: colors.text, fontSize: 15, lineHeight: 23 },
  muted: { color: colors.muted, fontSize: 14, lineHeight: 22 },
  sectionTitle: { color: colors.text, fontSize: 21, fontWeight: '500', marginTop: 8 },
  sectionLabel: { color: colors.muted, fontSize: 16, marginTop: 8 },
  startButton: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 18, borderRadius: 12, backgroundColor: colors.card, minHeight: 60 },
  actionText: { color: colors.text, fontSize: 18, flexShrink: 1 },
  routines: { flexDirection: 'row', flexWrap: 'wrap', gap: 14 },
  routine: { flexGrow: 1, flexBasis: '45%', minWidth: 130, minHeight: 146, backgroundColor: colors.card, borderRadius: 12, padding: 18, alignItems: 'center', justifyContent: 'center', gap: 10 },
  routineTitle: { color: colors.text, fontSize: 17, textAlign: 'center' },
  card: { backgroundColor: colors.card, padding: 18, borderRadius: 12, gap: 14, marginBottom: 2 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  setRow: { gap: 8 },
  setRemove: { width: 28, minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  button: { minHeight: 48, paddingHorizontal: 16, paddingVertical: 12, borderRadius: 10, backgroundColor: '#a9401c', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  buttonText: { color: '#fff', fontWeight: '500', fontSize: 16 },
  secondary: { backgroundColor: '#2b2b2d' },
  input: { backgroundColor: '#111111', borderWidth: 1, borderColor: '#38383a', borderRadius: 8, padding: 12, color: colors.text, minHeight: 48, fontSize: 16, minWidth: 0 },
  notesInput: { minHeight: 92, textAlignVertical: 'top' },
  stat: { flex: 1, paddingVertical: 12, alignItems: 'center', gap: 6 },
  statValue: { color: colors.text, fontWeight: '400', fontSize: 26 },
  empty: { backgroundColor: colors.card, borderRadius: 12, minHeight: 180, padding: 30, gap: 18, alignItems: 'center', justifyContent: 'center' },
  check: { width: 44, height: 48, borderRadius: 8, backgroundColor: '#333335', alignItems: 'center', justifyContent: 'center' },
  iconButton: { padding: 12 },
  sheetHeader: { padding: 20 },
  error: { color: '#ffa5a5', lineHeight: 22 },
  stack: { gap: 18, marginBottom: 20 },
  profileRow: { flexDirection: 'row', alignItems: 'center', gap: 20, paddingVertical: 12 },
  avatar: { backgroundColor: '#000000', width: 76, height: 76, borderRadius: 38, borderWidth: 1, borderColor: '#38383a' },
  footnote: { color: colors.muted, fontSize: 13, lineHeight: 20 },
  noticeOverlay: { position: 'absolute', left: 16, right: 16, zIndex: 10, alignItems: 'center' },
  notice: { width: '100%', maxWidth: 600, borderRadius: 12, backgroundColor: '#38251e', paddingHorizontal: 18, flexDirection: 'row', alignItems: 'center', gap: 8 },
});
