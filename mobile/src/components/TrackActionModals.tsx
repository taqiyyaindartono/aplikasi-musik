import React, { useState } from "react";
import {
  FlatList,
  Image,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { PlaylistItem, TrackItem } from "../types/music";
import { LIKED_PLAYLIST_ID } from "../services/libraryStore";

interface TrackActionSheetProps {
  track: TrackItem | null;
  isLiked: boolean;
  onClose: () => void;
  onPlayNext: (track: TrackItem) => void;
  onAddToQueue: (track: TrackItem) => void;
  onOpenAddToPlaylist: (track: TrackItem) => void;
  onToggleLike: (track: TrackItem) => void;
}

export function TrackActionSheet({
  track,
  isLiked,
  onClose,
  onPlayNext,
  onAddToQueue,
  onOpenAddToPlaylist,
  onToggleLike,
}: TrackActionSheetProps) {
  if (!track) return null;

  return (
    <Modal
      visible={Boolean(track)}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={styles.sheet} onPress={() => {}}>
          <View style={styles.trackPreview}>
            {track.thumbnail ? (
              <Image source={{ uri: track.thumbnail }} style={styles.thumb} />
            ) : (
              <View style={styles.thumbFallback}>
                <Ionicons name="musical-note" size={18} color="#AAAAAA" />
              </View>
            )}
            <View style={styles.previewMeta}>
              <Text numberOfLines={1} style={styles.previewTitle}>
                {track.title}
              </Text>
              <Text numberOfLines={1} style={styles.previewArtist}>
                {track.artist}
              </Text>
            </View>
          </View>

          <Pressable
            onPress={() => {
              onPlayNext(track);
              onClose();
            }}
            style={styles.actionRow}
          >
            <Ionicons name="play-forward" size={20} color="#FFFFFF" />
            <Text style={styles.actionText}>Putar Berikutnya</Text>
          </Pressable>

          <Pressable
            onPress={() => {
              onAddToQueue(track);
              onClose();
            }}
            style={styles.actionRow}
          >
            <Ionicons name="list" size={20} color="#FFFFFF" />
            <Text style={styles.actionText}>Tambah ke Antrean</Text>
          </Pressable>

          <Pressable
            onPress={() => {
              onOpenAddToPlaylist(track);
              onClose();
            }}
            style={styles.actionRow}
          >
            <Ionicons name="add-circle-outline" size={20} color="#FFFFFF" />
            <Text style={styles.actionText}>Tambah ke Playlist</Text>
          </Pressable>

          <Pressable
            onPress={() => {
              onToggleLike(track);
              onClose();
            }}
            style={styles.actionRow}
          >
            <Ionicons
              name={isLiked ? "heart" : "heart-outline"}
              size={20}
              color={isLiked ? "#FF0033" : "#FFFFFF"}
            />
            <Text style={styles.actionText}>
              {isLiked ? "Hapus dari Lagu Disukai" : "Sukai Lagu"}
            </Text>
          </Pressable>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

interface AddToPlaylistModalProps {
  track: TrackItem | null;
  playlists: PlaylistItem[];
  likedSongs: TrackItem[];
  onClose: () => void;
  onSelectPlaylist: (playlistId: string, track: TrackItem) => void;
  onOpenCreate: (track: TrackItem) => void;
}

export function AddToPlaylistModal({
  track,
  playlists,
  likedSongs,
  onClose,
  onSelectPlaylist,
  onOpenCreate,
}: AddToPlaylistModalProps) {
  if (!track) return null;

  const isLiked = likedSongs.some((t) => t.videoId === track.videoId);

  return (
    <Modal
      visible={Boolean(track)}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={styles.sheet} onPress={() => {}}>
          <View style={styles.sheetHeader}>
            <Text style={styles.sheetTitle}>Simpan ke Playlist</Text>
            <Pressable onPress={onClose} hitSlop={10}>
              <Ionicons name="close" size={22} color="#AAAAAA" />
            </Pressable>
          </View>

          <Pressable
            onPress={() => onOpenCreate(track)}
            style={styles.createNewBtn}
          >
            <Ionicons name="add" size={20} color="#FF0033" />
            <Text style={styles.createNewText}>Buat Playlist Baru</Text>
          </Pressable>

          <Pressable
            onPress={() => {
              onSelectPlaylist(LIKED_PLAYLIST_ID, track);
              onClose();
            }}
            style={styles.playlistRow}
          >
            <View style={styles.likedIconBox}>
              <Ionicons name="heart" size={18} color="#FF0033" />
            </View>
            <View style={styles.previewMeta}>
              <Text style={styles.previewTitle}>Lagu Disukai</Text>
              <Text style={styles.previewArtist}>
                {likedSongs.length} lagu
              </Text>
            </View>
            {isLiked && (
              <Ionicons name="checkmark-circle" size={20} color="#FF0033" />
            )}
          </Pressable>

          <FlatList
            data={playlists}
            keyExtractor={(item) => item.id}
            style={styles.playlistList}
            renderItem={({ item }) => {
              const inside = item.tracks.some(
                (t) => t.videoId === track.videoId
              );
              return (
                <Pressable
                  onPress={() => {
                    onSelectPlaylist(item.id, track);
                    onClose();
                  }}
                  style={styles.playlistRow}
                >
                  <View style={styles.likedIconBox}>
                    <Ionicons name="musical-notes" size={18} color="#AAAAAA" />
                  </View>
                  <View style={styles.previewMeta}>
                    <Text numberOfLines={1} style={styles.previewTitle}>
                      {item.name}
                    </Text>
                    <Text style={styles.previewArtist}>
                      {item.tracks.length} lagu
                    </Text>
                  </View>
                  {inside && (
                    <Ionicons
                      name="checkmark-circle"
                      size={20}
                      color="#FF0033"
                    />
                  )}
                </Pressable>
              );
            }}
          />
        </Pressable>
      </Pressable>
    </Modal>
  );
}

interface CreatePlaylistModalProps {
  visible: boolean;
  pendingTrack: TrackItem | null;
  onClose: () => void;
  onCreate: (name: string, description: string) => void;
}

export function CreatePlaylistModal({
  visible,
  pendingTrack,
  onClose,
  onCreate,
}: CreatePlaylistModalProps) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");

  const handleSubmit = () => {
    if (!name.trim()) return;
    onCreate(name.trim(), description.trim());
    setName("");
    setDescription("");
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={styles.dialog} onPress={() => {}}>
          <Text style={styles.sheetTitle}>Buat Playlist Baru</Text>

          <TextInput
            value={name}
            onChangeText={setName}
            placeholder="Nama playlist"
            placeholderTextColor="#71717A"
            style={styles.input}
            autoFocus
          />

          <TextInput
            value={description}
            onChangeText={setDescription}
            placeholder="Deskripsi (opsional)"
            placeholderTextColor="#71717A"
            style={styles.input}
          />

          {pendingTrack && (
            <Text numberOfLines={1} style={styles.pendingNote}>
              Otomatis menambahkan: {pendingTrack.title}
            </Text>
          )}

          <View style={styles.dialogActions}>
            <Pressable onPress={onClose} style={styles.cancelBtn}>
              <Text style={styles.cancelText}>Batal</Text>
            </Pressable>
            <Pressable
              onPress={handleSubmit}
              disabled={!name.trim()}
              style={[
                styles.confirmBtn,
                !name.trim() && styles.confirmBtnDisabled,
              ]}
            >
              <Text style={styles.confirmText}>Buat</Text>
            </Pressable>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.75)",
    justifyContent: "flex-end",
  },
  sheet: {
    backgroundColor: "#121212",
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    borderTopWidth: 1,
    borderColor: "#212121",
    padding: 18,
    paddingBottom: 28,
  },
  dialog: {
    backgroundColor: "#121212",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#212121",
    padding: 20,
    marginHorizontal: 20,
    marginBottom: "auto",
    marginTop: "auto",
    gap: 12,
  },
  sheetHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 14,
  },
  sheetTitle: {
    color: "#FFFFFF",
    fontSize: 17,
    fontWeight: "700",
  },
  trackPreview: {
    flexDirection: "row",
    alignItems: "center",
    paddingBottom: 14,
    marginBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: "#212121",
  },
  thumb: {
    width: 44,
    height: 44,
    borderRadius: 6,
    marginRight: 12,
  },
  thumbFallback: {
    width: 44,
    height: 44,
    borderRadius: 6,
    backgroundColor: "#212121",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },
  previewMeta: {
    flex: 1,
  },
  previewTitle: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "600",
  },
  previewArtist: {
    color: "#AAAAAA",
    fontSize: 12,
    marginTop: 2,
  },
  actionRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    paddingVertical: 13,
  },
  actionText: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "500",
  },
  createNewBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#FF0033",
    backgroundColor: "#030303",
    marginBottom: 10,
  },
  createNewText: {
    color: "#FF0033",
    fontSize: 14,
    fontWeight: "700",
  },
  playlistList: {
    maxHeight: 260,
  },
  playlistRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 10,
  },
  likedIconBox: {
    width: 40,
    height: 40,
    borderRadius: 8,
    backgroundColor: "#212121",
    alignItems: "center",
    justifyContent: "center",
  },
  input: {
    backgroundColor: "#030303",
    borderWidth: 1,
    borderColor: "#212121",
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 11,
    color: "#FFFFFF",
    fontSize: 14,
  },
  pendingNote: {
    color: "#FF0033",
    fontSize: 12,
  },
  dialogActions: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: 10,
    marginTop: 6,
  },
  cancelBtn: {
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  cancelText: {
    color: "#AAAAAA",
    fontSize: 14,
    fontWeight: "600",
  },
  confirmBtn: {
    backgroundColor: "#FFFFFF",
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 20,
  },
  confirmBtnDisabled: {
    opacity: 0.4,
  },
  confirmText: {
    color: "#030303",
    fontSize: 14,
    fontWeight: "700",
  },
});
