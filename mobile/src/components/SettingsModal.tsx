import React, { useState } from "react";
import {
  ActivityIndicator,
  Linking,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import * as FileSystem from "expo-file-system";
import * as Sharing from "expo-sharing";
import * as DocumentPicker from "expo-document-picker";
import { LibraryData } from "../types/music";
import { buildMobileBackupPayload } from "../services/libraryStore";
import appConfig from "../../app.json";

const APP_VERSION = appConfig.expo.version;
const APP_BUILD = appConfig.expo.android?.versionCode ?? 1;
const GITHUB_LATEST_API =
  "https://api.github.com/repos/taqiyyaindartono/aplikasi-musik/releases/latest";
const APK_DOWNLOAD_URL =
  "https://github.com/taqiyyaindartono/aplikasi-musik/releases/latest/download/TqMusic.apk";

interface SettingsModalProps {
  visible: boolean;
  library: LibraryData;
  onClose: () => void;
  onToggleDataSaver: (value: boolean) => void;
  onImportBackup: (raw: unknown) => { ok: boolean; message: string };
  onResetPlayStats: () => void;
}

export function SettingsModal({
  visible,
  library,
  onClose,
  onToggleDataSaver,
  onImportBackup,
  onResetPlayStats,
}: SettingsModalProps) {
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(
    null
  );
  const [checkingUpdate, setCheckingUpdate] = useState(false);
  const [updateInfo, setUpdateInfo] = useState<{
    hasUpdate: boolean;
    label: string;
  } | null>(null);

  const handleCheckUpdate = async () => {
    setCheckingUpdate(true);
    setUpdateInfo(null);
    try {
      const res = await fetch(GITHUB_LATEST_API, {
        headers: { Accept: "application/vnd.github+json" },
      });
      if (!res.ok) throw new Error("Gagal menghubungi GitHub Releases.");
      const data = await res.json();
      const releaseName = String(data?.name || "");
      const buildMatch = releaseName.match(/Build\s+(\d+)/i);
      const remoteBuild = buildMatch ? parseInt(buildMatch[1], 10) : 0;
      const versionMatch = releaseName.match(/v(\d+\.\d+\.\d+)/i);
      const remoteVersion = versionMatch ? versionMatch[1] : "";

      if (
        (remoteBuild > APP_BUILD) ||
        (remoteVersion && remoteVersion !== APP_VERSION && remoteBuild >= APP_BUILD)
      ) {
        setUpdateInfo({
          hasUpdate: true,
          label: `Versi baru tersedia: ${releaseName}`,
        });
      } else {
        setUpdateInfo({
          hasUpdate: false,
          label: `Aplikasi sudah versi terbaru (v${APP_VERSION} Build ${APP_BUILD}).`,
        });
      }
    } catch {
      setUpdateInfo({
        hasUpdate: false,
        label: "Gagal mengecek pembaruan. Periksa koneksi internet.",
      });
    } finally {
      setCheckingUpdate(false);
    }
  };

  const totalPlays = Object.values(library.playCounts).reduce(
    (sum, item) => sum + item.count,
    0
  );

  const handleExport = async () => {
    try {
      const payload = buildMobileBackupPayload(library);
      const fileUri = `${FileSystem.cacheDirectory}tqmusic-backup.json`;
      await FileSystem.writeAsStringAsync(
        fileUri,
        JSON.stringify(payload, null, 2),
        { encoding: FileSystem.EncodingType.UTF8 }
      );
      const canShare = await Sharing.isAvailableAsync();
      if (canShare) {
        await Sharing.shareAsync(fileUri, {
          mimeType: "application/json",
          dialogTitle: "Ekspor Backup TqMusic",
        });
        setNotice({ ok: true, text: "Backup tqmusic-backup.json siap dibagikan." });
      } else {
        setNotice({ ok: true, text: `Backup disimpan di ${fileUri}` });
      }
    } catch {
      setNotice({ ok: false, text: "Gagal mengekspor file backup." });
    }
  };

  const handleImport = async () => {
    try {
      const picked = await DocumentPicker.getDocumentAsync({
        type: ["application/json", "text/plain", "*/*"],
        copyToCacheDirectory: true,
      });
      if (picked.canceled || !picked.assets?.[0]?.uri) return;
      const content = await FileSystem.readAsStringAsync(picked.assets[0].uri, {
        encoding: FileSystem.EncodingType.UTF8,
      });
      const parsed = JSON.parse(content);
      const result = onImportBackup(parsed);
      setNotice({ ok: result.ok, text: result.message });
    } catch {
      setNotice({ ok: false, text: "File bukan JSON backup yang valid." });
    }
  };

  const handleReset = () => {
    onResetPlayStats();
    setNotice({ ok: true, text: "Statistik putar berhasil direset." });
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="fullScreen"
      onRequestClose={onClose}
    >
      <SafeAreaView style={styles.container} edges={["top", "bottom"]}>
        <View style={styles.header}>
          <Pressable onPress={onClose} hitSlop={10} style={styles.backBtn}>
            <Ionicons name="arrow-back" size={22} color="#FFFFFF" />
          </Pressable>
          <Text style={styles.headerTitle}>Pengaturan TqMusic</Text>
          <View style={styles.headerSpacer} />
        </View>

        <ScrollView contentContainerStyle={styles.body}>
          <View style={styles.statsGrid}>
            <View style={styles.statCard}>
              <Ionicons name="heart" size={18} color="#FF0033" />
              <Text style={styles.statVal}>{library.likedSongs.length}</Text>
              <Text style={styles.statLabel}>Lagu Disukai</Text>
            </View>
            <View style={styles.statCard}>
              <Ionicons name="list" size={18} color="#FF0033" />
              <Text style={styles.statVal}>{library.playlists.length}</Text>
              <Text style={styles.statLabel}>Playlist</Text>
            </View>
            <View style={styles.statCard}>
              <Ionicons name="bar-chart" size={18} color="#FF0033" />
              <Text style={styles.statVal}>{totalPlays}</Text>
              <Text style={styles.statLabel}>Total Putar</Text>
            </View>
          </View>

          <View style={styles.card}>
            <View style={styles.rowBetween}>
              <View style={styles.rowText}>
                <Text style={styles.cardTitle}>Mode Hemat Kuota</Text>
                <Text style={styles.cardSub}>
                  Prioritaskan bitrate audio lebih rendah (~64 kbps)
                </Text>
              </View>
              <Switch
                value={library.settings.dataSaverMode}
                onValueChange={onToggleDataSaver}
                trackColor={{ false: "#212121", true: "#FF0033" }}
                thumbColor="#FFFFFF"
              />
            </View>
          </View>

          <View style={styles.card}>
            <Text style={styles.cardTitle}>Backup & Gabungkan Data (.json)</Text>
            <Text style={styles.cardSub}>
              Kompatibel dengan tqmusic-backup.json versi web. Impor akan
              menggabungkan playlist dan lagu disukai tanpa menghapus data lama.
            </Text>
            <View style={styles.btnRow}>
              <Pressable onPress={handleExport} style={styles.primaryBtn}>
                <Ionicons name="download-outline" size={16} color="#030303" />
                <Text style={styles.primaryBtnText}>Ekspor Backup</Text>
              </Pressable>
              <Pressable onPress={handleImport} style={styles.secondaryBtn}>
                <Ionicons name="cloud-upload-outline" size={16} color="#FFFFFF" />
                <Text style={styles.secondaryBtnText}>Impor (Merge)</Text>
              </Pressable>
            </View>
          </View>

          <View style={styles.card}>
            <Text style={styles.cardTitle}>Pembaruan Aplikasi</Text>
            <Text style={styles.cardSub}>
              Cek rilis terbaru TqMusic langsung dari GitHub Releases tanpa
              perlu uninstall versi lama.
            </Text>
            <View style={styles.btnRow}>
              <Pressable
                onPress={() => void handleCheckUpdate()}
                disabled={checkingUpdate}
                style={styles.secondaryBtn}
              >
                {checkingUpdate ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Ionicons name="sync-outline" size={16} color="#FFFFFF" />
                )}
                <Text style={styles.secondaryBtnText}>
                  {checkingUpdate ? "Mengecek..." : "Cek Pembaruan"}
                </Text>
              </Pressable>
              {updateInfo?.hasUpdate && (
                <Pressable
                  onPress={() => void Linking.openURL(APK_DOWNLOAD_URL)}
                  style={styles.primaryBtn}
                >
                  <Ionicons
                    name="download-outline"
                    size={16}
                    color="#030303"
                  />
                  <Text style={styles.primaryBtnText}>Unduh Update</Text>
                </Pressable>
              )}
            </View>
            {updateInfo && (
              <Text
                style={[
                  styles.cardSub,
                  updateInfo.hasUpdate && { color: "#FFFFFF", fontWeight: "600" },
                ]}
              >
                {updateInfo.label}
              </Text>
            )}
          </View>

          <View style={styles.card}>
            <Text style={styles.cardTitle}>Statistik Putar</Text>
            <Text style={styles.cardSub}>
              Reset penghitung Sering Diputar dan artis favorit tanpa menghapus
              playlist atau lagu disukai.
            </Text>
            <Pressable
              onPress={handleReset}
              disabled={totalPlays === 0}
              style={[
                styles.dangerBtn,
                totalPlays === 0 && styles.disabledBtn,
              ]}
            >
              <Ionicons name="refresh" size={16} color="#FCA5A5" />
              <Text style={styles.dangerBtnText}>Reset Statistik Putar</Text>
            </Pressable>
          </View>

          {notice && (
            <View
              style={[
                styles.notice,
                notice.ok ? styles.noticeOk : styles.noticeErr,
              ]}
            >
              <Text style={styles.noticeText}>{notice.text}</Text>
            </View>
          )}

          <View style={styles.versionFooter}>
            <Text style={styles.versionText}>
              TqMusic v{APP_VERSION} (Build {APP_BUILD})
            </Text>
          </View>
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#030303",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#212121",
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: "#121212",
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitle: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "700",
  },
  headerSpacer: {
    width: 38,
  },
  body: {
    padding: 16,
    gap: 14,
  },
  statsGrid: {
    flexDirection: "row",
    gap: 10,
  },
  statCard: {
    flex: 1,
    backgroundColor: "#121212",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#212121",
    padding: 14,
  },
  statVal: {
    color: "#FFFFFF",
    fontSize: 22,
    fontWeight: "800",
    marginTop: 8,
  },
  statLabel: {
    color: "#AAAAAA",
    fontSize: 11,
    marginTop: 2,
  },
  card: {
    backgroundColor: "#121212",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#212121",
    padding: 16,
    gap: 10,
  },
  rowBetween: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  rowText: {
    flex: 1,
  },
  cardTitle: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "700",
  },
  cardSub: {
    color: "#AAAAAA",
    fontSize: 12,
    lineHeight: 18,
    marginTop: 2,
  },
  btnRow: {
    flexDirection: "row",
    gap: 10,
    marginTop: 4,
  },
  primaryBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: "#FFFFFF",
    borderRadius: 10,
    paddingVertical: 11,
  },
  primaryBtnText: {
    color: "#030303",
    fontSize: 13,
    fontWeight: "700",
  },
  secondaryBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: "#030303",
    borderWidth: 1,
    borderColor: "#212121",
    borderRadius: 10,
    paddingVertical: 11,
  },
  secondaryBtnText: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "600",
  },
  dangerBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: "#030303",
    borderWidth: 1,
    borderColor: "#7f1d1d",
    borderRadius: 10,
    paddingVertical: 11,
    marginTop: 4,
  },
  disabledBtn: {
    opacity: 0.4,
  },
  dangerBtnText: {
    color: "#FCA5A5",
    fontSize: 13,
    fontWeight: "600",
  },
  notice: {
    borderRadius: 10,
    padding: 12,
    borderWidth: 1,
    backgroundColor: "#121212",
  },
  noticeOk: {
    borderColor: "#FF0033",
  },
  noticeErr: {
    borderColor: "#ef4444",
  },
  noticeText: {
    color: "#FFFFFF",
    fontSize: 12,
  },
  versionFooter: {
    alignItems: "center",
    paddingTop: 12,
    paddingBottom: 20,
  },
  versionText: {
    color: "#71717A",
    fontSize: 12,
    fontWeight: "500",
  },
});
