import { useEffect, useRef, type ReactNode } from "react";
import { Animated, Pressable, StyleSheet, View, type PressableProps, type ViewProps } from "react-native";
import { useTheme } from "./ThemeProvider.tsx";
import { haptic } from "./haptics.ts";

const Touch = Animated.createAnimatedComponent(Pressable);
export function PressableScale({ style, onPressIn, onPressOut, ...props }: Omit<PressableProps,"style"> & Pick<ViewProps,"style">) {
  const scale = useRef(new Animated.Value(1)).current;
  function spring(toValue: number) {
    Animated.spring(scale,{ toValue, stiffness: 450, damping: 21, mass: 0.65, useNativeDriver: true }).start();
  }
  return <Touch {...props} style={[style,{ transform:[{scale}] }]}
    onPressIn={e => { spring(0.96); void haptic(); onPressIn?.(e); }}
    onPressOut={e => { spring(1); onPressOut?.(e); }}/>;
}

export function Pulse({active, children}: {active: boolean; children: ReactNode}) {
  const amount = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!active) return;
    const step = (toValue: number) => Animated.timing(amount,{toValue, duration:1200, isInteraction:false, useNativeDriver:true});
    const pulse = Animated.loop(Animated.sequence([step(1),step(0)]));
    pulse.start();
    return () => { pulse.stop(); amount.setValue(0); };
  },[active,amount]);
  return <Animated.View style={{ transform:[{scale:amount.interpolate({inputRange:[0,1],outputRange:[1,1.065]})}] }}>{children}</Animated.View>;
}

export function CelebrationOverlay() {
  const {color} = useTheme();
  const t = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const burst = Animated.timing(t,{toValue:1,duration:900,useNativeDriver:true});
    burst.start();
    return () => burst.stop();
  },[t]);
  const palette = [color.accent,color.accentGreen,color.accentOrange,color.accentYellow];
  return <View pointerEvents="none" style={[StyleSheet.absoluteFill,{alignItems:"center",justifyContent:"center"}]}>
    {Array.from({length:24},(_,i) => {
      const a = i * Math.PI / 12, r = 88 + i*43 % 110, size = 4 + i%5;
      const tint = palette[i%4];
      return <Animated.View key={i} style={{position:"absolute",width:size,height:size,borderRadius:6,backgroundColor:tint,
        shadowColor:tint,shadowOpacity:0.75,shadowRadius:5,shadowOffset:{width:0,height:0},
        opacity:t.interpolate({inputRange:[0,0.5,1],outputRange:[1,1,0]}),
        transform:[{translateX:Animated.multiply(t,r*Math.cos(a))},{translateY:Animated.multiply(t,r*Math.sin(a))}]}}/>;
    })}
  </View>;
}
