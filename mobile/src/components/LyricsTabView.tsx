import React, {
  memo,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  ActivityIndicator,
  LayoutChangeEvent,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useProgress } from "react-native-track-player";
import { fetchLyrics } from "../services/lyricsService";
import { LyricLine, LyricsResult } from "../types/music";

interface LyricRowProps {
  index: number;
  line: LyricLine;
  isActive: boolean;
  isPast: boolean;
  onSelect: (time: number) => void;
  onMeasure: (index: number, y: number) => void;
}

const LyricRow = memo(function LyricRow({
  index,
  line,
  isActive,
  isPast,
  onSelect,
  onMeasure,
}: LyricRowProps) {
  const handleLayout = useCallback(
    (e: LayoutChangeEvent) => {
      onMeasure(index, e.nativeEvent.layout.y);
    },
    [index, onMeasure]
  );

  return (
    <Pressable
      onPress={() => onSelect(line.time)}
      onLayout={handleLayout}
      style={styles.lineRow}
    >
      <Text
        style={[
          styles.lineText,
          isActive
            ? styles.lineTextActive
            : isPast
              ? styles.lineTextPast
              : styles.lineTextInactive,
        ]}
      >
        {line.text}
      </Text>
    </Pressable>
  );
});

interface LyricsTabViewProps {
  videoId: string;
  title: string;
  artist: string;
  onSeek: (seconds: number) => void;
}

export function LyricsTabView({
  videoId,
  title,
  artist,
  onSeek,
}: LyricsTabViewProps) {
  const { position, duration } = useProgress(250);
  const [lyrics, setLyrics] = useState<LyricsResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [manualScrolling, setManualScrolling] = useState(false);
  const [viewportHeight, setViewportHeight] = useState(0);

  const scrollRef = useRef<ScrollView | null>(null);
  const lineYMapRef = useRef<Record<number, number>>({});
  const pauseTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastScrolledIdxRef = useRef(-2);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setLyrics(null);
    lineYMapRef.current = {};
    lastScrolledIdxRef.current = -2;

    fetchLyrics(
      videoId,
      artist,
      title,
      duration > 0 ? duration : undefined,
      controller.signal
    )
      .then((res) => {
        if (!controller.signal.aborted) {
          setLyrics(res);
          setLoading(false);
        }
      })
      .catch((err) => {
        if ((err as Error)?.name !== "AbortError") {
          setLyrics({ synced: null, plain: null, instrumental: false });
          setLoading(false);
        }
      });

    return () => controller.abort();
  }, [videoId, artist, title]);

  const activeIndex = useMemo(() => {
    if (!lyrics?.synced || lyrics.synced.length === 0) return -1;
    let idx = -1;
    const adjusted = position + 0.25;
    for (let i = 0; i < lyrics.synced.length; i++) {
      if (lyrics.synced[i].time <= adjusted) {
        idx = i;
      } else {
        break;
      }
    }
    return idx;
  }, [lyrics, position]);

  const scrollToActiveLine = useCallback(
    (idx: number, animated: boolean) => {
      if (idx < 0) return;
      const y = lineYMapRef.current[idx];
      if (typeof y !== "number") return;
      const offset = Math.max(0, y - Math.round(viewportHeight * 0.28));
      scrollRef.current?.scrollTo({ y: offset, animated });
      lastScrolledIdxRef.current = idx;
    },
    [viewportHeight]
  );

  useEffect(() => {
    if (manualScrolling || activeIndex < 0) return;
    if (lastScrolledIdxRef.current === activeIndex) return;
    scrollToActiveLine(activeIndex, true);
  }, [activeIndex, manualScrolling, scrollToActiveLine]);

  const handleMeasureLine = useCallback(
    (index: number, y: number) => {
      lineYMapRef.current[index] = y;
      if (
        index === activeIndex &&
        !manualScrolling &&
        lastScrolledIdxRef.current !== activeIndex
      ) {
        scrollToActiveLine(activeIndex, false);
      }
    },
    [activeIndex, manualScrolling, scrollToActiveLine]
  );

  useEffect(() => {
    return () => {
      if (pauseTimerRef.current) clearTimeout(pauseTimerRef.current);
    };
  }, []);

  const handleManualDrag = useCallback(() => {
    setManualScrolling(true);
    if (pauseTimerRef.current) clearTimeout(pauseTimerRef.current);
    pauseTimerRef.current = setTimeout(() => {
      setManualScrolling(false);
    }, 3000);
  }, []);

  const handleSelectLine = useCallback(
    (time: number) => {
      setManualScrolling(false);
      onSeek(time);
    },
    [onSeek]
  );

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#FF0033" />
        <Text style={styles.muted}>Memuat lirik...</Text>
      </View>
    );
  }

  if (lyrics?.instrumental) {
    return (
      <View style={styles.center}>
        <Ionicons name="musical-notes" size={36} color="#FF0033" />
        <Text style={styles.emptyTitle}>Lagu Instrumental</Text>
        <Text style={styles.muted}>Tidak terdapat lirik vokal.</Text>
      </View>
    );
  }

  if (lyrics?.synced && lyrics.synced.length > 0) {
    const isIntro = activeIndex === -1;
    return (
      <ScrollView
        ref={scrollRef}
        onLayout={(e) => setViewportHeight(e.nativeEvent.layout.height)}
        onScrollBeginDrag={handleManualDrag}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.listContent}
      >
        <View style={styles.introNoteWrap}>
          <Ionicons
            name="musical-note"
            size={20}
            color={isIntro ? "#FFFFFF" : "#71717A"}
          />
        </View>

        {lyrics.synced.map((item, index) => (
          <LyricRow
            key={`${item.time}-${index}`}
            index={index}
            line={item}
            isActive={index === activeIndex}
            isPast={activeIndex >= 0 && index < activeIndex}
            onSelect={handleSelectLine}
            onMeasure={handleMeasureLine}
          />
        ))}
      </ScrollView>
    );
  }

  if (lyrics?.plain) {
    return (
      <ScrollView contentContainerStyle={styles.plainContent}>
        <Text style={styles.plainBadge}>Lirik Teks (Tanpa Timestamp)</Text>
        <Text style={styles.plainText}>{lyrics.plain}</Text>
      </ScrollView>
    );
  }

  return (
    <View style={styles.center}>
      <Ionicons name="mic-off" size={34} color="#71717A" />
      <Text style={styles.emptyTitle}>Lirik Tidak Tersedia</Text>
      <Text style={styles.muted}>
        Lirik belum ditemukan di LRCLIB maupun YouTube Music.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 28,
    gap: 10,
  },
  emptyTitle: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "700",
  },
  muted: {
    color: "#AAAAAA",
    fontSize: 13,
    textAlign: "center",
  },
  listContent: {
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 96,
  },
  introNoteWrap: {
    paddingVertical: 10,
  },
  lineRow: {
    paddingVertical: 11,
  },
  lineText: {
    fontSize: 23,
    fontWeight: "800",
    lineHeight: 32,
  },
  lineTextActive: {
    color: "#FFFFFF",
    opacity: 1,
  },
  lineTextPast: {
    color: "#71717A",
    opacity: 0.45,
  },
  lineTextInactive: {
    color: "#71717A",
    opacity: 0.65,
  },
  plainContent: {
    paddingHorizontal: 20,
    paddingVertical: 18,
    gap: 10,
  },
  plainBadge: {
    color: "#71717A",
    fontSize: 11,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  plainText: {
    color: "#D4D4D8",
    fontSize: 18,
    fontWeight: "600",
    lineHeight: 30,
  },
});
