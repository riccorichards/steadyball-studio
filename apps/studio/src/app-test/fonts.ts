import Figtree_400Regular from "@expo-google-fonts/figtree/400Regular/Figtree_400Regular.ttf";
import Figtree_500Medium from "@expo-google-fonts/figtree/500Medium/Figtree_500Medium.ttf";
import Figtree_600SemiBold from "@expo-google-fonts/figtree/600SemiBold/Figtree_600SemiBold.ttf";
import Figtree_700Bold from "@expo-google-fonts/figtree/700Bold/Figtree_700Bold.ttf";
import Figtree_800ExtraBold from "@expo-google-fonts/figtree/800ExtraBold/Figtree_800ExtraBold.ttf";
import Figtree_900Black from "@expo-google-fonts/figtree/900Black/Figtree_900Black.ttf";
import Nunito_400Regular from "@expo-google-fonts/nunito/400Regular/Nunito_400Regular.ttf";
import Nunito_500Medium from "@expo-google-fonts/nunito/500Medium/Nunito_500Medium.ttf";
import Nunito_600SemiBold from "@expo-google-fonts/nunito/600SemiBold/Nunito_600SemiBold.ttf";
import Nunito_700Bold from "@expo-google-fonts/nunito/700Bold/Nunito_700Bold.ttf";
import Nunito_800ExtraBold from "@expo-google-fonts/nunito/800ExtraBold/Nunito_800ExtraBold.ttf";
import Nunito_900Black from "@expo-google-fonts/nunito/900Black/Nunito_900Black.ttf";
import NotoSansGeorgian_400Regular from "@expo-google-fonts/noto-sans-georgian/400Regular/NotoSansGeorgian_400Regular.ttf";
import NotoSansGeorgian_500Medium from "@expo-google-fonts/noto-sans-georgian/500Medium/NotoSansGeorgian_500Medium.ttf";
import NotoSansGeorgian_600SemiBold from "@expo-google-fonts/noto-sans-georgian/600SemiBold/NotoSansGeorgian_600SemiBold.ttf";
import NotoSansGeorgian_700Bold from "@expo-google-fonts/noto-sans-georgian/700Bold/NotoSansGeorgian_700Bold.ttf";
import NotoSansGeorgian_800ExtraBold from "@expo-google-fonts/noto-sans-georgian/800ExtraBold/NotoSansGeorgian_800ExtraBold.ttf";
import NotoSansGeorgian_900Black from "@expo-google-fonts/noto-sans-georgian/900Black/NotoSansGeorgian_900Black.ttf";
import georgianCondensed900 from "@steadyball/app/../assets/fonts/NotoSansGeorgianSemiCondensed-Black.ttf";
import georgianCondensed800 from "@steadyball/app/../assets/fonts/NotoSansGeorgianSemiCondensed-ExtraBold.ttf";
import robotoBold from "@expo-google-fonts/roboto/700Bold/Roboto_700Bold.ttf";
import robotoBoldItalic from "@expo-google-fonts/roboto/700Bold_Italic/Roboto_700Bold_Italic.ttf";

/** The fonts of the app's puzzle screen, under the names its theme uses (apps/mobile/app/_layout.tsx). */
export const APP_FONTS: readonly (readonly [name: string, url: string])[] = [
  ["Figtree_400Regular", Figtree_400Regular],
  ["Figtree_500Medium", Figtree_500Medium],
  ["Figtree_600SemiBold", Figtree_600SemiBold],
  ["Figtree_700Bold", Figtree_700Bold],
  ["Figtree_800ExtraBold", Figtree_800ExtraBold],
  ["Figtree_900Black", Figtree_900Black],
  ["Nunito_400Regular", Nunito_400Regular],
  ["Nunito_500Medium", Nunito_500Medium],
  ["Nunito_600SemiBold", Nunito_600SemiBold],
  ["Nunito_700Bold", Nunito_700Bold],
  ["Nunito_800ExtraBold", Nunito_800ExtraBold],
  ["Nunito_900Black", Nunito_900Black],
  ["NotoSansGeorgian_400Regular", NotoSansGeorgian_400Regular],
  ["NotoSansGeorgian_500Medium", NotoSansGeorgian_500Medium],
  ["NotoSansGeorgian_600SemiBold", NotoSansGeorgian_600SemiBold],
  ["NotoSansGeorgian_700Bold", NotoSansGeorgian_700Bold],
  ["NotoSansGeorgian_800ExtraBold", NotoSansGeorgian_800ExtraBold],
  ["NotoSansGeorgian_900Black", NotoSansGeorgian_900Black],
  ["NotoSansGeorgianSemiCondensed_800", georgianCondensed800],
  ["NotoSansGeorgianSemiCondensed_900", georgianCondensed900],
];

/** Android's system font, for the numbers drawn on the pitch. */
export const CANVAS_BOLD: string = robotoBold;
export const CANVAS_BOLD_ITALIC: string = robotoBoldItalic;
