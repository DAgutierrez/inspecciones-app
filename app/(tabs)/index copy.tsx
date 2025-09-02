import React, { useEffect, useRef, useState } from "react";
import { Image, StyleSheet, Text, TouchableOpacity, View } from "react-native";

import { Asset } from "expo-asset";

import * as ImageManipulator from "expo-image-manipulator";
const TARGET_MIN = 0.2;
const TARGET_MAX = 0.35;
const CENTER_TOL = 0.12;

import {
  Camera,
  useCameraDevice,
  useCameraPermission,
  type PhotoFile,
} from "react-native-vision-camera";

import { loadTensorflowModel } from "react-native-fast-tflite";

import jpeg from "jpeg-js";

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

  const [hint, setHint] = useState("Busca el vehículo");
  const [results, setResults] = useState<any[]>([]);

  useEffect(() => {
    const runModel = async () => {
      try {
        // Cargar modelo
        const model = await loadTensorflowModel(
          require("../../assets/model/efficientdet_lite0.tflite")
        );

        if (!model) {
          console.error("No se pudo cargar el modelo");
          return;
        }

        // Ejemplo: cargar imagen de assets

        const asset = Asset.fromModule(require("../../assets/images/auto.jpg"));
        await asset.downloadAsync();
        const localUri = asset.localUri || asset.uri;

        const resized = await ImageManipulator.manipulateAsync(
          localUri,
          [{ resize: { width: 320, height: 320 } }],
          { format: ImageManipulator.SaveFormat.JPEG, base64: true }
        );

        const rawImageData = jpeg.decode(
          Buffer.from(resized.base64!, "base64"),
          {
            useTArray: true,
          }
        );

        const { data, width, height } = rawImageData;

        // 5. Convertir RGBA -> RGB Uint8Array [1, 320, 320, 3]
        const input = new Uint8Array(1 * width * height * 3);
        for (let i = 0, j = 0; i < data.length; i += 4, j += 3) {
          input[j] = data[i]; // R
          input[j + 1] = data[i + 1]; // G
          input[j + 2] = data[i + 2]; // B
        }
        // Ejecutar detección
        const output = await model.run([input]);

        console.log("Predicciones:", output);
        setResults(output);
      } catch (err) {
        console.error("Error ejecutando el modelo:", err);
      }
    };

    runModel();
  }, []);

  React.useEffect(() => {
    (async () => {
      if (!hasPermission) {
        await requestPermission();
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
    <View style={styles.container}>
      <Text style={styles.title}>Detección con EfficientDet Lite0</Text>
      <Image
        source={require("../../assets/images/auto.jpg")}
        style={styles.image}
      />
      <Text>
        {results.length ? JSON.stringify(results, null, 2) : "Procesando..."}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 16,
  },
  title: { fontSize: 20, fontWeight: "bold", marginBottom: 10 },
  image: { width: 300, height: 200, resizeMode: "contain", marginBottom: 20 },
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
