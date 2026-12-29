import { profileFields, measurementPatch } from "../mobile/profile.ts";
import { GlassCard } from "../mobile/ui.tsx";
import { useTheme } from "../mobile/ThemeProvider.tsx";
import { AttachPhotos } from "../mobile/Photos.tsx";
import { discardCache } from "../mobile/photoFiles.ts";
import type { Photos } from "../src/photos.ts";
import { editHeight, imperialHeight } from "../mobile/height.ts";
import { MeasurementGuideModal } from "../mobile/MeasurementGuideModal.tsx";
import { guidesFor, type Guide } from "../mobile/guides.ts";
import { useEffect, useRef, useState } from "react";
import { Alert, Keyboard, Pressable, StyleSheet, Text, TextInput, View, useWindowDimensions } from "react-native";
import { CheckInCard } from "../mobile/CheckIns.tsx";
import { useToday } from "../mobile/useToday.ts";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Activity, Check, Info } from "../mobile/icons.ts";
import { methodRegistry, type Checklist, type Method, type Sex } from "../src/index.ts";
import {
  convertFormValues, evaluateForm, fieldsFor, type FormValues, type FieldKey, type Units,
} from "../mobile/measurements.ts";
import { font, methodIds, wideBreakpoint, themedStyles } from "../mobile/theme.ts";
import { PillButton, MethodPicker, ScreenContainer, SegmentedPill, unitOptions } from "../mobile/ui.tsx";
import { useTracker } from "../mobile/tracker.tsx";

function instructions(method: Method, sex: Sex) {
  if (method === "deurenberg") return "Deurenberg uses BMI, age and sex to estimate body fat.";
  if (method === "jacksonPollock3") {
    const sites = sex === "male" ? "chest, abdomen and thigh" : "triceps, suprailiac and thigh";
    return "Jackson-Pollock 3-site uses the sum of your " + sites + " skinfolds in millimeters.";
  }
  return sex === "male"
    ? "Use a tape measure. Measure your waist at the navel and your neck just below the larynx."
    : "Measure your natural waist, neck and the widest part of your hips with a tape measure.";
}

export default function Log() {
  const { color, ui, mode } = useTheme();
  const styles = sheets[mode];
  const router = useRouter();
  const today = useToday();
  const [workouts,showWorkouts] = useState(false);
  const { method: requested } = useLocalSearchParams<{ method?: Method }>();
  const { preferences, profile, updateProfile, save, updatePreferences } = useTracker();
  const { units, primaryMethod } = preferences;
  const wide = useWindowDimensions().width >= wideBreakpoint;
  const [method, setMethod] = useState<Method>(primaryMethod);
  const defaults = profileFields(profile,units);
  const [sex, setSex] = useState<Sex>(profile.sex ?? "male");
  const [sync,setSync] = useState(true);
  const [drafts, setDrafts] = useState<Photos>({});
  const [expanded, setExpanded] = useState(false);
  const [answers, setAnswers] = useState<Checklist>();
  const [height, setHeight] = useState(defaults.height);
  const [sites, setSites] = useState<Guide[]>([]);
  const [values, setValues] = useState<FormValues>({weight:defaults.weight,age:defaults.age});
  const [editing, setEditing] = useState<FieldKey>();
  const [touched, setTouched] = useState<Set<FieldKey>>(new Set());
  const [pending, setPending] = useState(false);
  const [failure, setFailure] = useState("");
  const previousUnits = useRef(units);
  const previousPrimary = useRef(primaryMethod);
  const previousProfile = useRef(profile);
  const patch = measurementPatch(profile,units,method,sex,height,values);

  useEffect(() => {
    const old = previousProfile.current;
    previousProfile.current = profile;
    if (old.heightCm !== profile.heightCm) setHeight(profileFields(profile,units).height);
    if (old.sex !== profile.sex) setSex(profile.sex ?? "male");
    if (old.weightKg !== profile.weightKg || old.age !== profile.age) {
      const next = profileFields(profile,units);
      setValues(v => ({...v,weight:old.weightKg === profile.weightKg ? v.weight : next.weight,
        age:old.age === profile.age ? v.age : next.age}));
    }
  },[profile,units]);

  useEffect(() => {
    if (primaryMethod !== previousPrimary.current && !values.waist && !values.neck && !values.skinfoldSum && !values.hips) {
      setMethod(primaryMethod);
    }
    previousPrimary.current = primaryMethod;
    if (requested && methodIds.includes(requested)) {
      setMethod(requested);
      setTouched(new Set());
      router.setParams({ method: undefined });
    }
  }, [requested, router, primaryMethod, values, height]);

  useEffect(() => {
    const previous = previousUnits.current;
    previousUnits.current = units;
    setValues(current => convertFormValues(current, previous, units));
  }, [units]);

  async function changeUnits(next: Units) {
    if (next === units || pending) return;
    setFailure("");
    setPending(true);
    try {
      await updatePreferences({ units: next });
    } catch {
      setFailure("Couldn’t change units. Please try again.");
    } finally {
      setPending(false);
    }
  }

  const fields = fieldsFor(method, sex, units);
  const split = units === "imperial" && method !== "jacksonPollock3";
  const converted = imperialHeight(height);
  const result = evaluateForm(method, sex, units, {
    ...values, height: split ? String(converted.total ?? "") : height.cm,
  });
  if (split && converted.error) result.errors.height = converted.error;

  async function submit() {
    Keyboard.dismiss();
    if (pending) return;
    if (!result.input) {
      setTouched(new Set(fields.map(field => field.key)));
      return;
    }
    setPending(true);
    setFailure("");
    try {
      await save(answers ? methodRegistry[method].parse({ ...result.input.rawInputs, checklist: answers }) : result.input, drafts);
      Object.values(drafts).forEach(discardCache);
      setDrafts({});
      setAnswers(undefined);
      setExpanded(false);
      let next = profile;
      if (sync && Object.keys(patch).length) {
        try { await updateProfile(patch); next = {...profile,...patch}; }
        catch { Alert.alert("Measurement saved","Your profile could not be updated. You can edit it in History."); }
      }
      const filled = profileFields(next,units);
      setValues({weight:filled.weight,age:filled.age});
      setHeight(filled.height);
      setSex(next.sex ?? "male");
      setSync(true);
      setTouched(new Set());
      router.navigate("/");
    } catch {
      setFailure("Couldn’t save this measurement. Check your device storage and try again.");
    } finally {
      setPending(false);
    }
  }

  return <ScreenContainer form>
    <Text accessibilityRole="header" style={ui.title}>Log measurement</Text>
    <View style={ui.row}>
      <View style={{flex:1}}><PillButton secondary label="Add food" onPress={() => router.navigate("/nutrition?action=add")}/></View>
      <View style={{flex:1}}><PillButton secondary label="Check in" onPress={() => showWorkouts(!workouts)}/></View>
    </View>
    {workouts && <CheckInCard today={today}/>}
    <View style={[styles.content, wide && ui.split]}>
      <GlassCard style={[styles.settings, wide && { flex: 1 }]}>
        <View style={ui.block}>
          <Text style={ui.label}>Measurement method</Text>
          <MethodPicker value={method} disabled={pending} onSelect={id => {
            setMethod(id);
            setTouched(new Set());
            setFailure("");
          }} />
          <Text style={ui.hint}>{instructions(method, sex)}</Text>
        </View>
        <View style={styles.options}>
          <View style={styles.option}>
            <Text style={ui.label}>Sex</Text>
            <SegmentedPill<Sex> value={sex} disabled={pending} onSelect={setSex} options={[["male", "Male"], ["female", "Female"]]} />
          </View>
          <View style={styles.option}>
            <Text style={ui.label}>Units</Text>
            <SegmentedPill value={units} disabled={pending} onSelect={changeUnits} options={unitOptions} />
          </View>
        </View>
      </GlassCard>

      <View style={ui.row}>
      <View style={{flex:1}}><PillButton secondary label="Add food" onPress={() => router.navigate("/nutrition?action=add")}/></View>
      <View style={{flex:1}}><PillButton secondary label="Check in" onPress={() => showWorkouts(!workouts)}/></View>
    </View>
    {workouts && <CheckInCard today={today}/>}
    <View style={[styles.content, wide && { flex: 1.1 }]}>
        <GlassCard style={[styles.inputs]}>
          <Text style={ui.heading}>Measurements</Text>
          {fields.map(({ key, label, unit }) => {
            const guides = guidesFor(method, sex, key);
            const parts = key === "height" && split ? ["feet", "inches"] as const : [key] as const;
            const entered = key === "height" ? (split ? height.feet && height.inches : height.cm) : values[key];
            const message = touched.has(key) || entered ? result.errors[key] : undefined;
            return <View key={key}>
              <View style={[ui.between, split && key === "height" && styles.heightRow]}>
                <View style={ui.row}>
                  <View><Text style={ui.label}>{label}</Text>
                    {key === "weight" && method !== "deurenberg" && <Text style={ui.hint}>Optional</Text>}</View>
                  {!!guides.length && <Pressable accessibilityRole="button" accessibilityLabel={"How to measure " + label}
                    hitSlop={8} style={styles.help} onPress={() => { Keyboard.dismiss(); setSites(guides); }}>
                    <Text style={styles.question}>?</Text>
                  </Pressable>}
                </View>
                {parts.map(part => {
                  const field = part === "height" ? "cm" : part;
                  const isHeight = field === "feet" || field === "inches" || field === "cm";
                  const integer = field === "feet" || field === "age";
                  return <View key={part} style={[styles.inputBox, parts.length === 2 && styles.half,
                    editing === key && styles.focus, !!message && styles.invalid]}>
                    <TextInput
                      accessibilityLabel={field === "feet" ? "Feet" : field === "inches" ? "Inches" : label}
                      placeholder="0" placeholderTextColor={color.placeholder} style={styles.input}
                      value={isHeight ? height[field] : values[field] ?? ""} editable={!pending} selectTextOnFocus
                      keyboardType={integer ? "number-pad" : "decimal-pad"}
                      inputMode={integer ? "numeric" : "decimal"} returnKeyType="done"
                      onFocus={() => setEditing(key)}
                      onBlur={() => {
                        setEditing(undefined);
                        setTouched(current => new Set(current).add(key));
                      }}
                      onChangeText={text => {
                        if (isHeight) setHeight(current => editHeight(current, field, text));
                        else setValues(previous => ({ ...previous, [key]: text }));
                      }}
                    />
                    <Text style={styles.unit}>{field === "feet" ? "ft" : unit}</Text>
                  </View>;
                })}
              </View>
              {!!message && <Text style={styles.fieldError} accessibilityLiveRegion="polite">{message}</Text>}
            </View>;
          })}
          {!!result.error && <Text style={ui.error} accessibilityLiveRegion="polite">{result.error}</Text>}
        </GlassCard>

        <GlassCard style={[ui.block]}>
          <Pressable accessibilityRole="button" accessibilityState={{ expanded }} style={ui.between}
            onPress={() => setExpanded(!expanded)}>
            <Text style={ui.label}>Consistency checklist</Text>
            <Text style={ui.hint}>{answers ? Object.values(answers).filter(Boolean).length + "/3" : "Optional"} {expanded ? "−" : "+"}</Text>
          </Pressable>
          {expanded && ([["morning", "Measured in the morning"], ["fasting", "Before eating or drinking"],
            ["relaxed", "Relaxed posture / normal exhale"]] as const).map(([key, label]) =>
            <Pressable key={key} disabled={pending} style={[ui.row, { minHeight: 42 }]} accessibilityRole="checkbox"
              accessibilityState={{ checked: !!answers?.[key] }} onPress={() => setAnswers(prev => ({
                ...(prev ?? { morning: false, fasting: false, relaxed: false }), [key]: !prev?.[key],
              }))}>
              <View style={{ width: 22, height: 22, borderRadius: 6, borderWidth: 1, borderColor: color.accent,
                backgroundColor: answers?.[key] ? color.accent : color.card }}>
                {answers?.[key] && <Check size={20} color={color.onAccent} />}
              </View>
              <Text style={[ui.body, { flex: 1 }]}>{label}</Text>
            </Pressable>)}
        </GlassCard>
        <AttachPhotos drafts={drafts} change={setDrafts} pending={pending} setPending={setPending} />
        <View style={styles.preview}>
          <View style={ui.between}>
            <View style={ui.row}>
              <Activity size={19} color={color.accent} />
              <Text style={styles.previewLabel}>Body fat estimate</Text>
            </View>
            <Text style={styles.previewValue} accessibilityLiveRegion="polite">
              {result.estimate?.toFixed(1) ?? "—"}%
            </Text>
          </View>
          <View style={ui.row}>
            <Info size={14} color={color.textSecondary} />
            <Text style={[ui.hint, { flex: 1 }]}>An estimate only, not a medical diagnosis.</Text>
          </View>
        </View>
        {!!failure && <Text style={ui.error} accessibilityRole="alert">{failure}</Text>}
        {Object.keys(patch).length > 0 && <Pressable accessibilityRole="checkbox" aria-checked={sync}
          disabled={pending} style={[ui.row,{minHeight:44}]} onPress={() => setSync(v => !v)}>
          <View style={{width:22,height:22,borderWidth:1,borderColor:color.accent,borderRadius:6,backgroundColor:sync ? color.accent : color.card}}>
            {sync && <Check size={20} color={color.onAccent}/>}
          </View>
          <Text style={ui.hint}>Update saved profile</Text>
        </Pressable>}
        <PillButton label="Save measurement" icon={Check} onPress={submit} disabled={pending} />
      </View>
    </View>
    {!!sites.length && <MeasurementGuideModal sites={sites} close={() => setSites([])} />}
  </ScreenContainer>;
}

const sheets = themedStyles(({ color, ui }) => StyleSheet.create({
  heightRow: { gap: 6 },
  half: { flex: 1, minWidth: 65, paddingRight: 7, gap: 4 },
  help: { width: 21, height: 21, borderRadius: 11, backgroundColor: color.mint, alignItems: "center", justifyContent: "center" },
  question: { color: color.accent, fontFamily: font.bold, fontSize: 13 },
  content: { gap: 16 },
  settings: { gap: 14 },
  options: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  option: { flexGrow: 1, flexBasis: 144, gap: 8 },
  inputs: { gap: 10 },
  inputBox: { flexDirection: "row", backgroundColor: color.background, borderColor: color.border, borderWidth: 1,
    alignItems: "center", width: "52%", minHeight: 46, borderRadius: 13, paddingRight: 13, gap: 8 },
  input: { flex: 1, minWidth: 0, width: 0, paddingLeft: 10, paddingVertical: 10, outlineWidth: 0, textAlign: "right",
    fontFamily: font.semibold, color: color.textPrimary, fontSize: 17, fontVariant: ["tabular-nums"] },
  unit: { fontFamily: font.medium, fontSize: 14, color: color.textSecondary },
  focus: { borderColor: color.accent, backgroundColor: color.card },
  invalid: { borderColor: color.danger, backgroundColor: color.invalid },
  fieldError: { ...ui.error, marginTop: 5, textAlign: "right" },
  preview: { gap: 6, backgroundColor: color.mint, paddingHorizontal: 18, paddingVertical: 14, borderRadius: 20 },
  previewLabel: { color: color.accent, fontFamily: font.bold, fontSize: 16, letterSpacing: -0.4 },
  previewValue: { color: color.accent, fontFamily: font.bold, fontSize: 28, letterSpacing: -1 },
}));
