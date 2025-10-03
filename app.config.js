// app.config.js
export default ({ config }) => ({
  expo: {
    name: "Cambridge School",
    slug: "Cambridge_School",
    owner: "rcsai",

    platforms: ["ios", "android"],
    scheme: "cambridge-school",
    version: "1.0.0",
    orientation: "portrait",
    icon: "./assets/Cambridge_logo.png",
    userInterfaceStyle: "light",

    // ✅ RNTP uchun New Architecture'ni o'chiramiz
    newArchEnabled: false,

    splash: {
      image: "./assets/Cambridge_logo.png",
      resizeMode: "contain",
      backgroundColor: "#ffffff",
    },

    notification: { color: "#1565C0" },

    ios: {
      supportsTablet: true,
      bundleIdentifier: "com.rcsai.cambridgeschool",
      jsEngine: "hermes",
      infoPlist: {
        NSPhotoLibraryUsageDescription:
          "Ilovangiz galereyangizdan rasm va video tanlash uchun ruxsat so'raydi.",
        NSCameraUsageDescription:
          "Ilovangiz rasmga olish yoki video yozish uchun kamerangizga ruxsat so'raydi.",
        NSMicrophoneUsageDescription:
          "Ilovangiz ovozli xabar yozish uchun mikrofoningizga ruxsat so'raydi.",
        ITSAppUsesNonExemptEncryption: false,
        UIBackgroundModes: ["audio"],
      },
      runtimeVersion: { policy: "appVersion" },
    },

    android: {
      // ✅ Android’da ham New Arch OFF
      newArchEnabled: false,

      package: "com.rcsai.cambridgeschool.dev",
      // EAS Secret orqali joylansa: GOOGLE_SERVICES_JSON
      googleServicesFile: process.env.GOOGLE_SERVICES_JSON,
      jsEngine: "hermes",
      softwareKeyboardLayoutMode: "pan",
      adaptiveIcon: {
        foregroundImage: "./assets/Cambridge_logo.png",
        backgroundColor: "#ffffff",
      },
      permissions: [
        "android.permission.POST_NOTIFICATIONS",
        "android.permission.RECORD_AUDIO",
        "android.permission.CAMERA",
        "android.permission.READ_MEDIA_AUDIO",
        "android.permission.READ_MEDIA_VIDEO",
        "android.permission.READ_MEDIA_IMAGES",
        "android.permission.READ_EXTERNAL_STORAGE",
        "android.permission.WRITE_EXTERNAL_STORAGE",
        "android.permission.WAKE_LOCK",
        "android.permission.FOREGROUND_SERVICE",
        "android.permission.FOREGROUND_SERVICE_MEDIA_PLAYBACK",
        "android.permission.BLUETOOTH",
        // "android.permission.BLUETOOTH_ADMIN", // deprecate bo'lgani uchun xohlasangiz olib tashlang
        "android.permission.BLUETOOTH_CONNECT",
        "android.permission.BLUETOOTH_SCAN",
        "android.permission.READ_MEDIA_VISUAL_USER_SELECTED",
        "android.permission.MODIFY_AUDIO_SETTINGS",
      ],
      // ✅ iOS bilan bir xil siyosat
      runtimeVersion: { policy: "appVersion" },
    },

    // EAS project bog‘langan
    extra: {
      eas: { projectId: "a3ec0862-1bfd-42c2-9d5b-7de1d42b81bb" },
    },

    plugins: [
      // ❌ Bu yerda "react-native-track-player" yo‘q — u config plugin bermaydi
      "expo-system-ui",
      ["expo-notifications", { icon: "./assets/Cambridge_logo.png", color: "#1565C0" }],
      [
        "expo-image-picker",
        {
          photosPermission: "Galereyadan rasm/video tanlash uchun ruxsat berasizmi?",
          cameraPermission: "Kameradan foydalanish uchun ruxsat berasizmi?",
        },
      ],
      "expo-media-library",
      "expo-av",
      [
        "expo-build-properties",
        {
          android: { usesCleartextTraffic: true, newArchEnabled: false },
          ios: { newArchEnabled: false },
        },
      ],
      "expo-web-browser",
    ],

    updates: {},
  },
});
