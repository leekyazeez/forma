import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { Animated, KeyboardAvoidingView, Platform, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { useTracker } from "./tracker.tsx";
import { useTheme } from "./ThemeProvider.tsx";
import { PrivateModal } from "./PrivacyLockGate.tsx";
import { GlassCard, MethodPicker, PillButton, SegmentedPill } from "./ui.tsx";
import { PressableScale } from "./Motion.tsx";
import { Field } from "./NutritionUI.tsx";
import { Editor } from "./ProfileCard.tsx";
import { Awards } from "./Awards.tsx";
import { DeviceControls } from "./DeviceControls.tsx";
import { shouldStartSetup } from "./device.ts";
import { decimal } from "./measurements.ts";
import { Activity, Target, Plus, Ruler, ScanLine, Flame, Check } from "./icons.ts";

const tour = [
  [Target,"Your Daily Ring","Tap the Home ring to switch between Body Fat and Calories. See your latest estimate or how much you’ve eaten today."],
  [Plus,"Quick Logging","Tap the cyan + in the tab bar to log a measurement. Choose Add food or Check in for a meal or workout."],
  [Ruler,"Guided Measurements","Unsure where to measure? Tap ? beside a tape or caliper field for an offline diagram."],
  [ScanLine,"Hands-Free Photos & Slider","Set a 3, 5 or 10 second timer to take a private photo. Drag the slider in Compare to see changes between matching views."],
  [Flame,"Streaks, Menu & Backups","Log rest days to keep your streak going. Open ☰ for Awards or Settings, where you can export measurements as JSON or CSV."],
] as const;
const steps = ["Forma","Your Profile","Tracking & Goals","Privacy & Ready"];
type Panel = "drawer" | "help" | "setup" | "tour";
const Guides = createContext<(panel:Panel,compare?:()=>void)=>void>(()=>{});

export function MenuButton({compare}:{compare():void}) {
  const open = useContext(Guides);
  const {color} = useTheme();
  return <PressableScale accessibilityRole="button" accessibilityLabel="Open menu" onPress={()=>open("drawer",compare)}
    style={{width:44,height:44,borderRadius:22,alignItems:"center",justifyContent:"center",backgroundColor:color.glass}}>
    <Text style={{fontSize:22,color:color.textPrimary}}>☰</Text>
  </PressableScale>;
}

export function ReplayRows() {
  const open = useContext(Guides);
  const {ui} = useTheme();
  return <GlassCard style={ui.block}>
    <Text style={ui.heading}>Setup Guide & Tour</Text>
    <PillButton secondary label="Replay Setup Guide" onPress={()=>open("setup")}/>
    <PillButton secondary label="Take App Tour" onPress={()=>open("tour")}/>
  </GlassCard>;
}

function Progress({step,count}:{step:number;count:number}) {
  const {color} = useTheme();
  const value = useRef(new Animated.Value(-1)).current;
  useEffect(()=>{
    const animation = Animated.timing(value,{toValue:step,duration:270,useNativeDriver:false});
    animation.start();
    return ()=>animation.stop();
  },[step,value]);
  return <View style={{flexDirection:"row",gap:6,alignSelf:"center"}} accessibilityLabel={`Step ${step+1} of ${count}`}>
    {Array.from({length:count},(_,i)=><Animated.View key={i} style={{
      height:count===4?5:9,width:count===4?31:9,borderRadius:6,backgroundColor:color.accent,
      opacity:value.interpolate({inputRange:[i-1,i],outputRange:[0.18,1],extrapolate:"clamp"})
    }}/>)}
  </View>;
}

function Tracking({next,wait,busy}:{next():void;wait(b:boolean):void;busy:boolean}) {
  const {preferences,fitness,updatePreferences,updateFitness} = useTracker();
  const {ui} = useTheme();
  const [primaryMethod,select] = useState(preferences.primaryMethod);
  const [target,edit] = useState(String(preferences.goals?.bodyFat ?? ""));
  const [goal,set] = useState(fitness.weeklyWorkoutGoal);
  const [error,fail] = useState("");
  async function save(){
    const goals = {...preferences.goals};
    if (target.trim()) {
      goals.bodyFat = decimal(target);
      if (!(goals.bodyFat>0 && goals.bodyFat<100)) return fail("Enter a target between 0 and 100% or leave it blank.");
    } else delete goals.bodyFat;
    wait(true);
    try {
      await updatePreferences({primaryMethod,goals});
      if (goal!==fitness.weeklyWorkoutGoal) await updateFitness({goal});
      next();
    } catch {fail("Couldn’t save goals. Please try again.");}
    finally {wait(false);}
  }
  return <>
    <Text style={ui.label}>Primary method</Text>
    <MethodPicker value={primaryMethod} onSelect={select}/>
    <Text style={ui.hint}>{{navy:"Use a tape measure for neck, waist and hips as needed.",deurenberg:"Use your height, weight, age and sex.",jacksonPollock3:"Use calipers at three sites."}[primaryMethod]}</Text>
    <Field label="Body fat target (%) · optional" value={target} set={edit}/>
    <Text style={ui.label}>Workouts per week</Text>
    <SegmentedPill<number> options={[1,2,3,4,5,6,7].map(n=>[n,String(n)])} value={goal} onSelect={set}/>
    {!!error && <Text style={ui.error}>{error}</Text>}
    <PillButton label="Next" disabled={busy} onPress={save}/>
  </>;
}

export function GuideProvider({children}:{children:ReactNode}) {
  const {settings,saveSettings,entries,profile,fitness,nutrition} = useTracker();
  const {ui,color} = useTheme();
  const router = useRouter();
  const [panel,setPanel] = useState<Panel|null>(()=>shouldStartSetup(settings,profile,
    !!(entries.length || fitness.rows.length || nutrition.logs.length || nutrition.foods.length)) ? "setup" : null);
  const compare = useRef<(()=>void)|undefined>(undefined);
  const [step,move] = useState(0);
  const [busy,wait] = useState(false);
  const [error,fail] = useState("");
  const fade = useRef(new Animated.Value(0)).current;
  const touring = panel==="tour";
  const drawer = panel==="drawer" || panel==="help";
  const [Icon,title,body] = tour[step] ?? tour[0];
  useEffect(()=>{
    fade.setValue(0);
    const animation = Animated.timing(fade,{toValue:1,duration:240,useNativeDriver:Platform.OS!=="web"});
    animation.start();
    return ()=>animation.stop();
  },[fade,panel,step]);
  function open(next:Panel|null,action?:()=>void){
    if(action) compare.current=action;
    move(0); fail(""); setPanel(next);
  }
  async function finish(destination?:"tour"|"home"){
    if(busy)return;
    wait(true);
    try {
      await saveSettings({...settings,[touring?"hasCompletedTour":"hasCompletedSetup"]:true});
      if(destination)router.navigate("/");
      open(destination==="tour"?"tour":null);
    }catch{fail("Couldn’t save progress. Please try again.");}
    finally{wait(false);}
  }
  const next = ()=>move(step+1);
  function back(){
    if(busy)return;
    if(panel==="help")open("drawer");
    else if(drawer)open(null);
    else if(step)move(step-1);
    else void finish();
  }
  return <Guides.Provider value={open}>
    <View style={{flex:1,filter:touring && (Platform.OS==="web" || Platform.OS==="android") ? "blur(7px)" : undefined}}
      accessibilityElementsHidden={!!panel} importantForAccessibility={panel?"no-hide-descendants":"auto"}>{children}</View>
    {panel && <PrivateModal transparent animationType="fade" onRequestClose={back}>
      <SafeAreaView style={{flex:1,backgroundColor:color.overlay}}>
        <KeyboardAvoidingView style={{flex:1}} behavior={Platform.OS==="ios"?"padding":undefined}>
          <ScrollView key={panel+step} keyboardShouldPersistTaps="handled" contentContainerStyle={{
            flexGrow:1,justifyContent:drawer?"flex-start":"center",alignItems:drawer?"flex-start":"center",padding:16
          }}>
            <GlassCard style={{width:"100%",maxWidth:drawer?360:460,backgroundColor:color.card,gap:18}}>
              {drawer ? <>
                {panel==="drawer" ? <>
                  <Text style={ui.title}>Forma</Text>
                  <PillButton label="Setup Guide & Tour" onPress={()=>open("help")}/>
                  <PillButton secondary label="Settings" onPress={()=>{open(null);router.navigate("/history");}}/>
                  <PillButton secondary label="Compare readings" onPress={()=>{open(null);compare.current?.();}}/>
                  <Awards/>
                </> : <ReplayRows/>}
                <PillButton secondary label={panel==="help"?"Back":"Close"} onPress={back}/>
              </> : <>
                <View style={ui.between}>
                  <Progress step={step} count={touring?5:4}/>
                  <PressableScale accessibilityRole="button" disabled={busy} onPress={()=>finish()} style={{padding:10}}>
                    <Text style={ui.hint}>Skip</Text>
                  </PressableScale>
                </View>
                <Animated.View style={{gap:16,opacity:fade,transform:[{translateX:fade.interpolate({inputRange:[0,1],outputRange:[14,0]})}]}}>
                  {touring ? <>
                    <View style={{alignSelf:"center",padding:20,borderRadius:40,backgroundColor:color.faint}}><Icon size={36} color={color.accent}/></View>
                    <Text style={[ui.title,{textAlign:"center"}]}>{title}</Text>
                    <Text style={[ui.hint,{fontSize:17,lineHeight:26,textAlign:"center"}]}>{body}</Text>
                    <PillButton disabled={busy} label={step===4?"Done":"Next"} onPress={step===4?()=>finish():next}/>
                  </> : <>
                    {step===0 && <Activity size={48} color={color.accent}/>}
                    <Text style={ui.title}>{steps[step]}</Text>
                    {step===0 && <>
                      {["Track privately, 100% offline on this device.","Estimate body fat with three methods.","Your progress photos are never uploaded."].map(line=>
                        <View key={line} style={ui.row}><Check color={color.accentGreen}/><Text style={[ui.label,{flex:1}]}>{line}</Text></View>)}
                      <PillButton label="Next" onPress={next}/>
                    </>}
                    {step===1 && <Editor setup={wait} close={next}/>}
                    {step===2 && <Tracking wait={wait} busy={busy} next={next}/>}
                    {step===3 && <>
                      <Text style={ui.hint}>{Platform.OS==="web"?"Face ID / Passcode Lock and weekly measurement reminders are available in the mobile app.":"Both options are optional. Change them anytime in Settings."}</Text>
                      <DeviceControls setup={wait}/>
                      <PillButton disabled={busy} label="Finish & Start Tour" onPress={()=>finish("tour")}/>
                      <PillButton disabled={busy} secondary label="Go to Dashboard" onPress={()=>finish("home")}/>
                    </>}
                  </>}
                </Animated.View>
                {!!step && <PillButton secondary label="Back" disabled={busy} onPress={back}/>}
                {!!error && <Text style={ui.error}>{error}</Text>}
              </>}
            </GlassCard>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </PrivateModal>}
  </Guides.Provider>;
}
