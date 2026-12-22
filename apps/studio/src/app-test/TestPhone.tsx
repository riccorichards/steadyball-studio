import { useMemo, useState } from "react";
import { StyleSheet, View } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";
import type { Challenge } from "@steadyball/content";
import { ChallengeRunner } from "@steadyball/app/challenge/ChallengeRunner.tsx";
import { LanguageProvider, useI18n } from "@steadyball/app/i18n.tsx";
import { PrefsProvider } from "@steadyball/app/prefs.tsx";
import { colors, space } from "@steadyball/app/theme.ts";
import { Button } from "@steadyball/app/ui/Button.tsx";
import { publicChallenge } from "@steadyball/server/public.ts";

/** One puzzle as the app's puzzle route shows it (src/path/PlayOne.tsx), without account or points. */
export function TestPhone({ challenge }: { challenge: Challenge }) {
  return (
    <GestureHandlerRootView style={styles.root}>
      <SafeAreaProvider>
        <LanguageProvider>
          <PrefsProvider>
            <Play challenge={challenge} />
          </PrefsProvider>
        </LanguageProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

function Play({ challenge }: { challenge: Challenge }) {
  const { t } = useI18n();
  // The phone gets what a child's phone gets: the puzzle without its rules and answers (E41).
  const shown = useMemo(() => publicChallenge(challenge), [challenge]);
  const [round, setRound] = useState(0);
  const [done, setDone] = useState(false);
  if (done)
    return (
      <View style={styles.done}>
        <Button
          label={t("lesson.replay")}
          onPress={() => {
            setDone(false);
            setRound((n) => n + 1);
          }}
        />
      </View>
    );
  return (
    <View style={styles.screen}>
      <ChallengeRunner key={round} challenge={shown} place={{ kind: "preview" }} onDone={() => setDone(true)} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  screen: { flex: 1, paddingHorizontal: space(2), backgroundColor: colors.bg },
  done: { flex: 1, alignItems: "center", justifyContent: "center", padding: space(3), backgroundColor: colors.bg },
});
