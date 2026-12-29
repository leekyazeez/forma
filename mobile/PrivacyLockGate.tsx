import { createContext, useContext, useEffect, useReducer, useRef, useState, type ReactNode } from "react";
import { AppState, Keyboard, Modal, Platform, Settings, StyleSheet, Text, View, type ModalProps } from "react-native";
import * as Auth from "expo-local-authentication";
import { useTracker } from "./tracker.tsx";
import { useTheme } from "./ThemeProvider.tsx";
import { Button } from "./ui.tsx";
import { covered, initialLock, transition, type Phase } from "./device.ts";

const Shield = createContext(false);
// Native modals are presented above the root view and need their own cover.
export function PrivateModal({ children, ...props }: ModalProps) {
  const hidden = useContext(Shield);
  const { color } = useTheme();
  return <Modal {...props} visible={!hidden && (props.visible ?? true)}
    animationType={hidden ? "none" : props.animationType}>
    {hidden ? <View style={{ flex: 1, backgroundColor: color.background }} /> : children}
  </Modal>;
}
function phase(value: string | null | undefined): Phase {
  return value === "active" || value === "background" ? value : "inactive";
}

export function PrivacyLockGate({ children }: { children: ReactNode }) {
  const { settings: { privacyLockEnabled: enabled } } = useTracker();
  const { ui, color } = useTheme();
  const [state, dispatch] = useReducer(transition, enabled, value => initialLock(value, phase(AppState.currentState)));
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const pending = useRef(false);
  const hidden = covered(state);
  useEffect(() => {
    if (Platform.OS === "ios") Settings.set({ FormaPrivacy: enabled });
    if (enabled !== state.enabled) dispatch(enabled ? "enable" : "disable");
  }, [enabled, state.enabled]);
  useEffect(() => {
    const sub = AppState.addEventListener("change", status => dispatch(phase(status)));
    dispatch(phase(AppState.currentState));
    return () => sub.remove();
  }, []);
  useEffect(() => { if (hidden) Keyboard.dismiss(); }, [hidden]);

  async function unlock() {
    if (pending.current || !state.locked || AppState.currentState !== "active") return;
    pending.current = true;
    dispatch("prompt");
    setBusy(true);
    setFailed(false);
    let success = false;
    try {
      const result = await Auth.authenticateAsync({ promptMessage: "Unlock your tracker", disableDeviceFallback: false });
      success = result.success;
    } catch {
      // Stay locked when the native prompt fails.
    } finally {
      dispatch({ success, generation: state.generation });
      setFailed(!success);
      pending.current = false;
      setBusy(false);
    }
  }
  useEffect(() => {
    if (state.auto && state.phase === "active" && !busy) void unlock();
  }, [state.auto, state.phase, state.generation, busy]);

  return <Shield.Provider value={hidden}>
    <View style={{ flex: 1, backgroundColor: color.background }}>
      <View style={{ flex: 1, opacity: hidden ? 0 : 1 }} pointerEvents={hidden ? "none" : "auto"}
        accessibilityElementsHidden={hidden} importantForAccessibility={hidden ? "no-hide-descendants" : "auto"}>
        {children}
      </View>
      {hidden && <View accessibilityViewIsModal style={[StyleSheet.absoluteFill, {
        backgroundColor: color.background, padding: 32, gap: 18, justifyContent: "center", alignItems: "center",
      }]}>
        <Text style={ui.title}>Forma is locked</Text>
        {failed && <Text style={ui.hint}>Still locked. Tap Unlock to try again.</Text>}
        <Button label="Unlock" disabled={busy || state.phase !== "active"} onPress={unlock} />
      </View>}
    </View>
  </Shield.Provider>;
}
