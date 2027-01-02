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
  FlatList,
  ListRenderItem,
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
  line: LyricLine;
  isActive: boolean;
  onSelect: (time: number) => void;
}

const LyricRow = memo(function LyricRow({
  line,
  isActive,
  onSelect,
}: LyricRowProps) {
  return (
    <Pressable onPress={() => onSelect(line.time)} style={styles.lineRow}>
      <Text
        style={[
          styles.lineText,
          isActive ? styles.lineTextActive : styles.lineTextInactive,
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
  const { position, duration } = useProgress(300);
  const [lyrics, setLyrics] = useState<LyricsResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [manualScrolling, setManualScrolling] = useState(false);

  const listRef = useRef<FlatList<LyricLine> | null>(null);
  const pauseTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastScrolledIdxRef = useRef(-1);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setLyrics(null);
    lastScrolledIdxRef.current = -1;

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
    const adjusted = position + 0.2;
    for (let i = 0; i < lyrics.synced.length; i++) {
      if (lyrics.synced[i].time <= adjusted) {
        idx = i;
      } else {
        break;
      }
    }
    return idx;
  }, [lyrics, position]);

  useEffect(() => {
    if (manualScrolling || activeIndex < 0) return;
    if (lastScrolledIdxRef.current === activeIndex) return;
    lastScrolledIdxRef.current = activeIndex;
    try {
      listRef.current?.scrollToIndex({
        index: activeIndex,
        animated: true,
        viewPosition: 0.45,
      });
    } catch {
      return;
    }
  }, [activeIndex, manualScrolling]);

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

  const renderItem: ListRenderItem<LyricLine> = useCallback(
    ({ item, index }) => (
      <LyricRow
        line={item}
        isActive={index === activeIndex}
        onSelect={handleSelectLine}
      />
    ),
    [activeIndex, handleSelectLine]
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
    return (
      <FlatList
        ref={listRef}
        data={lyrics.synced}
        keyExtractor={(item, index) => `${item.time}-${index}`}
        renderItem={renderItem}
        removeClippedSubviews={true}
        onScrollBeginDrag={handleManualDrag}
        onScrollToIndexFailed={() => {}}
        contentContainerStyle={styles.listContent}
      />
    );
  }

  if (lyrics?.plain) {
    return (
      <ScrollView contentContainerStyle={styles.plainContent}>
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
    paddingTop: 20,
    paddingBottom: 64,
  },
  lineRow: {
    paddingVertical: 11,
  },
  lineText: {
    fontSize: 22,
    fontWeight: "800",
    lineHeight: 31,
  },
  lineTextActive: {
    color: "#FFFFFF",
    opacity: 1,
  },
  lineTextInactive: {
    color: "#71717A",
    opacity: 0.55,
  },
  plainContent: {
    paddingHorizontal: 20,
    paddingVertical: 20,
  },
  plainText: {
    color: "#D4D4D8",
    fontSize: 17,
    lineHeight: 28,
  },
});
