import { Colors } from "@/constants/theme";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { ThemeProvider } from "@react-navigation/core";
import { DarkTheme, DefaultTheme } from "@react-navigation/native";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";

export default function RootLayout() {
  // keep background consistent during navigation transitions to avoid flashing
  // contentStyle sets the screen background and headerStyle/headerTintColor keep headers matched
  const colorScheme = useColorScheme() || "light";
  const navTheme = colorScheme === "dark" ? DarkTheme : DefaultTheme;
  const bg = Colors[colorScheme].background;
  const tint = Colors[colorScheme].tint;

  return (
    <ThemeProvider value={navTheme}>
      <>
        <Stack
          // cardStyle ensures the underlying card background used during gestures / animations
          screenOptions={{
            headerStyle: { backgroundColor: bg },
            headerTintColor: tint,
            contentStyle: { backgroundColor: bg },
            headerShown: false,
          }}>
          <Stack.Screen name="index" options={{ title: "Home" }} />
          <Stack.Screen name="about" options={{ title: "About" }} />
        </Stack>
        <StatusBar style={colorScheme === "dark" ? "light" : "dark"} />
      </>
    </ThemeProvider>
  );
}
