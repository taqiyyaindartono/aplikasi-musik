import React from "react";
import {
  ActivityIndicator,
  Image,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { SeekBar } from "./SeekBar";

interface FullPlayerModalProps {
  visible: boolean;
  title: string;
  artist: string;
  artwork?: string;
  position: number;
  duration: number;
  isPlaying: boolean;
  isBuffering: boolean;
  onClose: () => void;
  onTogglePlay: () => void;
  onNext: () => void;
  onPrevious: () => void;
  onSeek: (seconds: number) => void;
}

export function FullPlayerModal({
  visible,
  title,
  artist,
  artwork,
  position,
  duration,
  isPlaying,
  isBuffering,
  onClose,
  onTogglePlay,
  onNext,
  onPrevious,
  onSeek,
}: FullPlayerModalProps) {
  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="fullScreen"
      onRequestClose={onClose}
    >
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <Pressable onPress={onClose} hitSlop={12} style={styles.backBtn}>
            <Ionicons name="chevron-down" size={26} color="#f4f4f5" />
          </Pressable>
          <Text style={styles.headerTitle}>NOW PLAYING</Text>
          <View style={styles.headerSpacer} />
        </View>

        <View style={styles.body}>
          <View style={styles.artworkWrap}>
            {artwork ? (
              <Image source={{ uri: artwork }} style={styles.artwork} />
            ) : (
              <View style={styles.artworkFallback}>
                <Ionicons name="musical-notes" size={64} color="#52525b" />
              </View>
            )}
          </View>

          <View style={styles.meta}>
            <Text numberOfLines={2} style={styles.title}>
              {title}
            </Text>
            <Text numberOfLines={1} style={styles.artist}>
              {artist}
            </Text>
          </View>

          <SeekBar
            position={position}
            duration={duration}
            onSeek={onSeek}
          />

          <View style={styles.controls}>
            <Pressable
              onPress={onPrevious}
              hitSlop={14}
              style={styles.secondaryBtn}
            >
              <Ionicons name="play-skip-back" size={30} color="#f4f4f5" />
            </Pressable>

            <Pressable onPress={onTogglePlay} style={styles.primaryBtn}>
              {isBuffering ? (
                <ActivityIndicator size="large" color="#09090b" />
              ) : (
                <Ionicons
                  name={isPlaying ? "pause" : "play"}
                  size={34}
                  color="#09090b"
                />
              )}
            </Pressable>

            <Pressable
              onPress={onNext}
              hitSlop={14}
              style={styles.secondaryBtn}
            >
              <Ionicons name="play-skip-forward" size={30} color="#f4f4f5" />
            </Pressable>
          </View>
        </View>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#09090b",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#18181b",
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitle: {
    color: "#10b981",
    fontSize: 12,
    fontWeight: "700",
    letterSpacing: 2,
  },
  headerSpacer: {
    width: 40,
  },
  body: {
    flex: 1,
    paddingHorizontal: 28,
    justifyContent: "center",
  },
  artworkWrap: {
    width: "100%",
    aspectRatio: 1,
    maxHeight: 340,
    alignSelf: "center",
    borderRadius: 20,
    overflow: "hidden",
    backgroundColor: "#18181b",
    borderWidth: 1,
    borderColor: "#27272a",
    marginBottom: 28,
  },
  artwork: {
    width: "100%",
    height: "100%",
  },
  artworkFallback: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  meta: {
    marginBottom: 20,
  },
  title: {
    color: "#f4f4f5",
    fontSize: 24,
    fontWeight: "800",
  },
  artist: {
    color: "#a1a1aa",
    fontSize: 16,
    marginTop: 6,
  },
  controls: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 36,
    marginTop: 24,
  },
  secondaryBtn: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: "center",
    justifyContent: "center",
  },
  primaryBtn: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: "#10b981",
    alignItems: "center",
    justifyContent: "center",
  },
});
