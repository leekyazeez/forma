import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { awards, earnedAwards, isRecord, totalXp, type AwardId, type Unlocks } from "./awardsConfig.ts";
import { localDay } from "./trends.ts";
import { streaks } from "./streaks.ts";
import { haptic } from "./haptics.ts";
import { CelebrationOverlay } from "./Motion.tsx";
import { useTracker } from "./tracker.tsx";
import { useTheme } from "./ThemeProvider.tsx";

const Context = createContext<{dates:Unlocks; xp:number; burst:number; badge?:AwardId}>({dates:{},xp:0,burst:0});
export const useRewards = () => useContext(Context);

export function RewardsProvider({children}:{children:ReactNode}) {
  const {rewards,entries,fitness,nutrition,preferences} = useTracker();
  const [dates,save] = useState(rewards.initial);
  const [queue,enqueue] = useState<AwardId[]>([]);
  const [burst,fire] = useState(0);
  const previous = useRef({entries,fitness,nutrition});
  const badge = queue[0];
  useEffect(() => {
    if (!badge) return;
    void haptic("Success");
    fire(n => n+1);
    const timer = setTimeout(() => enqueue(q => q.slice(1)),2400);
    return () => clearTimeout(timer);
  },[badge]);
  useEffect(() => {
    if (!burst) return;
    const timer = setTimeout(() => fire(0),950);
    return () => clearTimeout(timer);
  },[burst]);
  useEffect(() => {
    const old = previous.current;
    if (old.entries === entries && old.fitness === fitness && old.nutrition === nutrition) return;
    const today = localDay(new Date());
    const current = {entries,fitness,nutrition};
    previous.current = current;
    const workouts = new Set(old.fitness.rows.filter(r => r.status === "workout").map(r => r.dateKey));
    const hit = (f: typeof fitness) => streaks(f,today).thisWeekCount >= f.weeklyWorkoutGoal;
    const workout = fitness !== old.fitness && (fitness.rows.some(r => r.status === "workout" && !workouts.has(r.dateKey)) || (hit(fitness) && !hit(old.fitness)));
    const newest = entries[0];
    const record = newest && entries.length > old.entries.length && !old.entries.some(e => e.id === newest.id)
      && isRecord(newest,old.entries,preferences.goals?.bodyFat);
    function celebrate() { void haptic("Success"); fire(n => n+1); }
    rewards.store.unlock(earnedAwards(current,today)).then(({dates,fresh}) => {
      if (fresh.length) {
        save(dates);
        enqueue(q => [...q,...fresh]);
      } else if (workout || record) celebrate();
    }).catch(() => {
      if (workout || record) celebrate();
      console.warn("Could not save awards. Forma will retry from history.");
    });
  },[entries,fitness,nutrition,preferences,rewards]);
  return <Context.Provider value={{dates,xp:totalXp({entries,fitness,nutrition},dates),burst,badge}}>
    {children}
    <RewardEffects/>
  </Context.Provider>;
}

// Native modals render above the navigation tree and need their own visual layer.
export function RewardEffects() {
  const {burst,badge} = useRewards();
  const {color,ui} = useTheme();
  const {top} = useSafeAreaInsets();
  const title = awards.find(a => a[0] === badge)?.[1];
  return <>
    {!!burst && <CelebrationOverlay key={burst}/>}
    {title && <View pointerEvents="none" style={{position:"absolute",top:top+12,alignSelf:"center",borderRadius:28,
      backgroundColor:color.card,borderColor:color.accentGreen,borderWidth:1,paddingHorizontal:18,paddingVertical:13,boxShadow:color.shadow}}>
      <Text accessibilityLiveRegion="polite" style={[ui.label,{color:color.accentGreen}]}>Badge Unlocked: {title}!</Text>
    </View>}
  </>;
}
