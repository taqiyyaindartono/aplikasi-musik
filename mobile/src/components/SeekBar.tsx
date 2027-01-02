import React, { useState } from "react";
import {
  GestureResponderEvent,
  LayoutChangeEvent,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useProgress } from "react-native-track-player";
import { formatSeconds } from "../utils/format";

interface SeekBarProps {
  onSeek: (seconds: number) => void;
}

export function SeekBar({ onSeek }: SeekBarProps) {
  const { position, duration } = useProgress(500);
  const [barWidth, setBarWidth] = useState(1);
  const [draggingRatio, setDraggingRatio] = useState<number | null>(null);

  const safeDuration = duration > 0 ? duration : 0;
  const currentRatio =
    draggingRatio !== null
      ? draggingRatio
      : safeDuration > 0
        ? Math.min(1, Math.max(0, position / safeDuration))
        : 0;

  const displayedTime =
    draggingRatio !== null ? draggingRatio * safeDuration : position;

  const computeRatio = (event: GestureResponderEvent): number => {
    const x = event.nativeEvent.locationX;
    return Math.min(1, Math.max(0, x / barWidth));
  };

  const handleLayout = (event: LayoutChangeEvent) => {
    const width = event.nativeEvent.layout.width;
    if (width > 0) setBarWidth(width);
  };

  const handleRelease = (event: GestureResponderEvent) => {
    const ratio = computeRatio(event);
    setDraggingRatio(null);
    if (safeDuration > 0) {
      onSeek(ratio * safeDuration);
    }
  };

  return (
    <View style={styles.container}>
      <View
        onLayout={handleLayout}
        onStartShouldSetResponder={() => true}
        onMoveShouldSetResponder={() => true}
        onResponderGrant={(e) => setDraggingRatio(computeRatio(e))}
        onResponderMove={(e) => setDraggingRatio(computeRatio(e))}
        onResponderRelease={handleRelease}
        onResponderTerminate={() => setDraggingRatio(null)}
        style={styles.touchArea}
      >
        <View pointerEvents="none" style={styles.track}>
          <View style={[styles.fill, { width: `${currentRatio * 100}%` }]} />
          <View style={[styles.thumb, { left: `${currentRatio * 100}%` }]} />
        </View>
      </View>

      <View style={styles.labels}>
        <Text style={styles.currentText}>{formatSeconds(displayedTime)}</Text>
        <Text style={styles.durationText}>{formatSeconds(safeDuration)}</Text>
      </View>
    </View>
  );
}

export function MiniProgressLine() {
  const { position, duration } = useProgress(500);
  const ratio = duration > 0 ? Math.min(1, Math.max(0, position / duration)) : 0;
  return (
    <View style={styles.miniTrack}>
      <View style={[styles.miniFill, { width: `${ratio * 100}%` }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: "100%",
  },
  touchArea: {
    paddingVertical: 14,
    justifyContent: "center",
  },
  track: {
    height: 4,
    borderRadius: 2,
    backgroundColor: "#2b2b2b",
    justifyContent: "center",
  },
  fill: {
    height: 4,
    borderRadius: 2,
    backgroundColor: "#FF0033",
  },
  thumb: {
    position: "absolute",
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: "#FFFFFF",
    borderWidth: 2,
    borderColor: "#FF0033",
    marginLeft: -7,
  },
  labels: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  currentText: {
    color: "#FFFFFF",
    fontSize: 12,
    fontVariant: ["tabular-nums"],
  },
  durationText: {
    color: "#AAAAAA",
    fontSize: 12,
    fontVariant: ["tabular-nums"],
  },
  miniTrack: {
    height: 2,
    width: "100%",
    backgroundColor: "#212121",
  },
  miniFill: {
    height: "100%",
    backgroundColor: "#FF0033",
  },
});
