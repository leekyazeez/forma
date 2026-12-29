import { useState } from "react";
import { Text, View } from "react-native";
import Svg, { Polygon } from "react-native-svg";
import { awards, calculateLevelFromXp } from "./awardsConfig.ts";
import { useRewards } from "./Rewards.tsx";
import { useTheme } from "./ThemeProvider.tsx";
import { GlassCard } from "./ui.tsx";
import { Sheet } from "./NutritionUI.tsx";
import { PressableScale } from "./Motion.tsx";
import { ArrowLeftRight, Carrot, ChevronRight, Dumbbell, Flame, HeartPulse, Ruler, ScanLine, Target, ChartNoAxesCombined } from "./icons.ts";

const symbols = [Dumbbell, Flame, HeartPulse, ArrowLeftRight, Target, Ruler, ChartNoAxesCombined, ScanLine, Carrot];
function Badge({index, size, earned}:{index:number;size:number;earned:boolean}) {
  const {color} = useTheme();
  const tint = earned ? color[awards[index]![3]] : color.textSecondary;
  const Icon = symbols[index]!;
  return <View style={{width:size,height:size,alignItems:"center",justifyContent:"center",opacity:earned ? 1 : 0.48}}>
    <Svg width={size} height={size} viewBox="0 0 48 48" style={{position:"absolute"}}>
      <Polygon points="24,2 43,13 43,35 24,46 5,35 5,13" strokeLinejoin="round"
        strokeWidth={2} stroke={tint} fill={tint} fillOpacity={earned ? 0.15 : 0}/>
    </Svg>
    <Icon size={size*0.46} color={tint}/>
  </View>;
}

export function Awards() {
  const {color,ui} = useTheme();
  const {dates,xp} = useRewards();
  const [open,show] = useState(false);
  const {level,remaining,progress} = calculateLevelFromXp(xp);
  const count = awards.filter(([id]) => dates[id]).length;
  return <>
    <PressableScale accessibilityRole="button" accessibilityLabel="Awards" onPress={() => show(true)}>
      <GlassCard style={{gap:12}}>
        <View style={[ui.between,{gap:0}]}>
          <View style={ui.row}><Text style={ui.heading}>Awards</Text><ChevronRight size={16} color={color.textSecondary}/></View>
          <Text style={[ui.label,{color:color.accent}]}>Level {level} · {xp} XP</Text>
        </View>
        <View style={[ui.between,{gap:0}]}>
          {awards.map(([id],i) => <View key={id} style={{flex:1,alignItems:"center"}}><Badge index={i} size={27} earned={!!dates[id]}/></View>)}
        </View>
      </GlassCard>
    </PressableScale>
    {open && <Sheet title="Awards" close={() => show(false)}>
      <View style={ui.between}><Text style={ui.title}>Level {level}</Text><Text style={ui.label}>{xp} XP</Text></View>
      <View style={{backgroundColor:color.faint,height:8,borderRadius:8}}>
        <View style={{width:`${progress*100}%`,height:8,borderRadius:8,backgroundColor:color.accentGreen}}/>
      </View>
      <Text style={ui.hint}>{remaining} XP to level {level+1} · {count} of {awards.length} unlocked</Text>
      {awards.map(([id,name,hint],i) => {
        const date = dates[id];
        return <View key={id} style={[ui.row,{paddingVertical:10,borderTopWidth:1,borderColor:color.border}]}>
          <Badge index={i} size={50} earned={!!date}/>
          <View style={{flex:1,gap:3}}>
            <Text style={ui.label}>{name}</Text>
            <Text style={ui.hint}>{hint}</Text>
            <Text style={[ui.hint,date && {color:color.accentGreen}]}>{date ? "Unlocked " + new Date(date).toLocaleDateString() : "Locked"} · 50 XP</Text>
          </View>
        </View>;
      })}
      <Text style={ui.hint}>Each saved workout earns 25 XP, a measurement 20 XP and a food log 10 XP. Badges stay earned even if you remove a log.</Text>
    </Sheet>}
  </>;
}
