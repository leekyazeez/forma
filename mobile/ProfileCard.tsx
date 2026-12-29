import { useState } from "react";
import { Text, View } from "react-native";
import { useTracker } from "./tracker.tsx";
import { useTheme } from "./ThemeProvider.tsx";
import { GlassCard, SegmentedPill, PillButton, unitOptions } from "./ui.tsx";
import { Action, Field, Sheet } from "./NutritionUI.tsx";
import { decimal, convertFormValues, type Units } from "./measurements.ts";
import { editHeight, imperialHeight } from "./height.ts";
import { profileFields, weightInKg } from "./profile.ts";

export function ProfileCard() {
  const {profile,preferences:{units}} = useTracker();
  const {ui,color} = useTheme();
  const [editing,edit] = useState(false);
  const {height,weight,age,sex} = profileFields(profile,units);
  const metric = units === "metric";
  const summary = [sex && (sex === "male" ? "Male" : "Female"),age && age+" yr",
    height.cm && (metric ? height.cm+" cm" : height.feet+"′ "+height.inches+"″"),
    weight && weight+(metric ? " kg" : " lb")].filter(Boolean).join(" · ");
  return <GlassCard style={ui.row}>
    <Text style={[ui.heading,{color:color.avatarInk,backgroundColor:color.avatar,borderRadius:24,
      width:48,lineHeight:48,textAlign:"center",overflow:"hidden"}]}>{profile.initials || "ME"}</Text>
    <View style={{flex:1,gap:4}}>
      <Text style={ui.heading}>My Profile</Text>
      <Text style={ui.hint}>{summary || "Fill in measurements and calorie targets faster."}</Text>
    </View>
    <Action name="Edit profile" label="Edit" onPress={() => edit(true)}/>
    {editing && <Editor close={() => edit(false)}/>}
  </GlassCard>;
}

export function Editor({close,setup}:{close():void;setup?:(busy:boolean)=>void}) {
  const {profile,preferences,updatePreferences,updateProfile} = useTracker();
  const {ui} = useTheme();
  const [units,setUnits] = useState(preferences.units);
  const [fields,set] = useState(() => profileFields(profile,units));
  const [initials,setInitials] = useState(profile.initials ?? "");
  const [error,fail] = useState("");
  const [busy,wait] = useState(false);
  const [editedWeight,markWeight] = useState(false);
  const {sex,height,weight,age} = fields;
  const metric = units === "metric";
  function changeUnits(next: Units) {
    set({...fields,weight:convertFormValues({weight},units,next).weight ?? ""});
    setUnits(next);
  }
  async function save() {
    const hasHeight = metric ? height.cm.trim() : height.feet.trim() || height.inches.trim();
    const cm = hasHeight ? decimal(height.cm) : null;
    if (hasHeight && (!cm || cm <= 0 || imperialHeight(height).error)) return fail("Enter a valid height, including both feet and inches in Imperial.");
    if (age.trim() && (!Number.isInteger(decimal(age)) || decimal(age)<1 || decimal(age)>120)) return fail("Enter a whole age from 1 to 120.");
    if (weight.trim() && !(decimal(weight)>0)) return fail("Enter a positive weight.");
    wait(true); setup?.(true);
    try {
      await updateProfile({initials, sex, heightCm:cm, weightKg:editedWeight ? weightInKg(weight,units) : profile.weightKg,
        age:age.trim() ? decimal(age) : null});
      if (setup && units !== preferences.units) await updatePreferences({units});
      close();
    } catch {fail("Couldn’t save your profile. Please try again."); wait(false);} finally {setup?.(false);}
  }
  const body = <>
    <Text style={ui.hint}>All fields are optional. Changes apply to future logs.</Text>
    <View style={ui.row}>
      <Field text label="Initials" value={initials} hint="ME" set={s => setInitials(Array.from(s.toUpperCase()).slice(0,2).join(""))}/>
      <Field label="Age (years)" value={age} set={age => set({...fields,age})}/>
    </View>
    <Text style={ui.label}>Sex</Text>
    <SegmentedPill options={[["male","Male"],["female","Female"],["","Unset"]]} value={sex ?? ""}
      onSelect={s => set({...fields,sex:s || null})}/>
    <SegmentedPill options={unitOptions} value={units} onSelect={changeUnits}/>
    <View style={ui.row}>
      {metric ? <Field label="Height (cm)" value={height.cm} set={v => set({...fields,height:editHeight(height,"cm",v)})}/> :
        (["feet","inches"] as const).map(k => <Field key={k} label={k==="feet" ? "Feet" : "Inches"} value={height[k]}
          set={v => set({...fields,height:editHeight(height,k,v)})}/>)}
    </View>
    <Field label={metric ? "Weight (kg)" : "Weight (lb)"} value={weight} set={weight => {markWeight(true);set({...fields,weight});}}/>
    {!!error && <Text style={ui.error}>{error}</Text>}
    <PillButton label={setup ? "Next" : "Save profile"} disabled={busy} onPress={save}/>
  </>;
  return setup ? body : <Sheet title="My Profile" close={close} busy={busy}>{body}</Sheet>;
}
