import React, { useRef } from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";

import { ThemedText } from "@/components/ThemedText";
import { ThemedView } from "@/components/ThemedView";

import {
  Camera,
  useCameraDevice,
  useCameraPermission,
  type PhotoFile,
} from "react-native-vision-camera";

export default function HomeScreen() {
  const cameraRef = useRef<Camera>(null);
  const device = useCameraDevice("back");
  const { hasPermission, requestPermission } = useCameraPermission();
  const [photo, setPhoto] = React.useState<PhotoFile | null>(null);

  React.useEffect(() => {
    (async () => {
      if (!hasPermission) {
        await requestPermission();
      }
    })();
  }, [hasPermission, requestPermission]);

  if (!device) {
    return <Text>No hay cámara disponible</Text>;
  }

  if (!hasPermission) {
    return (
      <View style={styles.center}>
        <Text>La app necesita permiso de cámara</Text>
        <TouchableOpacity onPress={requestPermission} style={styles.btn}>
          <Text style={styles.btnText}>Conceder permiso</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const takePhoto = async () => {
    try {
      const result = await cameraRef.current?.takePhoto({
        flash: "off",
      });
      if (result) setPhoto(result);
    } catch (e) {
      console.warn("Error al tomar foto", e);
    }
  };
  return (
    <ThemedView style={styles.titleContainer}>
      <ThemedText
        style={{ fontSize: 25, marginTop: 50, color: "#1E3A8A" }}
        type="title"
      >
        Toma de Fotos
      </ThemedText>

      <ThemedView
        id="camera-container"
        style={{
          display: "flex",
          width: "100%",
          flex: 2,
          backgroundColor: "#000",
          flexDirection: "column",
          marginTop: 10,
        }}
      >
        {/* Vista de cámara 
         
          */}
        <Camera
          ref={cameraRef}
          style={StyleSheet.absoluteFill}
          device={device}
          isActive={true}
          photo={true} // habilita captura de fotos
        />

        {/* Marco guía (rectángulo centrado) */}
        <View pointerEvents="none" style={styles.overlay}>
          <View style={styles.frame} />
          <Text style={styles.hint}>Alinea el vehículo dentro del marco</Text>
        </View>
      </ThemedView>

      <ThemedView
        id="action-container"
        style={{
          display: "flex",
          width: 200,
          height: 100,
          flex: 1,
          backgroundColor: "black",
          flexDirection: "column",
          marginTop: 10,
        }}
      >
        {/* Botón disparador */}
        <View style={styles.controls}>
          <TouchableOpacity onPress={takePhoto} style={styles.shutter} />
        </View>
      </ThemedView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  titleContainer: {
    display: "flex",
    flex: 1,
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    padding: 20,
  },
  stepContainer: {
    gap: 8,
    marginBottom: 8,
  },
  reactLogo: {
    height: 178,
    width: 290,
    bottom: 0,
    left: 0,
    position: "absolute",
  },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  btn: {
    marginTop: 12,
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: "#111",
    borderRadius: 8,
  },
  btnText: { color: "#fff" },
  overlay: {
    ...StyleSheet.absoluteFillObject,
    alignItems: "center",
    justifyContent: "center",
  },
  frame: {
    width: "80%",
    height: "45%",
    borderWidth: 3,
    borderColor: "#00E0FF",
    borderRadius: 16,
    backgroundColor: "transparent",
  },
  hint: {
    marginTop: 12,
    color: "#fff",
    textShadowColor: "#000",
    textShadowRadius: 4,
  },
  controls: {
    position: "absolute",
    bottom: 40,
    left: 0,
    right: 0,
    alignItems: "center",
  },
  shutter: {
    width: 72,
    height: 72,
    borderRadius: 36,
    borderWidth: 6,
    borderColor: "#fff",
    backgroundColor: "#ffffff20",
  },
  preview: {
    position: "absolute",
    bottom: 40,
    right: 24,
    alignItems: "center",
  },
});
