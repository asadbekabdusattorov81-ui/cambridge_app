// students_app/IELTS/LessonMaterialsScreen.js
import React, { useEffect, useRef, useState, useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Dimensions,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  Platform,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { useFocusEffect } from "@react-navigation/native";
import YoutubePlayer from "react-native-youtube-iframe";
import { Video } from "expo-av";
import Ionicons from "@expo/vector-icons/Ionicons";
import Slider from "@react-native-community/slider";

import { doc, getDoc } from "firebase/firestore";
import { firestore } from "../../firebase";
import { getStorage, ref, getDownloadURL } from "firebase/storage";

import * as WebBrowser from "expo-web-browser";
import * as FileSystem from "expo-file-system";
import * as IntentLauncher from "expo-intent-launcher";
import * as Linking from "expo-linking";
import * as Sharing from "expo-sharing";

// 🔊 RN Track Player
import TrackPlayer, {
  Capability,
  State,
  RepeatMode,
  Event,
  usePlaybackState,
  useProgress,
} from "react-native-track-player";

const SCREEN_W = Dimensions.get("window").width;
const YT_HEIGHT = SCREEN_W * (9 / 16);

function getYoutubeId(url = "") {
  const m = url.match(
    /(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/|v\/|shorts\/))([\w-]{6,})/
  );
  return m ? m[1] : null;
}

export default function LessonMaterialsScreen({ route, navigation }) {
  const { partTitle, lessonId, lessonTitle, videoUrl: paramVideoUrl } =
    route.params || {};
  const insets = useSafeAreaInsets();

  const [loading, setLoading] = useState(true);
  const [ytId, setYtId] = useState(null);
  const [videoUrl, setVideoUrl] = useState(null);

  // ---- Audio (RNTP) ----
  const [audioUrl, setAudioUrl] = useState(null);
  const [audioError, setAudioError] = useState(null);
  const playbackState = usePlaybackState();
  const { position, duration } = useProgress(500);

  const [pdfUrl, setPdfUrl] = useState(null);
  const [answersUrl, setAnswersUrl] = useState(null);
  const [comments, setComments] = useState([]);
  const [title, setTitle] = useState(lessonTitle || "Dars materiali");

  // Image viewer (dinamik import)
  const [imageViewerVisible, setImageViewerVisible] = useState(false);
  const [images, setImages] = useState([]);
  const [ImageViewingCmp, setImageViewingCmp] = useState(null);

  useEffect(() => {
    if (Platform.OS !== "web") {
      import("react-native-image-viewing")
        .then((m) => setImageViewingCmp(() => m.default))
        .catch(() => setImageViewingCmp(null));
    }
  }, []);

  /** ---------------- RNTP: init 1 marta ---------------- */
  const setupPlayerIfNeeded = useCallback(async () => {
    try {
      const ready = await TrackPlayer.getCurrentTrack().then(
        () => true,
        () => false
      );
      if (ready) return;

      await TrackPlayer.setupPlayer({ waitForBuffer: true });

      await TrackPlayer.updateOptions({
        // Lock-screen / status-bar controls
        capabilities: [
          Capability.Play,
          Capability.Pause,
          Capability.SeekTo,
          Capability.Stop,
        ],
        notificationCapabilities: [
          Capability.Play,
          Capability.Pause,
          Capability.SeekTo,
          Capability.Stop,
        ],
        compactCapabilities: [Capability.Play, Capability.Pause, Capability.SeekTo],
        progressUpdateEventInterval: 1,
        android: {
          // Ilova background/kill bo'lsa ham davom etsin va notif ko'rinsin
          appKilledPlaybackBehavior:
            TrackPlayer.AndroidAppKilledPlaybackBehavior.ContinuePlayback,
        },
      });

      await TrackPlayer.setRepeatMode(RepeatMode.Off);
    } catch (e) {
      console.warn("TrackPlayer setup error:", e?.message || e);
      setAudioError(e?.message || String(e));
    }
  }, []);

  /** ---------------- Firestore ---------------- */
  useEffect(() => {
    (async () => {
      try {
        if (!partTitle || !lessonId) {
          setLoading(false);
          return;
        }

        const lessonRef = doc(
          firestore,
          "ieltsMaterials",
          partTitle,
          "lessons",
          lessonId
        );
        const snap = await getDoc(lessonRef);

        if (snap.exists()) {
          const data = snap.data();

          // Video
          let video = data.videoUrl || paramVideoUrl || null;
          const id = getYoutubeId(video || "");
          if (id) {
            setYtId(id);
            setVideoUrl(null);
          } else if (video) {
            if (video.startsWith("gs://")) {
              video = await getDownloadURL(ref(getStorage(), video));
            }
            setVideoUrl(video);
          }

          // Audio
          if (data.audioUrl) {
            let a = data.audioUrl;
            if (a.startsWith("gs://"))
              a = await getDownloadURL(ref(getStorage(), a));
            setAudioUrl(a);
          } else {
            setAudioUrl(null);
          }

          if (data.pdfUrl) setPdfUrl(data.pdfUrl);
          if (data.imageUrl) setAnswersUrl(data.imageUrl);

          const commentsData = data.comment || "";
          setComments(Array.isArray(commentsData) ? commentsData : [commentsData]);

          if (data.title) setTitle(data.title);
        }
      } catch (e) {
        console.log("Dars yuklash xatosi:", e);
      } finally {
        setLoading(false);
      }
    })();

    // Unmount: RNTP to'xtatilmaydi (backgroundda davom etsin)
    return () => {};
  }, [partTitle, lessonId, paramVideoUrl]);

  /** ---------------- RNTP: dars trekini tayyorlash ---------------- */
  const ensureLessonTrackLoaded = useCallback(
    async (url) => {
      if (!url) return false;
      try {
        await setupPlayerIfNeeded();

        // Hozirgi trek shu darsniki bo'lsa — yana qo'shmaymiz
        const curId = await TrackPlayer.getCurrentTrack().catch(() => null);
        if (curId != null) {
          const meta = await TrackPlayer.getTrack(curId).catch(() => null);
          if (meta?.url === url) {
            // metadata’ni ham dars nomiga moslab qo'yamiz (notif title uchun)
            await TrackPlayer.updateMetadataForTrack(curId, {
              title: title || "Audio",
              artist: "@Cambridge",
            }).catch(() => {});
            return true;
          }
        }

        // Yangi trek qo'yamiz (queue’ni 1 ta trek bilan saqlaymiz)
        await TrackPlayer.reset();
        await TrackPlayer.add({
          id: `${lessonId || Date.now()}`,
          url,
          title: title || "Audio",
          artist: "@Cambridge",
          artwork: undefined,
        });
        return true;
      } catch (e) {
        console.warn("ensureLessonTrackLoaded error:", e?.message || e);
        setAudioError(e?.message || String(e));
        return false;
      }
    },
    [lessonId, title, setupPlayerIfNeeded]
  );

  // Dars ekrani focus bo'lganda UI ni hozirgi RNTP holatiga sinxronlab qo'yamiz
  useFocusEffect(
    useCallback(() => {
      let subState, subTrack;

      (async () => {
        try {
          // player ishga tayyor bo'lsa — mavjud trekni tekshiramiz
          await setupPlayerIfNeeded();

          const curId = await TrackPlayer.getCurrentTrack().catch(() => null);
          if (curId != null) {
            const meta = await TrackPlayer.getTrack(curId).catch(() => null);
            // Agar aynan shu darsning url'i bo'lsa — hech narsa qilmeymiz (play/pause holatini hook'lar ko'rsatadi)
            // Aks holda — foydalanuvchi boshqa joydan audio yoqqan, shu ekranda bosilganda biz dars trekini yuklaymiz.
          }
        } catch (_) {}
      })();

      // Playback va track change eventlariga yozilamiz — UI jonli bo'lsin
      subState = TrackPlayer.addEventListener(Event.PlaybackState, () => {});
      subTrack = TrackPlayer.addEventListener(Event.PlaybackTrackChanged, () => {});

      return () => {
        subState?.remove?.();
        subTrack?.remove?.();
      };
    }, [audioUrl])
  );

  /** ---------------- Controls ---------------- */
  const isPlaying =
    playbackState === State.Playing ||
    playbackState === State.Buffering ||
    playbackState === State.Connecting;

  const handleAudioPlayPause = async () => {
    try {
      if (!audioUrl) return;

      const ok = await ensureLessonTrackLoaded(audioUrl);
      if (!ok) return;

      const statusId = await TrackPlayer.getCurrentTrack().catch(() => null);
      if (statusId == null) return;

      if (isPlaying) {
        await TrackPlayer.pause();
      } else {
        await TrackPlayer.play();
      }
    } catch (e) {
      console.warn("Play/Pause error:", e?.message || e);
      setAudioError(e?.message || String(e));
    }
  };

  const handleSliderChange = async (valueSec) => {
    try {
      await TrackPlayer.seekTo(Math.max(0, valueSec));
    } catch (e) {
      console.warn("Seek error:", e?.message || e);
    }
  };

  // YouTube xatosi bo‘lsa — brauzerda ochamiz
  const handleYoutubeError = useCallback(() => {
    if (ytId) Linking.openURL(`https://youtu.be/${ytId}`);
  }, [ytId]);

  if (loading) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <ActivityIndicator size="large" style={{ marginTop: 50 }} />
      </SafeAreaView>
    );
  }

  const durationSec = Math.max(0, Math.floor(duration || 0));
  const positionSec = Math.max(0, Math.floor(position || 0));

  return (
    <SafeAreaView
      style={[
        styles.safeArea,
        { paddingTop: insets.top, paddingBottom: insets.bottom },
      ]}
    >
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
          <Ionicons name="arrow-back" size={24} color="#0f172a" />
        </TouchableOpacity>
        <Text style={styles.lessonTitle}>{title}</Text>
      </View>

      {/* Video */}
      {ytId ? (
        <View style={styles.ytWrap}>
          <YoutubePlayer
            height={YT_HEIGHT}
            videoId={ytId}
            play={false}
            webViewProps={{
              allowsFullscreenVideo: true,
              javaScriptEnabled: true,
              domStorageEnabled: true,
              mediaPlaybackRequiresUserAction: false,
              thirdPartyCookiesEnabled: true,
              setSupportMultipleWindows: false,
              androidLayerType: "hardware",
            }}
            onError={handleYoutubeError}
          />
        </View>
      ) : videoUrl ? (
        <View style={styles.videoContainer}>
          <Video
            source={{ uri: videoUrl }}
            style={styles.video}
            useNativeControls
            resizeMode="contain"
          />
        </View>
      ) : (
        <View style={styles.noVideo}>
          <Text style={styles.noVideoText}>Video mavjud emas.</Text>
        </View>
      )}

      {/* Audio (RNTP) */}
      <View style={styles.audioContainer}>
        <TouchableOpacity
          style={[styles.audioButton, !audioUrl && { opacity: 0.7 }]}
          onPress={handleAudioPlayPause}
          disabled={!audioUrl}
        >
          <Ionicons name={isPlaying ? "pause" : "play"} size={28} color="#fff" />
          <Text style={styles.audioText}>
            {!audioUrl ? "Audio mavjud emas" : "Audio pleer"}
          </Text>
        </TouchableOpacity>

        {audioError ? (
          <Text style={{ color: "#b91c1c", marginTop: 6 }}>
            Audio xatolik: {audioError}
          </Text>
        ) : null}

        {audioUrl ? (
          <View style={{ marginTop: 8 }}>
            <Slider
              minimumValue={0}
              maximumValue={durationSec || 0}
              value={positionSec}
              onSlidingComplete={handleSliderChange}
              minimumTrackTintColor="#B71C1C"
              maximumTrackTintColor="#ccc"
              thumbTintColor="#B71C1C"
            />
            <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
              <Text>{formatTime(positionSec)}</Text>
              <Text>{formatTime(durationSec)}</Text>
            </View>
          </View>
        ) : null}
      </View>

      {/* PDF / Answers */}
      <View style={styles.buttonsContainer}>
        <TouchableOpacity style={styles.actionButton} onPress={() => openPdf(pdfUrl)}>
          <Text style={styles.buttonText}>PDF Book</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.actionButton} onPress={() => openImage(answersUrl)}>
          <Text style={styles.buttonText}>Answers / Rasm</Text>
        </TouchableOpacity>
      </View>

      {/* Comments */}
      <ScrollView style={styles.commentsContainer}>
        <Text style={styles.commentsTitle}>Kommentlar:</Text>
        {comments.length > 0 ? (
          comments.map((comment, index) => (
            <Text key={index} style={styles.commentText}>
              - {comment}
            </Text>
          ))
        ) : (
          <Text style={styles.commentText}>Kommentlar mavjud emas.</Text>
        )}
      </ScrollView>

      {/* Image Viewer (dinamik) */}
      {ImageViewingCmp ? (
        <ImageViewingCmp
          images={images}
          imageIndex={0}
          visible={imageViewerVisible}
          onRequestClose={() => setImageViewerVisible(false)}
        />
      ) : null}
    </SafeAreaView>
  );
}

function formatTime(sec = 0) {
  const s = Math.floor(sec % 60);
  const m = Math.floor(sec / 60);
  return `${m}:${s < 10 ? "0" : ""}${s}`;
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: "#fff" },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#ddd",
    backgroundColor: "#fff",
  },
  backButton: { marginRight: 12 },
  lessonTitle: { fontSize: 20, fontWeight: "700", color: "#0f172a" },

  ytWrap: { margin: 16, borderRadius: 12, overflow: "hidden", backgroundColor: "#000" },
  videoContainer: {
    height: SCREEN_W * (9 / 16),
    margin: 16,
    borderRadius: 12,
    overflow: "hidden",
    backgroundColor: "#000",
  },
  video: { flex: 1 },

  noVideo: {
    height: 220,
    margin: 16,
    borderRadius: 12,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#fee2e2",
  },
  noVideoText: { color: "#b91c1c", fontSize: 16 },

  audioContainer: { marginHorizontal: 16, marginBottom: 12 },
  audioButton: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#B71C1C",
    padding: 12,
    borderRadius: 12,
  },
  audioText: { color: "#fff", marginLeft: 12, fontWeight: "600" },

  buttonsContainer: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginHorizontal: 16,
    marginBottom: 12,
  },
  actionButton: {
    flex: 0.48,
    backgroundColor: "#0f172a",
    padding: 12,
    borderRadius: 12,
    alignItems: "center",
  },
  buttonText: { color: "#fff", fontWeight: "600" },

  commentsContainer: { flex: 1, paddingHorizontal: 16, marginTop: 8 },
  commentsTitle: { fontWeight: "700", fontSize: 16, marginBottom: 8 },
  commentText: { fontSize: 14, marginBottom: 6, color: "#333" },
});
