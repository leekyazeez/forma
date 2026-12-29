import { useEffect, useRef, useState } from "react";
import { Animated, AppState, Linking, Pressable, StyleSheet, Text, View } from "react-native";
import { CameraView, useCameraPermissions, type CameraType } from "expo-camera";
import { SafeAreaView } from "react-native-safe-area-context";
import X from "lucide-react-native/icons/x";
import SwitchCamera from "lucide-react-native/icons/switch-camera";
import { PrivateModal } from "./PrivacyLockGate.tsx";
import { ThemeRoot, useTheme } from "./ThemeProvider.tsx";
import { useTracker } from "./tracker.tsx";
import { PillButton, SegmentedPill } from "./ui.tsx";
import { font } from "./theme.ts";
import { haptic } from "./haptics.ts";
import { discardCache, discardDraft, storeCapture } from "./photoFiles.ts";
import { startCountdown } from "./countdown.ts";
import type { Timer } from "./profile.ts";
import type { Slot } from "../src/photos.ts";

type Props = {slot:Slot; close():void; attach(uri:string):void};
export function TimerCameraModal(props:Props) {
  return <PrivateModal animationType="fade" presentationStyle="fullScreen" onRequestClose={props.close}>
    <ThemeRoot preference="dark"><CameraSession {...props}/></ThemeRoot>
  </PrivateModal>;
}

function CameraSession({slot,close,attach}:Props) {
  const {color,ui} = useTheme();
  const {profile,updateProfile} = useTracker();
  const [permission,request,refresh] = useCameraPermissions();
  const [timer,choose] = useState(profile.preferredCameraTimer);
  const [facing,flip] = useState<CameraType>("front");
  const [ready,setReady] = useState(false);
  const [active,setActive] = useState(true);
  const [count,setCount] = useState(0);
  const [busy,wait] = useState(false);
  const [error,fail] = useState("");
  const [saving,persisting] = useState(false);
  const camera = useRef<CameraView>(null);
  const cancel = useRef<(() => void) | null>(null);
  const generation = useRef(0);
  const flash = useRef(new Animated.Value(0)).current;
  const locked = busy || !!count;

  function stop() {
    generation.current++;
    cancel.current?.();
    cancel.current = null;
  }
  useEffect(() => {
    const subscription = AppState.addEventListener("change",state => {
      const visible = state === "active";
      setActive(visible);
      if (!visible) {
        stop(); setCount(0); setReady(false); wait(false);
      } else void refresh().catch(() => fail("Check camera access in Settings."));
    });
    return () => { stop(); subscription.remove(); };
  },[refresh]);

  async function select(seconds:Timer) {
    choose(seconds); persisting(true); fail("");
    try { await updateProfile({preferredCameraTimer:seconds}); }
    catch { fail("Timer changed for this session only."); }
    finally { persisting(false); }
  }

  async function capture() {
    const id = generation.current;
    setCount(0);
    if (!camera.current || AppState.currentState !== "active") return;
    wait(true);
    try {
      void haptic("Medium");
      const shot = camera.current.takePictureAsync({quality:0.9});
      flash.setValue(0.88);
      Animated.timing(flash,{toValue:0,duration:200,useNativeDriver:true}).start();
      const picture = await shot;
      if (id !== generation.current) return discardCache(picture.uri);
      const path = await storeCapture(picture.uri);
      if (id !== generation.current) return discardDraft(path);
      attach(path);
    } catch {
      if (id === generation.current) { wait(false); fail("Couldn’t take this photo. Check storage and try again."); }
    }
  }

  function shutter() {
    if (cancel.current) { stop(); setCount(0); return; }
    if (!ready || busy) return;
    fail("");
    cancel.current = startCountdown(timer,n => {setCount(n); void haptic();},() => {
      cancel.current = null;
      void capture();
    });
    if (!timer) cancel.current = null;
  }

  return <SafeAreaView style={{flex:1,backgroundColor:color.cameraBackground}}>
    <View style={[ui.row,{padding:10,gap:6}]}>
      <Pressable accessibilityRole="button" accessibilityLabel="Close camera" style={{padding:10}} onPress={() => {stop();close();}}>
        <X size={24} color={color.photoText}/>
      </Pressable>
      <View style={{flex:1}}>
        <SegmentedPill<Timer> value={timer} disabled={locked || saving} onSelect={select}
          options={[[0,"Off"],[3,"3s"],[5,"5s"],[10,"10s"]]}/>
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel="Flip camera" disabled={locked}
        style={{padding:10,opacity:locked ? 0.4 : 1}} onPress={() => {setReady(false);fail("");flip(f => f==="front" ? "back" : "front");}}>
        <SwitchCamera size={24} color={color.photoText}/>
      </Pressable>
    </View>
    <View style={{flex:1,justifyContent:"center",alignItems:"center",overflow:"hidden"}}>
      {permission?.granted ? active && <CameraView key={facing} ref={camera} style={StyleSheet.absoluteFill}
        facing={facing} mode="picture" onCameraReady={() => setReady(true)}
        onMountError={() => {stop();setCount(0);setReady(false);fail("Camera unavailable. Flip the camera or choose a library photo.");}}/> :
        <View style={{padding:28,gap:18}}>
          <Text style={ui.heading}>Camera access</Text>
          <Text style={ui.body}>{permission?.canAskAgain === false
            ? "Enable camera access in Settings or close the camera and choose a library photo."
            : "Allow camera access to take a private progress photo. Photos stay on this device."}</Text>
          <PillButton label={permission?.canAskAgain === false ? "Open Settings" : "Allow camera"}
            onPress={async () => {
              try { if (permission?.canAskAgain === false) await Linking.openSettings(); else await request(); }
              catch { fail("Open device Settings to allow camera access."); }
            }}/>
        </View>}
      {count > 0 && <Text accessibilityLiveRegion="polite" style={{fontFamily:font.extra,fontSize:144,color:color.photoText,
        textShadowColor:color.cameraBackground,textShadowRadius:18}}>{count}</Text>}
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill,{backgroundColor:color.photoText,opacity:flash}]}/>
    </View>
    <View style={{alignItems:"center",gap:10,padding:18}}>
      {!!error && <Text style={ui.error}>{error}</Text>}
      {permission?.granted && <Pressable accessibilityRole="button" accessibilityLabel={count ? "Cancel countdown" : "Take photo"}
        disabled={!ready || busy} onPress={shutter} style={{opacity:ready && !busy ? 1 : 0.45,width:82,height:82,
          borderRadius:41,borderWidth:4,borderColor:color.shutter,alignItems:"center",justifyContent:"center"}}>
        {count ? <X size={38} color={color.photoText}/> : <View style={{width:64,height:64,borderRadius:32,backgroundColor:color.photoText}}/>}
      </Pressable>}
      <Text style={ui.label}>{slot==="front" ? "Front Photo" : "Side Photo"}{count ? " · Cancel" : ""}</Text>
    </View>
  </SafeAreaView>;
}
