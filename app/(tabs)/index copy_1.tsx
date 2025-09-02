import React, { useRef, useState } from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";

import { ThemedText } from "@/components/ThemedText";
import { ThemedView } from "@/components/ThemedView";

import { runOnJS } from "react-native-reanimated";

const TARGET_MIN = 0.2;
const TARGET_MAX = 0.35;
const CENTER_TOL = 0.12;

import { loadTensorflowModel, TensorflowModel } from "react-native-fast-tflite";

import {
  Camera,
  useCameraDevice,
  useCameraPermission,
  type PhotoFile,
} from "react-native-vision-camera";

import * as FileSystem from "expo-file-system";

const MODEL_WIDTH = 320;
const MODEL_HEIGHT = 320;

const CLASS_NAMES = [
  "person",
  "bicycle",
  "car",
  "motorcycle",
  "airplane",
  "bus",
  "train",
  "truck",
  "boat",
  "traffic light",
  "fire hydrant" /* ... hasta 90 clases ... */,
];

type DetectionResult = {
  label: string;
  confidence: number;
  x: number;
  y: number;
  w: number;
  h: number;
};

export default function HomeScreen() {
  const cameraRef = useRef<Camera>(null);
  const device = useCameraDevice("back");
  const { hasPermission, requestPermission } = useCameraPermission();
  const [photo, setPhoto] = React.useState<PhotoFile | null>(null);
  const [model, setModel] = useState<TensorflowModel | null>(null);
  const [hint, setHint] = useState("Busca el vehículo");

  const initializeModel = async () => {
    const loadedModel = await loadTensorflowModel(
      require("../../assets/model/efficientdet_lite0.tflite")
    );

    setModel(loadedModel);
  };

  React.useEffect(() => {
    if (!model) return;

    const interval = setInterval(async () => {
      try {
        const photo = await cameraRef.current?.takePhoto();

        if (photo?.path) {
          await processFrame(photo.path);
        }
      } catch (e) {
        console.warn("Error capturando foto:", e);
      }
    }, 1000); // cada 1 segundo

    return () => clearInterval(interval);
  }, [model]);

  React.useEffect(() => {
    (async () => {
      if (!hasPermission) {
        await requestPermission();
        await initializeModel();
      } else {
        await initializeModel();
      }
    })();
  }, [hasPermission, requestPermission]);

  function uint8ToInputTensor(
    pixels: Uint8Array,
    width: number,
    height: number,
    targetSize: number = 320
  ): Float32Array {
    const tensor = new Float32Array(1 * targetSize * targetSize * 3); // [1, 320, 320, 3]
    let idx = 0;

    for (let y = 0; y < targetSize; y++) {
      for (let x = 0; x < targetSize; x++) {
        // Mapear (x,y) al tamaño original → nearest neighbor
        const srcX = Math.floor((x / targetSize) * width);
        const srcY = Math.floor((y / targetSize) * height);

        const pixelIndex = (srcY * width + srcX) * 4; // RGBA

        const r = pixels[pixelIndex];
        const g = pixels[pixelIndex + 1];
        const b = pixels[pixelIndex + 2];

        // Normalizar a [-1, 1]
        tensor[idx++] = (r - 127.5) / 127.5;
        tensor[idx++] = (g - 127.5) / 127.5;
        tensor[idx++] = (b - 127.5) / 127.5;
      }
    }

    return tensor;
  }

  async function loadImageAsUint8Array(photoPath: string): Promise<Uint8Array> {
    const base64 = await FileSystem.readAsStringAsync(`file://${photoPath}`, {
      encoding: FileSystem.EncodingType.Base64,
    });

    // Convertir base64 a binario
    const binary = atob(base64);
    const buffer = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      buffer[i] = binary.charCodeAt(i);
    }
    return buffer;
  }
  const processFrame = async (photoPath: string) => {
    if (!model) return;
    console.log("process");
    try {
      const rawBytes = await loadImageAsUint8Array(photoPath);
      const inputTensor = new Float32Array(1 * MODEL_WIDTH * MODEL_HEIGHT * 3);

      for (let i = 0; i < inputTensor.length; i++) {
        inputTensor[i] = rawBytes[i] / 255; // normalización
      }
      //const rgbaData: Uint8Array = rawBytes;
      //const inputTensor = uint8ToInputTensor(rgbaData, 640, 480, 320);

      const outputs = await model.run([inputTensor]);

      const [locations, classes] = outputs as [
        Float32Array,
        Float32Array,
        Float32Array
      ];

      const count = classes.length; // número real de detecciones
      const results: DetectionResult[] = [];

      for (let i = 0; i < count; i++) {
        const ymin = locations[i * 4 + 0];
        const xmin = locations[i * 4 + 1];
        const ymax = locations[i * 4 + 2];
        const xmax = locations[i * 4 + 3];

        const classIndex = classes[i];

        if (ymax - ymin <= 0 || xmax - xmin <= 0) continue;
        if (classIndex < 0) continue;

        console.log(
          `Box ${i}: [${xmin}, ${ymin}, ${xmax}, ${ymax}], Class: ${classIndex}`
        );
      }

      // for (let i = 0; i < count; i++) {
      //   const box = boxes.slice(i * 4, i * 4 + 4); // [ymin, xmin, ymax, xmax]

      //   results.push({
      //     label: CLASS_NAMES[classes[i]], // mapea id → nombre
      //     confidence: 1,
      //     x: box[1],
      //     y: box[0],
      //     w: box[3] - box[1],
      //     h: box[2] - box[0],
      //   });
      // }

      console.log(results);

      // const vehicle = results.find((r) =>
      //   ["car", "truck", "bus", "motorcycle"].includes(r.label.toLowerCase())
      // );

      // console.log(vehicle);

      // if (!vehicle) return runOnJS(setHint)("Busca el vehículo");

      // const area = vehicle.w * vehicle.h;
      // const centered =
      //   Math.abs(vehicle.x + vehicle.w / 2 - 0.5) < CENTER_TOL &&
      //   Math.abs(vehicle.y + vehicle.h / 2 - 0.5) < CENTER_TOL;

      // if (!centered) runOnJS(setHint)("Ajusta el encuadre");
      // else if (area < TARGET_MIN) runOnJS(setHint)("Acércate");
      // else if (area > TARGET_MAX) runOnJS(setHint)("Aléjate");
      // else {
      //   runOnJS(setHint)("¡Perfecto!");
      //   Vibration.vibrate(20);
      // }
    } catch (error) {
      console.log(error);
      runOnJS(setHint)("Busca el vehículo");
    }
  };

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
    console.log("foto");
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
