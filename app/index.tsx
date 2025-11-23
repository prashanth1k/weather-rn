import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import * as Location from "expo-location";
import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Animated,
  Keyboard,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

/**
 * Home screen — shows current weather (Open-Meteo), hourly scroll and daily list.
 * Optional Lottie animations: add assets to assets/animations and install lottie-react-native.
 */

type WeatherData = {
  temperature: number;
  windspeed: number;
  weathercode: number;
};

type Forecast = {
  hourly?: {
    time: string[];
    temperature_2m?: number[];
    weathercode?: number[];
    windspeed_10m?: number[];
  };
  daily?: {
    time: string[];
    temperature_2m_max?: number[];
    temperature_2m_min?: number[];
    weathercode?: number[];
  };
};

function weatherCodeToLabel(code: number) {
  if (code === 0) return "Clear";
  if (code <= 3) return "Partly Cloudy";
  if (code <= 48) return "Fog";
  if (code <= 67) return "Rain";
  if (code <= 77) return "Snow / Sleet";
  if (code <= 99) return "Thunder";
  return "Unknown";
}

function weatherCodeToTheme(
  code: number
): readonly [string, string, ...string[]] {
  if (code === 0) return ["#2980B9", "#6DD5FA"]; // Sunny (Darker Blue -> Light Blue)
  if (code <= 3) return ["#3a7bd5", "#3a6073"]; // Cloudy (Blue -> Dark Grey Blue)
  if (code <= 48) return ["#485563", "#29323c"]; // Fog (Dark Grey)
  if (code <= 67) return ["#373B44", "#4286f4"]; // Rain (Dark Grey -> Blue)
  if (code <= 77) return ["#83a4d4", "#b6fbff"]; // Snow (Blueish White)
  if (code <= 99) return ["#232526", "#414345"]; // Thunder (Dark)
  return ["#4facfe", "#00f2fe"];
}

function codeToIconName(code: number): keyof typeof Ionicons.glyphMap {
  if (code === 0) return "sunny";
  if (code <= 3) return "partly-sunny";
  if (code <= 48) return "cloudy";
  if (code <= 67) return "rainy";
  if (code <= 77) return "snow";
  if (code <= 99) return "thunderstorm";
  return "cloud";
}

export default function Index() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [weather, setWeather] = useState<WeatherData | null>(null);
  const [forecast, setForecast] = useState<Forecast | null>(null);

  const sunAnim = useRef(new Animated.Value(0)).current;
  const cloudAnim = useRef(new Animated.Value(0)).current;

  // sun bobbing and cloud motion — start looping animations
  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(sunAnim, {
          toValue: -8,
          duration: 1500,
          useNativeDriver: true,
        }),
        Animated.timing(sunAnim, {
          toValue: 0,
          duration: 1500,
          useNativeDriver: true,
        }),
      ])
    ).start();

    Animated.loop(
      Animated.sequence([
        Animated.timing(cloudAnim, {
          toValue: 1,
          duration: 9000,
          useNativeDriver: true,
        }),
        Animated.timing(cloudAnim, {
          toValue: 0,
          duration: 0,
          useNativeDriver: true,
        }),
      ])
    ).start();
  }, [sunAnim, cloudAnim]);

  const [locationName, setLocationName] = useState<string>("Current Location");
  const [searchQuery, setSearchQuery] = useState("");

  const fetchWeather = useCallback(
    async (lat: number, lon: number, name: string) => {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch(
          `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current_weather=true&hourly=temperature_2m,weathercode,windspeed_10m&daily=temperature_2m_max,temperature_2m_min,weathercode&timezone=auto`
        );
        if (!res.ok) throw new Error("API error");

        const json = await res.json();
        if (!json?.current_weather) throw new Error("No current weather");

        const w = json.current_weather;
        setWeather({
          temperature: w.temperature,
          windspeed: w.windspeed,
          weathercode: w.weathercode,
        });
        setForecast({ hourly: json.hourly, daily: json.daily });
        setLocationName(name);
      } catch (err: any) {
        setError(err.message ?? String(err));
      } finally {
        setLoading(false);
      }
    },
    []
  );

  const getCurrentLocation = useCallback(async () => {
    setLoading(true);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") {
        setError("Location permission not granted");
        setLoading(false);
        return;
      }
      const pos = await Location.getCurrentPositionAsync({});
      await fetchWeather(
        pos.coords.latitude,
        pos.coords.longitude,
        "Current Location"
      );
    } catch (err: any) {
      setError(err.message ?? String(err));
      setLoading(false);
    }
  }, [fetchWeather]);

  const searchLocation = useCallback(async () => {
    if (!searchQuery.trim()) return;
    Keyboard.dismiss();
    setLoading(true);
    try {
      const res = await fetch(
        `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(
          searchQuery
        )}&count=1&language=en&format=json`
      );
      const data = await res.json();
      if (!data.results || data.results.length === 0) {
        throw new Error("City not found");
      }
      const { latitude, longitude, name, country } = data.results[0];
      await fetchWeather(latitude, longitude, `${name}, ${country}`);
      setSearchQuery("");
    } catch (err: any) {
      setError(err.message ?? String(err));
      setLoading(false);
    }
  }, [searchQuery, fetchWeather]);

  useEffect(() => {
    getCurrentLocation();
  }, [getCurrentLocation]);

  const bgColors = weather
    ? weatherCodeToTheme(weather.weathercode)
    : (["#4facfe", "#00f2fe"] as const);

  function renderAnimationForCode(code: number) {
    return (
      <View
        style={{ alignItems: "center", justifyContent: "center", height: 200 }}>
        <Ionicons name={codeToIconName(code)} size={140} color="#fff" />
      </View>
    );
  }

  function renderHourly(hourly: NonNullable<Forecast["hourly"]>) {
    const times = hourly.time ?? [];
    const temps = hourly.temperature_2m ?? [];
    const count = Math.min(times.length, 24);
    return times.slice(0, count).map((t, i) => {
      let label = t;
      try {
        const date = new Date(t);
        label = date.toLocaleTimeString([], { hour: "numeric", hour12: true });
      } catch {}
      const temp = temps[i];
      const code = hourly.weathercode?.[i] ?? 0;
      return (
        <View key={t + i} style={hourStyles.card}>
          <Text style={hourStyles.hour} numberOfLines={1}>
            {label}
          </Text>
          <Ionicons
            name={codeToIconName(code)}
            size={24}
            color="#fff"
            style={{ marginVertical: 5 }}
          />
          <Text style={hourStyles.hourTemp}>
            {typeof temp === "number" ? Math.round(temp) + "°" : "-"}
          </Text>
        </View>
      );
    });
  }

  function renderDaily(daily: NonNullable<Forecast["daily"]>) {
    const days = daily.time ?? [];
    return days.map((d, i) => {
      let label = d;
      try {
        const date = new Date(d);
        label = date.toLocaleDateString([], {
          weekday: "long",
        });
      } catch {}
      const max = daily.temperature_2m_max?.[i];
      const min = daily.temperature_2m_min?.[i];
      const code = daily.weathercode?.[i] ?? -1;
      return (
        <View key={d + i} style={dayStyles.row}>
          <Text style={dayStyles.dayLabel}>{label}</Text>
          <Ionicons
            name={codeToIconName(code)}
            size={20}
            color="#fff"
            style={{ width: 30, textAlign: "center" }}
          />
          <Text
            style={dayStyles.dayDesc}
            numberOfLines={1}
            ellipsizeMode="tail">
            {weatherCodeToLabel(code)}
          </Text>
          <Text style={dayStyles.dayTemp}>
            {Math.round(min ?? 0)}° / {Math.round(max ?? 0)}°
          </Text>
        </View>
      );
    });
  }

  return (
    <View style={styles.container}>
      <LinearGradient colors={bgColors} style={StyleSheet.absoluteFill} />
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.searchContainer}>
          <View style={styles.searchBar}>
            <Ionicons name="search" size={20} color="#fff" />
            <TextInput
              style={styles.searchInput}
              placeholder="Search city..."
              placeholderTextColor="rgba(255,255,255,0.7)"
              value={searchQuery}
              onChangeText={setSearchQuery}
              onSubmitEditing={searchLocation}
              returnKeyType="search"
            />
            {searchQuery.length > 0 && (
              <TouchableOpacity onPress={() => setSearchQuery("")}>
                <Ionicons name="close-circle" size={20} color="#fff" />
              </TouchableOpacity>
            )}
          </View>
          <TouchableOpacity
            onPress={getCurrentLocation}
            style={styles.locationBtn}>
            <Ionicons name="location" size={24} color="#fff" />
          </TouchableOpacity>
        </View>

        {loading ? (
          <View style={styles.centerContent}>
            <ActivityIndicator size="large" color="#fff" />
          </View>
        ) : error ? (
          <View style={styles.centerContent}>
            <Text style={styles.errorText}>{error}</Text>
            <TouchableOpacity
              onPress={getCurrentLocation}
              style={styles.retryBtn}>
              <Text style={styles.retryText}>Retry</Text>
            </TouchableOpacity>
          </View>
        ) : weather ? (
          <ScrollView
            style={{ flex: 1 }}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.scrollContent}>
            <View style={styles.currentWeather}>
              <Text style={styles.locationName}>{locationName}</Text>
              <View style={styles.animationContainer}>
                {renderAnimationForCode(weather.weathercode)}
              </View>
              <Text style={styles.temperature}>
                {Math.round(weather.temperature)}°
              </Text>
              <Text style={styles.condition}>
                {weatherCodeToLabel(weather.weathercode)}
              </Text>
              <Text style={styles.details}>
                Wind: {Math.round(weather.windspeed)} km/h
              </Text>
            </View>

            {forecast?.hourly && (
              <View style={styles.hourlySection}>
                <Text style={styles.sectionTitle}>Next hours</Text>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.hourlyList}>
                  {renderHourly(forecast.hourly)}
                </ScrollView>
              </View>
            )}

            {forecast?.daily && (
              <View style={styles.dailySection}>
                <Text style={styles.sectionTitle}>7-Day Forecast</Text>
                <View style={styles.dailyList}>
                  {renderDaily(forecast.daily)}
                </View>
              </View>
            )}
            <View style={{ height: 40 }} />
          </ScrollView>
        ) : null}
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  safeArea: {
    flex: 1,
  },
  searchContainer: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 10,
    zIndex: 10,
  },
  searchBar: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(0,0,0,0.15)",
    borderRadius: 20,
    paddingHorizontal: 15,
    height: 45,
    marginRight: 10,
  },
  searchInput: {
    flex: 1,
    marginLeft: 10,
    fontSize: 16,
    color: "#fff",
  },
  locationBtn: {
    width: 45,
    height: 45,
    backgroundColor: "rgba(0,0,0,0.15)",
    borderRadius: 22.5,
    alignItems: "center",
    justifyContent: "center",
  },
  centerContent: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  errorText: {
    color: "#fff",
    fontSize: 18,
    marginBottom: 20,
    textAlign: "center",
  },
  retryBtn: {
    paddingHorizontal: 20,
    paddingVertical: 10,
    backgroundColor: "rgba(255,255,255,0.3)",
    borderRadius: 20,
  },
  retryText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "600",
  },
  scrollContent: {
    paddingTop: 20,
    paddingBottom: 40,
    flexGrow: 1,
  },
  currentWeather: {
    alignItems: "center",
    marginBottom: 30,
  },
  locationName: {
    fontSize: 28,
    fontWeight: "600",
    color: "#fff",
    marginBottom: 10,
    textAlign: "center",
    textShadowColor: "rgba(0,0,0,0.1)",
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 2,
  },
  animationContainer: {
    height: 200,
    justifyContent: "center",
    alignItems: "center",
  },
  temperature: {
    fontSize: 80,
    fontWeight: "bold",
    color: "#fff",
    textShadowColor: "rgba(0,0,0,0.1)",
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 5,
  },
  condition: {
    fontSize: 24,
    color: "#fff",
    opacity: 0.9,
    marginTop: -10,
    marginBottom: 5,
  },
  details: {
    fontSize: 16,
    color: "#fff",
    opacity: 0.8,
  },
  hourlySection: {
    marginTop: 25,
    marginBottom: 20,
    paddingHorizontal: 20,
  },
  dailySection: {
    paddingHorizontal: 20,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: "600",
    color: "#fff",
    marginBottom: 15,
    opacity: 0.9,
  },
  hourlyList: {
    paddingRight: 20,
  },
  dailyList: {
    backgroundColor: "rgba(0,0,0,0.3)",
    borderRadius: 20,
    padding: 15,
  },
});

const hourStyles = StyleSheet.create({
  card: {
    backgroundColor: "rgba(0,0,0,0.15)",
    borderRadius: 16,
    padding: 12,
    alignItems: "center",
    justifyContent: "space-between",
    marginRight: 12,
    width: 70,
    height: 110,
  },
  hour: {
    fontSize: 14,
    color: "#fff",
    opacity: 0.9,
  },
  hourTemp: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#fff",
  },
});

const dayStyles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(255,255,255,0.1)",
  },
  dayLabel: {
    fontSize: 16,
    color: "#fff",
    fontWeight: "500",
    width: 100,
  },
  dayDesc: {
    fontSize: 14,
    color: "#fff",
    opacity: 0.7,
    flex: 1,
    textAlign: "left",
    marginLeft: 10,
  },
  dayTemp: {
    fontSize: 16,
    fontWeight: "bold",
    color: "#fff",
    width: 80,
    textAlign: "right",
  },
});
